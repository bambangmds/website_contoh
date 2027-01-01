import mysql, { type Pool, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';
import type {
  ArticleItem,
  CompanySettings,
  DbDiagnostics,
  InquiryItem,
  InquiryStatus,
  ProjectItem,
  ServiceItem,
  SiteDataBundle,
  TestimonialItem,
  VisitorDeviceType,
  VisitorFollowUpStatus,
  VisitorSessionItem,
} from '../src/types.ts';
import {
  getPublicDynamicConfigs,
  loadProjectMediaMap,
  saveProjectMedia,
} from './extensions.ts';

const REQUIRED_TABLES = [
  'company_settings',
  'services',
  'projects',
  'testimonials',
  'articles',
  'inquiries',
  'admin_config',
] as const;

function parseMysqlConnectionUrl(): {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  useSsl: boolean;
} | null {
  const rawUrl = (process.env.MYSQL_URL?.trim() || process.env.DATABASE_URL?.trim() || '');
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'mysql:' && parsed.protocol !== 'mysql2:') return null;
    const dbName = parsed.pathname.replace(/^\/+/, '').trim();
    const port = Number(parsed.port || '3306');
    const sslParam = parsed.searchParams.get('ssl')?.toLowerCase() || parsed.searchParams.get('ssl-mode')?.toLowerCase() || '';
    return {
      host: parsed.hostname.trim(),
      port: Number.isFinite(port) && port > 0 ? port : 3306,
      user: decodeURIComponent(parsed.username || '').trim(),
      password: decodeURIComponent(parsed.password || ''),
      database: decodeURIComponent(dbName),
      useSsl: sslParam === 'true' || sslParam === 'required',
    };
  } catch {
    return null;
  }
}

function stripOuterQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function getMysqlPasswordFromEnv(): string {
  if (process.env.DB_PASSWORD !== undefined && process.env.DB_PASSWORD !== '') {
    return stripOuterQuotes(process.env.DB_PASSWORD);
  }
  if (process.env.MYSQL_PASSWORD !== undefined && process.env.MYSQL_PASSWORD !== '') {
    return stripOuterQuotes(process.env.MYSQL_PASSWORD);
  }
  return parseMysqlConnectionUrl()?.password ?? '';
}

function getMysqlEnvConfig() {
  const urlCfg = parseMysqlConnectionUrl();
  const host = stripOuterQuotes(process.env.DB_HOST || process.env.MYSQL_HOST || urlCfg?.host || '');
  const portRaw = stripOuterQuotes(
    process.env.DB_PORT || process.env.MYSQL_PORT || (urlCfg ? String(urlCfg.port) : '3306')
  );
  const port = Number(portRaw);
  const user = stripOuterQuotes(process.env.DB_USER || process.env.MYSQL_USER || urlCfg?.user || '');
  const password = getMysqlPasswordFromEnv();
  const database = stripOuterQuotes(
    process.env.DB_NAME || process.env.MYSQL_DATABASE || urlCfg?.database || ''
  );
  const sslRaw = stripOuterQuotes(process.env.DB_SSL || process.env.MYSQL_SSL || '').toLowerCase();
  const useSsl = sslRaw ? sslRaw === 'true' : Boolean(urlCfg?.useSsl);

  return {
    host,
    port: Number.isFinite(port) && port > 0 ? port : 3306,
    user,
    password,
    database,
    useSsl,
  };
}

export function isMysqlConfigured(): boolean {
  const cfg = getMysqlEnvConfig();
  return Boolean(cfg.host && cfg.user && cfg.database);
}

function assertMysqlConfigured(): void {
  if (!isMysqlConfigured()) {
    throw new Error(
      'Konfigurasi database MySQL VPS belum lengkap. Pastikan DB_HOST/MYSQL_HOST, DB_USER/MYSQL_USER, DB_PASSWORD/MYSQL_PASSWORD, dan DB_NAME/MYSQL_DATABASE sudah diatur.'
    );
  }
}

let pool: Pool | null = null;
let poolDbKey = '';

function getCurrentDbKey(): string {
  const cfg = getMysqlEnvConfig();
  return `${cfg.host}:${cfg.port}:${cfg.database}:${cfg.user}`;
}

export function getPool(): Pool {
  assertMysqlConfigured();
  const cfg = getMysqlEnvConfig();
  const key = getCurrentDbKey();
  if (!pool || poolDbKey !== key) {
    if (pool) {
      pool.end().catch(() => {});
    }
    poolDbKey = key;
    pool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      waitForConnections: true,
      connectionLimit: process.env.VERCEL ? 4 : 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
      connectTimeout: process.env.VERCEL ? 9000 : 8000,
      ...(cfg.useSsl ? { ssl: { rejectUnauthorized: true } } : {}),
    });
  }
  return pool;
}

function formatMysqlFailureReason(err: unknown, fallbackMessage: string): string {
  const e = err as { code?: string; errno?: number } | null;
  const code = e?.code || '';
  switch (code) {
    case 'ETIMEDOUT':
    case 'ENETUNREACH':
    case 'EHOSTUNREACH':
      return `${fallbackMessage} [${code}] Koneksi ke MySQL VPS timeout — pastikan port 3306 terbuka di firewall VPS untuk koneksi eksternal/Vercel.`;
    case 'ECONNREFUSED':
      return `${fallbackMessage} [ECONNREFUSED] Port MySQL VPS menolak koneksi — pastikan layanan MySQL aktif dan bind-address mengizinkan koneksi jarak jauh.`;
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return `${fallbackMessage} [${code}] Host MySQL (DB_HOST) tidak ditemukan — periksa kembali nilai DB_HOST di Environment Variables.`;
    case 'ER_ACCESS_DENIED_ERROR':
      return `${fallbackMessage} [ER_ACCESS_DENIED_ERROR] Username/password MySQL ditolak atau user belum diberi izin akses remote host ('%').`;
    case 'ER_BAD_DB_ERROR':
      return `${fallbackMessage} [ER_BAD_DB_ERROR] Database tidak ditemukan di MySQL VPS — periksa nilai DB_NAME (misal website_matrix).`;
    case 'ER_NO_SUCH_TABLE':
      return `${fallbackMessage} [ER_NO_SUCH_TABLE] Tabel database belum lengkap di MySQL VPS.`;
    case 'ER_CON_COUNT_ERROR':
    case 'ER_USER_LIMIT_REACHED':
      return `${fallbackMessage} [${code}] Batas jumlah koneksi user MySQL VPS tercapai.`;
    case 'HANDSHAKE_NO_SSL_SUPPORT':
    case 'HANDSHAKE_SSL_ERROR':
    case 'ERR_TLS_CERT_ALTNAME_INVALID':
      return `${fallbackMessage} [${code}] Konfigurasi SSL MySQL tidak cocok — coba atur DB_SSL=false / MYSQL_SSL=false.`;
    default:
      return code ? `${fallbackMessage} [${code}]` : fallbackMessage;
  }
}

async function queryWithRetry<T extends RowDataPacket[]>(
  sql: string,
  params?: unknown[]
): Promise<T> {
  const run = async () => {
    const [rows] = params ? await getPool().query<T>(sql, params) : await getPool().query<T>(sql);
    return rows;
  };
  try {
    return await run();
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'ECONNRESET' || code === 'PROTOCOL_CONNECTION_LOST' || code === 'ETIMEDOUT') {
      return await run();
    }
    throw err;
  }
}

export function getDbMode(): 'mysql' | 'preview' {
  return isMysqlConfigured() ? 'mysql' : 'preview';
}

// ============================================================================
// Local Preview Store (Used ONLY when MYSQL_* env vars are not configured)
// Data mirrors database/mysql_seed.sql so local preview works cleanly.
// ============================================================================

interface PreviewStore {
  adminPasswordHash: string;
  settings: CompanySettings;
  services: ServiceItem[];
  projects: ProjectItem[];
  testimonials: TestimonialItem[];
  articles: ArticleItem[];
  inquiries: InquiryItem[];
  visitorSessions: VisitorSessionItem[];
  nextServiceId: number;
  nextProjectId: number;
  nextArticleId: number;
  nextInquiryId: number;
  nextVisitorId: number;
}

const previewStore: PreviewStore = {
  adminPasswordHash: '',
  settings: {
    id: 1,
    brand_name: 'Matrix Karya Konstruksi',
    legal_name: 'PT Matrix Karya Konstruksi',
    hero_badge: 'Sertifikasi ISO 9001:2015 · Kualifikasi Grade 7',
    hero_headline: 'Membangun struktur presisi untuk bisnis dan infrastruktur Anda.',
    hero_subheadline:
      'Kontraktor umum spesialis gedung komersial, fasilitas industri, hunian modern, dan pekerjaan sipil dengan pengendalian mutu terukur sejak 2008.',
    hero_image_url: '/api/media/hero-contractor-tower.jpg',
    logo_url: '/api/media/logo-matrix-karya-konstruksi.jpg',
    kpi_projects: '128+',
    kpi_projects_label: 'Proyek Selesai',
    kpi_years: '18 Tahun',
    kpi_years_label: 'Pengalaman Lapangan',
    kpi_ontime: '98%',
    kpi_ontime_label: 'Tepat Waktu',
    kpi_cert: 'ISO 9001',
    kpi_cert_label: 'Sistem Manajemen Mutu',
    about_summary:
      'PT Matrix Karya Konstruksi melayani perancangan teknis, pelaksanaan struktur, arsitektur, hingga mekanikal-elektrikal di seluruh Pulau Jawa dan Bali. Setiap proyek diawasi langsung oleh tim insinyur bersertifikat SKK dengan laporan progres mingguan yang transparan.',
    phone: '0877-2177-0079',
    whatsapp: '6287721770079',
    email: 'mds.solution91@gmail.com',
    address: 'Jl. HR Lukman No. 17 RT.02 RW.04, Cirimekar, Cibinong, Kabupaten Bogor 16919',
    office_hours: 'Senin - Jumat, 08:00 - 17:00 WIB',
  },
  services: [
    {
      id: 1,
      code: '01',
      title: 'Konstruksi Gedung Komersial',
      short_desc:
        'Pembangunan perkantoran, ritel, hotel, dan ruang usaha bertingkat rendah hingga menengah dengan jadwal terkendali.',
      full_desc:
        'Kami menangani siklus lengkap konstruksi gedung komersial mulai dari persiapan lahan, fondasi dalam, struktur beton bertulang, fasad kaca curtain wall, hingga serah terima laik fungsi.',
      deliverables: [
        'Perhitungan struktur & shop drawing',
        'Fondasi tiang pancang / bore pile',
        'Struktur beton & baja komposit',
        'Fasad arsitektur & sistem MEP',
      ],
      image_url: '/api/media/project-commercial-plaza.jpg',
      sort_order: 1,
      is_active: true,
    },
    {
      id: 2,
      code: '02',
      title: 'Fasilitas Industri & Gudang',
      short_desc:
        'Struktur baja bentang lebar untuk pabrik, pusat logistik, dan cold storage sesuai standar K3 industri.',
      full_desc:
        'Perancangan dan konstruksi lantai beton heavy-duty dengan trowel finish serta sistem rangka baja WF yang efisien untuk operasional logistik dan manufaktur skala besar.',
      deliverables: [
        'Konstruksi rangka baja WF & atap zincalume',
        'Pengecoran lantai epoxy & floor hardener',
        'Area loading dock & perkerasan rigid',
        'Instalasi hydrant & proteksi kebakaran',
      ],
      image_url: '/api/media/project-industrial-warehouse.jpg',
      sort_order: 2,
      is_active: true,
    },
    {
      id: 3,
      code: '03',
      title: 'Renovasi & Interior Kantor',
      short_desc:
        'Fit-out ruang kerja, penataan akustik, dan peremajaan bangunan operasional tanpa mengganggu produktivitas.',
      full_desc:
        'Layanan renovasi menyeluruh dengan manajemen waktu ketat untuk perusahaan yang memerlukan penyegaran ruang kantor, showroom, klinik, maupun fasilitas perbankan.',
      deliverables: [
        'Partisi kaca, plafon akustik & millwork',
        'Reconfigurasi HVAC, listrik & jaringan data',
        'Pekerjaan finishing lantai & pencahayaan',
        'Koordinasi jadwal kerja malam hari',
      ],
      image_url: '/api/media/service-interior-fitout.jpg',
      sort_order: 3,
      is_active: true,
    },
    {
      id: 4,
      code: '04',
      title: 'Infrastruktur & Pekerjaan Sipil',
      short_desc:
        'Pembangunan akses jalan beton, jembatan pendekat, drainase kawasan, dan dinding penahan tanah.',
      full_desc:
        'Tim sipil berpengalaman dalam pematangan lahan, pekerjaan cut-and-fill, saluran U-ditch pracetak, serta struktur jembatan beton prategang untuk kawasan industri dan perkotaan.',
      deliverables: [
        'Pematangan lahan & uji tanah Sondir/SPT',
        'Jalan rigid pavement & pengaspalan hotmix',
        'Sistem drainase & kolam retensi',
        'Struktur jembatan & DPT beton bertulang',
      ],
      image_url: '/api/media/project-civil-infrastructure.jpg',
      sort_order: 4,
      is_active: true,
    },
  ],
  projects: [
    {
      id: 1,
      slug: 'plaza-setiabudi-hub',
      title: 'Plaza Setiabudi Hub',
      category: 'Komersial',
      location: 'Jakarta Selatan',
      year: 2025,
      area_m2: 8400,
      client_name: 'PT Setiabudi Propertindo',
      budget_label: 'Rp 68 Miliar',
      duration_months: 14,
      status: 'Selesai',
      progress_pct: 100,
      summary:
        'Gedung komersial 4 lantai dengan beton ekspos, kanopi kayu ulin, dan dinding kaca low-iron di koridor bisnis Jakarta Selatan.',
      scope_notes:
        'Pekerjaan struktur utama, fasad curtain wall, lanskap plaza pejalan kaki, serta integrasi utilitas hemat energi selesai 2 minggu lebih cepat dari target.',
      image_url: '/api/media/project-commercial-plaza.jpg',
      is_featured: true,
    },
    {
      id: 2,
      slug: 'pusat-logistik-cikarang',
      title: 'Pusat Logistik Cikarang Timur',
      category: 'Industri',
      location: 'Bekasi, Jawa Barat',
      year: 2025,
      area_m2: 14500,
      client_name: 'PT Lintas Rantai Nusantara',
      budget_label: 'Rp 52 Miliar',
      duration_months: 9,
      status: 'Selesai',
      progress_pct: 100,
      summary:
        'Gudang distribusi baja bentang lebar 12 dock leveler dengan pelataran beton K-350 untuk truk kontainer 40 feet.',
      scope_notes:
        'Struktur baja WF 450, floor hardener ketebalan 20 cm, sistem drainase keliling tertutup, dan instalasi panel surya atap.',
      image_url: '/api/media/project-industrial-warehouse.jpg',
      is_featured: true,
    },
    {
      id: 3,
      slug: 'villa-kemang-residence',
      title: 'Kediaman Kemang Tropis',
      category: 'Hunian',
      location: 'Jakarta Selatan',
      year: 2026,
      area_m2: 680,
      client_name: 'Keluarga Hendrawan',
      budget_label: 'Rp 9,4 Miliar',
      duration_months: 11,
      status: 'Selesai',
      progress_pct: 100,
      summary:
        'Hunian dua lantai bergaya tropis minimalis memadukan beton papan ekspos, kisi kayu jati, dan halaman kolam renang privat.',
      scope_notes:
        'Struktur tahan gempa, pengerjaan kisi kayu eksterior tahan cuaca, kolam renang sistem overflow, dan smart lighting terpadu.',
      image_url: '/api/media/project-luxury-residence.jpg',
      is_featured: true,
    },
    {
      id: 4,
      slug: 'overpass-kawasan-karawang',
      title: 'Jembatan Akses Karawang Barat',
      category: 'Infrastruktur',
      location: 'Karawang, Jawa Barat',
      year: 2026,
      area_m2: 3200,
      client_name: 'Konsorsium Kawasan Industri',
      budget_label: 'Rp 84 Miliar',
      duration_months: 16,
      status: 'Berjalan',
      progress_pct: 78,
      summary:
        'Jembatan layang beton prategang bentang 140 meter penghubung kawasan manufaktur menuju akses tol utama.',
      scope_notes:
        'Pemasangan girder prategang telah tuntas 100%. Pekerjaan saat ini berfokus pada pengecoran parapet, pelapisan aspal, dan penerangan jalan.',
      image_url: '/api/media/project-civil-infrastructure.jpg',
      is_featured: true,
    },
    {
      id: 5,
      slug: 'interior-menara-sudirman',
      title: 'Fit-Out Kantor Menara Sudirman',
      category: 'Komersial',
      location: 'Jakarta Pusat',
      year: 2026,
      area_m2: 1850,
      client_name: 'PT Bintang Finansial Tbk',
      budget_label: 'Rp 14,2 Miliar',
      duration_months: 4,
      status: 'Selesai',
      progress_pct: 100,
      summary:
        'Renovasi ruang kantor eksekutif lantai 18 dengan lantai beton poles, slat kayu oak akustik, dan ruang rapat kaca frameless.',
      scope_notes:
        'Eksekusi dilakukan secara bertahap tanpa menghentikan aktivitas operasional divisi utama.',
      image_url: '/api/media/service-interior-fitout.jpg',
      is_featured: false,
    },
    {
      id: 6,
      slug: 'menara-karya-tb-simatupang',
      title: 'Menara Karya Blok B',
      category: 'Komersial',
      location: 'Jakarta Selatan',
      year: 2026,
      area_m2: 12600,
      client_name: 'PT Graha Mandiri Utama',
      budget_label: 'Rp 112 Miliar',
      duration_months: 20,
      status: 'Berjalan',
      progress_pct: 64,
      summary:
        'Gedung perkantoran 6 lantai dengan struktur rangka baja hibrida dan fasad kaca reflektif ganda.',
      scope_notes:
        'Tahap topping-off struktur atap baja selesai. Pekerjaan aktif pada pemasangan curtain wall lantai 4–6 serta mekanikal gedung.',
      image_url: '/api/media/hero-contractor-tower.jpg',
      is_featured: false,
    },
  ],
  testimonials: [
    {
      id: 1,
      client_name: 'Budi Santoso',
      role_title: 'Direktur Operasional',
      company_name: 'PT Lintas Rantai Nusantara',
      project_ref: 'Pusat Logistik Cikarang Timur',
      quote:
        'Penjadwalan dan laporan mingguan dari tim Matrix Karya Konstruksi sangat rapi. Gudang 14.500 m2 kami selesai tepat waktu tanpa biaya tambahan di luar adendum resmi.',
      sort_order: 1,
      is_active: true,
    },
    {
      id: 2,
      client_name: 'Ratna Wulandari',
      role_title: 'VP Properti & Fasilitas',
      company_name: 'PT Setiabudi Propertindo',
      project_ref: 'Plaza Setiabudi Hub',
      quote:
        'Kualitas finishing beton ekspos dan pemasangan kaca curtain wall melampaui ekspektasi arsitek kami. Proses serah terima berjalan mulus.',
      sort_order: 2,
      is_active: true,
    },
    {
      id: 3,
      client_name: 'Arif Rahman',
      role_title: 'Kepala Pengembangan Aset',
      company_name: 'PT Bintang Finansial Tbk',
      project_ref: 'Fit-Out Kantor Menara Sudirman',
      quote:
        'Renovasi kantor di gedung aktif tidak pernah mudah, tetapi tim mereka disiplin menjaga kebisingan, kebersihan, dan tenggat waktu 16 minggu.',
      sort_order: 3,
      is_active: true,
    },
  ],
  articles: [
    {
      id: 1,
      slug: 'efisiensi-struktur-baja-gudang-modern',
      title: 'Mengoptimalkan Struktur Baja Bentang Lebar untuk Pusat Logistik',
      category: 'Teknis Konstruksi',
      excerpt:
        'Pertimbangan profil WF, ketebalan slab lantai K-350, dan ventilasi silang agar biaya pemeliharaan gudang tetap rendah dalam 15 tahun pertama.',
      body: 'Pemilihan sistem struktur baja pada fasilitas pergudangan modern menentukan kelincahan tata letak rak sekaligus total biaya kepemilikan. Dengan kombinasi profil baja WF terukur dan pelat lantai beton bertulang dengan floor hardener, area bebas kolom dapat mencapai 28 hingga 36 meter.\n\nSelain faktor kekuatan, tim teknis juga perlu memperhitungkan kemiringan drainase atap, insulasi panas aluminium foil, dan akses pencahayaan alami menggunakan skylight polycarbonate tahan UV untuk menekan beban listrik siang hari.',
      read_minutes: 5,
      author_name: 'Ir. Darmawan Putra',
      published_at: '2026-10-12',
      is_published: true,
    },
    {
      id: 2,
      slug: 'panduan-estimasi-rab-gedung-komersial',
      title: 'Panduan Membaca Komponen Utama RAB Gedung Komersial 2026',
      category: 'Perencanaan Biaya',
      excerpt:
        'Memahami pembagian porsi biaya struktur, arsitektur, mekanikal-elektrikal, serta cadangan risiko sebelum menandatangani kontrak lump sum.',
      body: 'Rencana Anggaran Biaya (RAB) yang sehat tidak hanya menampilkan harga satuan terendah, melainkan rincian spesifikasi material yang dapat diuji silang. Pada proyek komersial 3–5 lantai, porsi struktur umumnya berkisar 35–42 persen, arsitektur 30–35 persen, dan MEP 20–28 persen.\n\nPastikan setiap item pekerjaan persiapan, pengujian tanah (sondir/boring), perizinan PBG, dan jaminan pemeliharaan tercantum secara eksplisit dalam dokumen penawaran agar tidak timbul selisih saat pelaksanaan.',
      read_minutes: 4,
      author_name: 'Siti Rahmawati, ST',
      published_at: '2026-11-04',
      is_published: true,
    },
    {
      id: 3,
      slug: 'progres-jembatan-akses-karawang-oktober',
      title: 'Tahap Akhir Pemasangan Girder Jembatan Akses Karawang Barat',
      category: 'Laporan Proyek',
      excerpt:
        'Seluruh balok beton prategang bentang 140 meter telah terpasang aman dengan catatan zero accident selama 310 hari kerja berturut-turut.',
      body: 'Setelah menyelesaikan pengecoran pier head dan pengujian beban tiang bor, tim infrastruktur PT Matrix Karya Konstruksi menuntaskan erection seluruh girder prategang pada koridor akses Karawang Barat.\n\nPekerjaan berikutnya berfokus pada diafragma, lantai jembatan, pagar pengaman parapet, serta pelapisan aspal AC-WC sebelum uji laik fungsi bersama dinas terkait dijadwalkan kuartal depan.',
      read_minutes: 3,
      author_name: 'Hendra Wijaya',
      published_at: '2026-11-28',
      is_published: true,
    },
  ],
  inquiries: [],
  visitorSessions: [],
  nextServiceId: 5,
  nextProjectId: 7,
  nextArticleId: 4,
  nextInquiryId: 1,
  nextVisitorId: 1,
};

function parseDeliverables(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item)).filter(Boolean);
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item)).filter(Boolean);
      }
    } catch {
      return raw
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function mapProjectRow(row: RowDataPacket): ProjectItem {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    category: row.category,
    location: String(row.location),
    year: Number(row.year),
    area_m2: Number(row.area_m2),
    client_name: String(row.client_name || ''),
    budget_label: String(row.budget_label || ''),
    duration_months: Number(row.duration_months || 6),
    status: row.status,
    progress_pct: Number(row.progress_pct ?? 100),
    summary: String(row.summary || ''),
    scope_notes: String(row.scope_notes || ''),
    image_url: String(row.image_url || ''),
    is_featured: Boolean(row.is_featured),
  };
}

function mapServiceRow(row: RowDataPacket): ServiceItem {
  return {
    id: Number(row.id),
    code: String(row.code),
    title: String(row.title),
    short_desc: String(row.short_desc),
    full_desc: String(row.full_desc),
    deliverables: parseDeliverables(row.deliverables),
    image_url: String(row.image_url || ''),
    sort_order: Number(row.sort_order || 0),
    is_active: Boolean(row.is_active),
  };
}

function mapArticleRow(row: RowDataPacket): ArticleItem {
  const pubDate =
    row.published_at instanceof Date
      ? row.published_at.toISOString().slice(0, 10)
      : String(row.published_at || '').slice(0, 10);
  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    category: String(row.category || 'Berita Proyek'),
    excerpt: String(row.excerpt || ''),
    body: String(row.body || ''),
    read_minutes: Number(row.read_minutes || 4),
    author_name: String(row.author_name || 'Tim Redaksi'),
    published_at: pubDate,
    is_published: Boolean(row.is_published),
  };
}

function mapInquiryRow(row: RowDataPacket): InquiryItem {
  const created =
    row.created_at instanceof Date
      ? row.created_at.toISOString()
      : String(row.created_at || new Date().toISOString());
  return {
    id: Number(row.id),
    full_name: String(row.full_name),
    company_name: String(row.company_name || ''),
    email: String(row.email),
    phone: String(row.phone),
    service_type: String(row.service_type),
    project_location: String(row.project_location),
    area_m2: row.area_m2 === null || row.area_m2 === undefined ? null : Number(row.area_m2),
    estimated_budget: String(row.estimated_budget || ''),
    message: String(row.message || ''),
    status: row.status as InquiryStatus,
    internal_notes: String(row.internal_notes || ''),
    created_at: created,
  };
}

function toSlug(input: string): string {
  const base = input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return base || `item-${Date.now()}`;
}

export async function testMysqlConnection(): Promise<DbDiagnostics> {
  const cfg = getMysqlEnvConfig();
  if (!isMysqlConfigured()) {
    return {
      mode: 'preview',
      configured: false,
      connected: false,
      database: cfg.database || 'website_matrix',
      hostConfigured: false,
      latencyMs: null,
      message:
        'Mode preview lokal aktif karena MYSQL_HOST/DB_HOST, MYSQL_USER/DB_USER, dan MYSQL_DATABASE/DB_NAME belum diisi di environment server. Perubahan di mode ini bersifat sementara (in-memory) hingga terhubung ke MySQL VPS.',
    };
  }
  const dbName = cfg.database;
  const start = Date.now();
  try {
    const db = getPool();
    await db.execute('SELECT 1 AS ok');
    const [rows] = await db.execute<RowDataPacket[]>(
      'SELECT table_name AS table_name FROM information_schema.tables WHERE table_schema = ?',
      [dbName]
    );
    const existing = new Set(rows.map((r) => String(r.table_name ?? r.TABLE_NAME ?? '').toLowerCase()));
    const missing = REQUIRED_TABLES.filter((t) => !existing.has(t));
    if (missing.length > 0) {
      return {
        mode: 'mysql',
        configured: true,
        connected: false,
        database: dbName,
        hostConfigured: true,
        latencyMs: Date.now() - start,
        message: `Terhubung ke MySQL VPS (${dbName}), namun tabel berikut belum ditemukan: ${missing.join(', ')}.`,
      };
    }
    return {
      mode: 'mysql',
      configured: true,
      connected: true,
      database: dbName,
      hostConfigured: true,
      latencyMs: Date.now() - start,
      message: `Terhubung langsung ke MySQL VPS (${dbName}). Seluruh ${REQUIRED_TABLES.length} tabel tersedia dan aktif.`,
    };
  } catch (err) {
    console.error('[mysql] Connection check failed:', err);
    return {
      mode: 'mysql',
      configured: true,
      connected: false,
      database: dbName,
      hostConfigured: true,
      latencyMs: Date.now() - start,
      message: formatMysqlFailureReason(
        err,
        'Gagal terhubung ke server MySQL VPS.'
      ),
    };
  }
}

// ============================================================================
// Admin Password Hash Storage (100% MySQL VPS)
// ============================================================================

export async function getStoredAdminPasswordHash(): Promise<string> {
  if (!isMysqlConfigured()) {
    return previewStore.adminPasswordHash;
  }
  try {
    const [rows] = await getPool().execute<RowDataPacket[]>(
      'SELECT password_hash FROM admin_config WHERE id = 1 LIMIT 1'
    );
    return rows.length > 0 ? String(rows[0].password_hash || '') : '';
  } catch (err) {
    console.error('[mysql] getStoredAdminPasswordHash failed:', err);
    throw new Error('Tidak dapat membaca konfigurasi autentikasi admin dari MySQL VPS.', { cause: err });
  }
}

export async function saveAdminPasswordHashOnce(passwordHash: string): Promise<boolean> {
  if (!isMysqlConfigured()) {
    if (previewStore.adminPasswordHash) return false;
    previewStore.adminPasswordHash = passwordHash;
    return true;
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>(
      'INSERT IGNORE INTO admin_config (id, password_hash) VALUES (1, ?)',
      [passwordHash]
    );
    return result.affectedRows === 1;
  } catch (err) {
    console.error('[mysql] saveAdminPasswordHashOnce failed:', err);
    throw new Error('Tidak dapat menyimpan password admin ke MySQL VPS.', { cause: err });
  }
}

// ============================================================================
// Public Site Bundle & Read Queries (100% MySQL VPS)
// ============================================================================

let companyLogoColumnReady = false;

async function ensureCompanyLogoColumn(): Promise<void> {
  if (!isMysqlConfigured() || companyLogoColumnReady) return;
  try {
    const db = getPool();
    const [cols] = await db.execute<RowDataPacket[]>(
      "SHOW COLUMNS FROM company_settings LIKE 'logo_url'"
    );
    if (cols.length === 0) {
      await db.execute(
        "ALTER TABLE company_settings ADD COLUMN logo_url VARCHAR(500) NOT NULL DEFAULT '' AFTER hero_image_url"
      );
    }
    companyLogoColumnReady = true;
  } catch (err) {
    console.warn('[mysql] ensureCompanyLogoColumn skipped:', (err as Error).message);
  }
}

export async function getCompanySettings(): Promise<CompanySettings> {
  if (!isMysqlConfigured()) {
    return { ...previewStore.settings };
  }
  try {
    const rows = await queryWithRetry<RowDataPacket[]>(
      'SELECT * FROM company_settings WHERE id = 1 LIMIT 1'
    );
    if (rows.length === 0) {
      throw new Error(
        'Data profil perusahaan (company_settings id = 1) belum tersedia di database MySQL VPS.'
      );
    }
    const r = rows[0];
    return {
      id: 1,
      brand_name: String(r.brand_name),
      legal_name: String(r.legal_name),
      hero_badge: String(r.hero_badge || ''),
      hero_headline: String(r.hero_headline),
      hero_subheadline: String(r.hero_subheadline),
      hero_image_url: String(r.hero_image_url || ''),
      logo_url: String(r.logo_url || '/api/media/logo-matrix-karya-konstruksi.jpg'),
      kpi_projects: String(r.kpi_projects),
      kpi_projects_label: String(r.kpi_projects_label),
      kpi_years: String(r.kpi_years),
      kpi_years_label: String(r.kpi_years_label),
      kpi_ontime: String(r.kpi_ontime),
      kpi_ontime_label: String(r.kpi_ontime_label),
      kpi_cert: String(r.kpi_cert),
      kpi_cert_label: String(r.kpi_cert_label),
      about_summary: String(r.about_summary),
      phone: String(r.phone || ''),
      whatsapp: String(r.whatsapp || ''),
      email: String(r.email || ''),
      address: String(r.address || ''),
      office_hours: String(r.office_hours || ''),
    };
  } catch (err) {
    console.error('[mysql] getCompanySettings failed:', err);
    if (err instanceof Error && err.message.includes('company_settings id = 1')) {
      throw err;
    }
    throw new Error(
      formatMysqlFailureReason(err, 'Gagal memuat profil perusahaan dari database MySQL VPS.'),
      { cause: err }
    );
  }
}

export async function listServices(includeInactive = false): Promise<ServiceItem[]> {
  if (!isMysqlConfigured()) {
    return previewStore.services
      .filter((s) => includeInactive || s.is_active)
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
      .map((s) => ({ ...s, deliverables: [...s.deliverables] }));
  }
  try {
    const sql = includeInactive
      ? 'SELECT * FROM services ORDER BY sort_order ASC, id ASC'
      : 'SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC, id ASC';
    const rows = await queryWithRetry<RowDataPacket[]>(sql);
    return rows.map(mapServiceRow);
  } catch (err) {
    console.error('[mysql] listServices failed:', err);
    throw new Error(
      formatMysqlFailureReason(err, 'Gagal memuat daftar layanan dari database MySQL VPS.'),
      { cause: err }
    );
  }
}

export async function listProjects(category?: string): Promise<ProjectItem[]> {
  const mediaMap = await loadProjectMediaMap(getPool, isMysqlConfigured).catch(() => new Map());
  const attachMedia = (p: ProjectItem): ProjectItem => {
    const media = mediaMap.get(p.id);
    return {
      ...p,
      before_image_url: media?.before_image_url ?? p.before_image_url ?? '',
      progress_gallery: media?.progress_gallery ?? p.progress_gallery ?? [],
    };
  };

  if (!isMysqlConfigured()) {
    return previewStore.projects
      .filter((p) => !category || category === 'Semua' || p.category === category)
      .sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || b.year - a.year || b.id - a.id)
      .map(attachMedia);
  }
  try {
    if (category && category !== 'Semua') {
      const rows = await queryWithRetry<RowDataPacket[]>(
        'SELECT * FROM projects WHERE category = ? ORDER BY is_featured DESC, year DESC, id DESC',
        [category]
      );
      return rows.map((r) => attachMedia(mapProjectRow(r)));
    }
    const rows = await queryWithRetry<RowDataPacket[]>(
      'SELECT * FROM projects ORDER BY is_featured DESC, year DESC, id DESC'
    );
    return rows.map((r) => attachMedia(mapProjectRow(r)));
  } catch (err) {
    console.error('[mysql] listProjects failed:', err);
    throw new Error(
      formatMysqlFailureReason(err, 'Gagal memuat daftar proyek dari database MySQL VPS.'),
      { cause: err }
    );
  }
}

export async function listTestimonials(): Promise<TestimonialItem[]> {
  if (!isMysqlConfigured()) {
    return previewStore.testimonials
      .filter((t) => t.is_active)
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
      .map((t) => ({ ...t }));
  }
  try {
    const rows = await queryWithRetry<RowDataPacket[]>(
      'SELECT * FROM testimonials WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'
    );
    return rows.map((r) => ({
      id: Number(r.id),
      client_name: String(r.client_name),
      role_title: String(r.role_title),
      company_name: String(r.company_name),
      project_ref: String(r.project_ref || ''),
      quote: String(r.quote),
      sort_order: Number(r.sort_order || 0),
      is_active: Boolean(r.is_active),
    }));
  } catch (err) {
    console.error('[mysql] listTestimonials failed:', err);
    throw new Error(
      formatMysqlFailureReason(err, 'Gagal memuat testimoni klien dari database MySQL VPS.'),
      { cause: err }
    );
  }
}

export async function listArticles(includeDrafts = false): Promise<ArticleItem[]> {
  if (!isMysqlConfigured()) {
    return previewStore.articles
      .filter((a) => includeDrafts || a.is_published)
      .sort((a, b) => b.published_at.localeCompare(a.published_at) || b.id - a.id)
      .map((a) => ({ ...a }));
  }
  try {
    const sql = includeDrafts
      ? 'SELECT * FROM articles ORDER BY published_at DESC, id DESC'
      : 'SELECT * FROM articles WHERE is_published = 1 ORDER BY published_at DESC, id DESC';
    const rows = await queryWithRetry<RowDataPacket[]>(sql);
    return rows.map(mapArticleRow);
  } catch (err) {
    console.error('[mysql] listArticles failed:', err);
    throw new Error(
      formatMysqlFailureReason(err, 'Gagal memuat artikel dari database MySQL VPS.'),
      { cause: err }
    );
  }
}

export async function getPublicBundle(): Promise<SiteDataBundle> {
  const [settings, services, projects, testimonials, articles, dynamicConfigs] =
    await Promise.all([
      getCompanySettings(),
      listServices(false),
      listProjects(),
      listTestimonials(),
      listArticles(false),
      getPublicDynamicConfigs(getPool, isMysqlConfigured),
    ]);
  return {
    settings,
    services,
    projects,
    testimonials,
    articles,
    estimatorConfig: dynamicConfigs.estimatorConfig,
    trustData: dynamicConfigs.trustData,
    workflowFaq: dynamicConfigs.workflowFaq,
  };
}

export async function applyDefaultContactMigration(): Promise<void> {
  if (!isMysqlConfigured()) return;
  try {
    await getPool().execute<ResultSetHeader>(
      `UPDATE company_settings
       SET phone = ?, whatsapp = ?, email = ?, address = ?
       WHERE id = 1
         AND (
           (address = ? AND email = ?)
           OR email = ?
         )`,
      [
        '0877-2177-0079',
        '6287721770079',
        'mds.solution91@gmail.com',
        'Jl. HR Lukman No. 17 RT.02 RW.04, Cirimekar, Cibinong, Kabupaten Bogor 16919',
        'Jl. TB Simatupang No. 88, Cilandak Timur, Jakarta Selatan 12560',
        'penawaran@jakartaprimautama.co.id',
        'jpucontractor@gmail.com',
      ]
    );
    await getPool().execute<ResultSetHeader>(
      `UPDATE company_settings
       SET brand_name = REPLACE(brand_name, 'Jakarta Prima Utama', 'Matrix Karya Konstruksi'),
           legal_name = REPLACE(legal_name, 'Jakarta Prima Utama', 'Matrix Karya Konstruksi'),
           about_summary = REPLACE(about_summary, 'Jakarta Prima Utama', 'Matrix Karya Konstruksi')
       WHERE brand_name LIKE '%Jakarta Prima Utama%'
          OR legal_name LIKE '%Jakarta Prima Utama%'
          OR about_summary LIKE '%Jakarta Prima Utama%'`
    );
    await getPool().execute<ResultSetHeader>(
      `UPDATE testimonials
       SET quote = REPLACE(quote, 'Jakarta Prima Utama', 'Matrix Karya Konstruksi')
       WHERE quote LIKE '%Jakarta Prima Utama%'`
    );
    await getPool().execute<ResultSetHeader>(
      `UPDATE articles
       SET body = REPLACE(body, 'Jakarta Prima Utama', 'Matrix Karya Konstruksi'),
           excerpt = REPLACE(excerpt, 'Jakarta Prima Utama', 'Matrix Karya Konstruksi')
       WHERE body LIKE '%Jakarta Prima Utama%' OR excerpt LIKE '%Jakarta Prima Utama%'`
    );

    await ensureCompanyLogoColumn();
    await getPool().execute<ResultSetHeader>(
      `UPDATE company_settings
       SET logo_url = '/api/media/logo-matrix-karya-konstruksi.jpg'
       WHERE id = 1 AND (logo_url = '' OR logo_url LIKE '/src/assets/%')`
    );

    const legacyMap: Array<[string, string]> = [
      ['/src/assets/images/hero_contractor_tower_1797826906122.jpg', '/api/media/hero-contractor-tower.jpg'],
      ['/src/assets/images/project_commercial_plaza_1797826907314.jpg', '/api/media/project-commercial-plaza.jpg'],
      ['/src/assets/images/project_industrial_warehouse_1797826908107.jpg', '/api/media/project-industrial-warehouse.jpg'],
      ['/src/assets/images/service_interior_fitout_1797826910388.jpg', '/api/media/service-interior-fitout.jpg'],
      ['/src/assets/images/project_civil_infrastructure_1797826907637.jpg', '/api/media/project-civil-infrastructure.jpg'],
      ['/src/assets/images/project_luxury_residence_1797826908023.jpg', '/api/media/project-luxury-residence.jpg'],
      ['/src/assets/images/matrix_logo_red_text_1798515854312.jpg', '/api/media/logo-matrix-karya-konstruksi.jpg'],
    ];
    for (const [legacyUrl, mysqlMediaUrl] of legacyMap) {
      await getPool().execute<ResultSetHeader>(
        'UPDATE company_settings SET hero_image_url = ? WHERE hero_image_url = ?',
        [mysqlMediaUrl, legacyUrl]
      );
      await getPool().execute<ResultSetHeader>(
        'UPDATE services SET image_url = ? WHERE image_url = ?',
        [mysqlMediaUrl, legacyUrl]
      );
      await getPool().execute<ResultSetHeader>(
        'UPDATE projects SET image_url = ? WHERE image_url = ?',
        [mysqlMediaUrl, legacyUrl]
      );
    }
  } catch (err) {
    console.error('[mysql] applyDefaultContactMigration skipped:', err);
  }
}

// ============================================================================
// Mutations - Settings (100% MySQL VPS)
// ============================================================================

export async function updateCompanySettings(data: Omit<CompanySettings, 'id'>): Promise<CompanySettings> {
  if (!isMysqlConfigured()) {
    previewStore.settings = { id: 1, ...data };
    return { ...previewStore.settings };
  }
  try {
    await ensureCompanyLogoColumn();
    const [result] = await getPool().execute<ResultSetHeader>(
      `UPDATE company_settings SET
        brand_name = ?, legal_name = ?, hero_badge = ?, hero_headline = ?,
        hero_subheadline = ?, hero_image_url = ?, logo_url = ?, kpi_projects = ?, kpi_projects_label = ?,
        kpi_years = ?, kpi_years_label = ?, kpi_ontime = ?, kpi_ontime_label = ?,
        kpi_cert = ?, kpi_cert_label = ?, about_summary = ?, phone = ?,
        whatsapp = ?, email = ?, address = ?, office_hours = ?
       WHERE id = 1`,
      [
        data.brand_name,
        data.legal_name,
        data.hero_badge,
        data.hero_headline,
        data.hero_subheadline,
        data.hero_image_url,
        data.logo_url,
        data.kpi_projects,
        data.kpi_projects_label,
        data.kpi_years,
        data.kpi_years_label,
        data.kpi_ontime,
        data.kpi_ontime_label,
        data.kpi_cert,
        data.kpi_cert_label,
        data.about_summary,
        data.phone,
        data.whatsapp,
        data.email,
        data.address,
        data.office_hours,
      ]
    );
    if (result.affectedRows === 0) {
      await getPool().execute(
        `INSERT INTO company_settings (
          id, brand_name, legal_name, hero_badge, hero_headline, hero_subheadline, hero_image_url, logo_url,
          kpi_projects, kpi_projects_label, kpi_years, kpi_years_label,
          kpi_ontime, kpi_ontime_label, kpi_cert, kpi_cert_label,
          about_summary, phone, whatsapp, email, address, office_hours
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.brand_name,
          data.legal_name,
          data.hero_badge,
          data.hero_headline,
          data.hero_subheadline,
          data.hero_image_url,
          data.logo_url,
          data.kpi_projects,
          data.kpi_projects_label,
          data.kpi_years,
          data.kpi_years_label,
          data.kpi_ontime,
          data.kpi_ontime_label,
          data.kpi_cert,
          data.kpi_cert_label,
          data.about_summary,
          data.phone,
          data.whatsapp,
          data.email,
          data.address,
          data.office_hours,
        ]
      );
    }
    return getCompanySettings();
  } catch (err) {
    console.error('[mysql] updateCompanySettings failed:', err);
    throw new Error('Gagal menyimpan perubahan profil perusahaan ke MySQL VPS.', { cause: err });
  }
}

// ============================================================================
// Mutations - Projects (100% MySQL VPS)
// ============================================================================

export async function createProject(input: Omit<ProjectItem, 'id' | 'slug'>): Promise<ProjectItem> {
  const slug = `${toSlug(input.title)}-${Date.now().toString(36).slice(-4)}`;
  const media = {
    before_image_url: input.before_image_url || '',
    progress_gallery: input.progress_gallery || [],
  };
  if (!isMysqlConfigured()) {
    const created: ProjectItem = { ...input, id: previewStore.nextProjectId++, slug };
    previewStore.projects.unshift(created);
    await saveProjectMedia(created.id, media, getPool, isMysqlConfigured).catch(() => {});
    return { ...created, ...media };
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>(
      `INSERT INTO projects (
        slug, title, category, location, year, area_m2, client_name,
        budget_label, duration_months, status, progress_pct, summary,
        scope_notes, image_url, is_featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        slug,
        input.title,
        input.category,
        input.location,
        input.year,
        input.area_m2,
        input.client_name,
        input.budget_label,
        input.duration_months,
        input.status,
        input.progress_pct,
        input.summary,
        input.scope_notes,
        input.image_url,
        input.is_featured ? 1 : 0,
      ]
    );
    await saveProjectMedia(result.insertId, media, getPool, isMysqlConfigured).catch(() => {});
    const [rows] = await getPool().execute<RowDataPacket[]>(
      'SELECT * FROM projects WHERE id = ? LIMIT 1',
      [result.insertId]
    );
    const base = rows.length > 0 ? mapProjectRow(rows[0]) : { ...input, id: result.insertId, slug };
    return { ...base, ...media };
  } catch (err) {
    console.error('[mysql] createProject failed:', err);
    throw new Error('Gagal menambahkan proyek baru ke MySQL VPS.', { cause: err });
  }
}

export async function updateProject(id: number, input: Omit<ProjectItem, 'id' | 'slug'>): Promise<ProjectItem | null> {
  const media = {
    before_image_url: input.before_image_url || '',
    progress_gallery: input.progress_gallery || [],
  };
  if (!isMysqlConfigured()) {
    const idx = previewStore.projects.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const updated: ProjectItem = { ...previewStore.projects[idx], ...input, id };
    previewStore.projects[idx] = updated;
    await saveProjectMedia(id, media, getPool, isMysqlConfigured).catch(() => {});
    return { ...updated, ...media };
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>(
      `UPDATE projects SET
        title = ?, category = ?, location = ?, year = ?, area_m2 = ?,
        client_name = ?, budget_label = ?, duration_months = ?, status = ?,
        progress_pct = ?, summary = ?, scope_notes = ?, image_url = ?, is_featured = ?
       WHERE id = ?`,
      [
        input.title,
        input.category,
        input.location,
        input.year,
        input.area_m2,
        input.client_name,
        input.budget_label,
        input.duration_months,
        input.status,
        input.progress_pct,
        input.summary,
        input.scope_notes,
        input.image_url,
        input.is_featured ? 1 : 0,
        id,
      ]
    );
    if (result.affectedRows === 0) return null;
    await saveProjectMedia(id, media, getPool, isMysqlConfigured).catch(() => {});
    const [rows] = await getPool().execute<RowDataPacket[]>('SELECT * FROM projects WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) return null;
    return { ...mapProjectRow(rows[0]), ...media };
  } catch (err) {
    console.error('[mysql] updateProject failed:', err);
    throw new Error('Gagal memperbarui proyek di MySQL VPS.', { cause: err });
  }
}

export async function deleteProject(id: number): Promise<boolean> {
  if (!isMysqlConfigured()) {
    const before = previewStore.projects.length;
    previewStore.projects = previewStore.projects.filter((p) => p.id !== id);
    return previewStore.projects.length < before;
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>('DELETE FROM projects WHERE id = ?', [id]);
    return result.affectedRows > 0;
  } catch (err) {
    console.error('[mysql] deleteProject failed:', err);
    throw new Error('Gagal menghapus proyek dari MySQL VPS.', { cause: err });
  }
}

// ============================================================================
// Mutations - Services (100% MySQL VPS)
// ============================================================================

export async function createService(input: Omit<ServiceItem, 'id'>): Promise<ServiceItem> {
  if (!isMysqlConfigured()) {
    const created: ServiceItem = {
      ...input,
      id: previewStore.nextServiceId++,
      deliverables: [...input.deliverables],
    };
    previewStore.services.push(created);
    return { ...created, deliverables: [...created.deliverables] };
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>(
      `INSERT INTO services (code, title, short_desc, full_desc, deliverables, image_url, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.code,
        input.title,
        input.short_desc,
        input.full_desc,
        JSON.stringify(input.deliverables),
        input.image_url,
        input.sort_order,
        input.is_active ? 1 : 0,
      ]
    );
    const [rows] = await getPool().execute<RowDataPacket[]>(
      'SELECT * FROM services WHERE id = ? LIMIT 1',
      [result.insertId]
    );
    return rows.length > 0 ? mapServiceRow(rows[0]) : { ...input, id: result.insertId };
  } catch (err) {
    console.error('[mysql] createService failed:', err);
    throw new Error('Gagal menambahkan layanan ke MySQL VPS.', { cause: err });
  }
}

export async function updateService(id: number, input: Omit<ServiceItem, 'id'>): Promise<ServiceItem | null> {
  if (!isMysqlConfigured()) {
    const idx = previewStore.services.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    const updated: ServiceItem = { ...input, id, deliverables: [...input.deliverables] };
    previewStore.services[idx] = updated;
    return { ...updated, deliverables: [...updated.deliverables] };
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>(
      `UPDATE services SET
        code = ?, title = ?, short_desc = ?, full_desc = ?,
        deliverables = ?, image_url = ?, sort_order = ?, is_active = ?
       WHERE id = ?`,
      [
        input.code,
        input.title,
        input.short_desc,
        input.full_desc,
        JSON.stringify(input.deliverables),
        input.image_url,
        input.sort_order,
        input.is_active ? 1 : 0,
        id,
      ]
    );
    if (result.affectedRows === 0) return null;
    const [rows] = await getPool().execute<RowDataPacket[]>(
      'SELECT * FROM services WHERE id = ? LIMIT 1',
      [id]
    );
    return rows.length > 0 ? mapServiceRow(rows[0]) : null;
  } catch (err) {
    console.error('[mysql] updateService failed:', err);
    throw new Error('Gagal memperbarui layanan di MySQL VPS.', { cause: err });
  }
}

export async function deleteService(id: number): Promise<boolean> {
  if (!isMysqlConfigured()) {
    const before = previewStore.services.length;
    previewStore.services = previewStore.services.filter((s) => s.id !== id);
    return previewStore.services.length < before;
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>('DELETE FROM services WHERE id = ?', [id]);
    return result.affectedRows > 0;
  } catch (err) {
    console.error('[mysql] deleteService failed:', err);
    throw new Error('Gagal menghapus layanan dari MySQL VPS.', { cause: err });
  }
}

// ============================================================================
// Mutations - Articles (100% MySQL VPS)
// ============================================================================

export async function createArticle(input: Omit<ArticleItem, 'id' | 'slug'>): Promise<ArticleItem> {
  const slug = `${toSlug(input.title)}-${Date.now().toString(36).slice(-4)}`;
  if (!isMysqlConfigured()) {
    const created: ArticleItem = { ...input, id: previewStore.nextArticleId++, slug };
    previewStore.articles.unshift(created);
    return { ...created };
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>(
      `INSERT INTO articles (slug, title, category, excerpt, body, read_minutes, author_name, published_at, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        slug,
        input.title,
        input.category,
        input.excerpt,
        input.body,
        input.read_minutes,
        input.author_name,
        input.published_at,
        input.is_published ? 1 : 0,
      ]
    );
    const [rows] = await getPool().execute<RowDataPacket[]>(
      'SELECT * FROM articles WHERE id = ? LIMIT 1',
      [result.insertId]
    );
    return rows.length > 0 ? mapArticleRow(rows[0]) : { ...input, id: result.insertId, slug };
  } catch (err) {
    console.error('[mysql] createArticle failed:', err);
    throw new Error('Gagal menambahkan artikel ke MySQL VPS.', { cause: err });
  }
}

export async function updateArticle(id: number, input: Omit<ArticleItem, 'id' | 'slug'>): Promise<ArticleItem | null> {
  if (!isMysqlConfigured()) {
    const idx = previewStore.articles.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    const updated: ArticleItem = { ...previewStore.articles[idx], ...input, id };
    previewStore.articles[idx] = updated;
    return { ...updated };
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>(
      `UPDATE articles SET
        title = ?, category = ?, excerpt = ?, body = ?,
        read_minutes = ?, author_name = ?, published_at = ?, is_published = ?
       WHERE id = ?`,
      [
        input.title,
        input.category,
        input.excerpt,
        input.body,
        input.read_minutes,
        input.author_name,
        input.published_at,
        input.is_published ? 1 : 0,
        id,
      ]
    );
    if (result.affectedRows === 0) return null;
    const [rows] = await getPool().execute<RowDataPacket[]>('SELECT * FROM articles WHERE id = ? LIMIT 1', [id]);
    return rows.length > 0 ? mapArticleRow(rows[0]) : null;
  } catch (err) {
    console.error('[mysql] updateArticle failed:', err);
    throw new Error('Gagal memperbarui artikel di MySQL VPS.', { cause: err });
  }
}

export async function deleteArticle(id: number): Promise<boolean> {
  if (!isMysqlConfigured()) {
    const before = previewStore.articles.length;
    previewStore.articles = previewStore.articles.filter((a) => a.id !== id);
    return previewStore.articles.length < before;
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>('DELETE FROM articles WHERE id = ?', [id]);
    return result.affectedRows > 0;
  } catch (err) {
    console.error('[mysql] deleteArticle failed:', err);
    throw new Error('Gagal menghapus artikel dari MySQL VPS.', { cause: err });
  }
}

// ============================================================================
// Inquiries (Public submit, Admin manage — 100% MySQL VPS)
// ============================================================================

export async function listInquiries(): Promise<InquiryItem[]> {
  if (!isMysqlConfigured()) {
    return previewStore.inquiries
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
      .map((i) => ({ ...i }));
  }
  try {
    const [rows] = await getPool().execute<RowDataPacket[]>(
      'SELECT * FROM inquiries ORDER BY created_at DESC, id DESC'
    );
    return rows.map(mapInquiryRow);
  } catch (err) {
    console.error('[mysql] listInquiries failed:', err);
    throw new Error('Gagal memuat permintaan penawaran dari MySQL VPS.', { cause: err });
  }
}

export async function createInquiry(
  input: Omit<InquiryItem, 'id' | 'status' | 'internal_notes' | 'created_at'>
): Promise<InquiryItem> {
  if (!isMysqlConfigured()) {
    const created: InquiryItem = {
      ...input,
      id: previewStore.nextInquiryId++,
      status: 'Baru',
      internal_notes: '',
      created_at: new Date().toISOString(),
    };
    previewStore.inquiries.unshift(created);
    return { ...created };
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>(
      `INSERT INTO inquiries (
        full_name, company_name, email, phone, service_type,
        project_location, area_m2, estimated_budget, message, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Baru')`,
      [
        input.full_name,
        input.company_name,
        input.email,
        input.phone,
        input.service_type,
        input.project_location,
        input.area_m2,
        input.estimated_budget,
        input.message,
      ]
    );
    const [rows] = await getPool().execute<RowDataPacket[]>(
      'SELECT * FROM inquiries WHERE id = ? LIMIT 1',
      [result.insertId]
    );
    if (rows.length > 0) return mapInquiryRow(rows[0]);
    return {
      ...input,
      id: result.insertId,
      status: 'Baru',
      internal_notes: '',
      created_at: new Date().toISOString(),
    };
  } catch (err) {
    console.error('[mysql] createInquiry failed:', err);
    throw new Error('Gagal mengirim permintaan penawaran ke MySQL VPS.', { cause: err });
  }
}

export async function updateInquiry(
  id: number,
  status: InquiryStatus,
  internalNotes: string
): Promise<InquiryItem | null> {
  if (!isMysqlConfigured()) {
    const idx = previewStore.inquiries.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    const updated: InquiryItem = { ...previewStore.inquiries[idx], status, internal_notes: internalNotes };
    previewStore.inquiries[idx] = updated;
    return { ...updated };
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>(
      'UPDATE inquiries SET status = ?, internal_notes = ? WHERE id = ?',
      [status, internalNotes, id]
    );
    if (result.affectedRows === 0) return null;
    const [rows] = await getPool().execute<RowDataPacket[]>(
      'SELECT * FROM inquiries WHERE id = ? LIMIT 1',
      [id]
    );
    return rows.length > 0 ? mapInquiryRow(rows[0]) : null;
  } catch (err) {
    console.error('[mysql] updateInquiry failed:', err);
    throw new Error('Gagal memperbarui status penawaran di MySQL VPS.', { cause: err });
  }
}

export async function deleteInquiry(id: number): Promise<boolean> {
  if (!isMysqlConfigured()) {
    const before = previewStore.inquiries.length;
    previewStore.inquiries = previewStore.inquiries.filter((i) => i.id !== id);
    return previewStore.inquiries.length < before;
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>('DELETE FROM inquiries WHERE id = ?', [id]);
    return result.affectedRows > 0;
  } catch (err) {
    console.error('[mysql] deleteInquiry failed:', err);
    throw new Error('Gagal menghapus permintaan penawaran dari MySQL VPS.', { cause: err });
  }
}

// ============================================================================
// Visitor Sessions & Opt-In Leads (MySQL VPS + graceful fallback)
// ============================================================================

let visitorTableState: 'unknown' | 'ready' | 'unavailable' = 'unknown';
let visitorTablePromise: Promise<boolean> | null = null;

async function ensureVisitorSessionsTable(): Promise<boolean> {
  if (!isMysqlConfigured()) return false;
  if (visitorTableState === 'ready') return true;
  if (visitorTableState === 'unavailable') return false;
  if (visitorTablePromise) return visitorTablePromise;

  visitorTablePromise = (async () => {
    try {
      const db = getPool();
      try {
        await db.execute('SELECT 1 FROM visitor_sessions LIMIT 1');
        visitorTableState = 'ready';
        return true;
      } catch {
        await db.execute(`
          CREATE TABLE IF NOT EXISTS visitor_sessions (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            session_key VARCHAR(64) NOT NULL UNIQUE,
            started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            ended_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            duration_seconds INT UNSIGNED NOT NULL DEFAULT 0,
            pages_viewed TEXT NOT NULL,
            device_type VARCHAR(20) NOT NULL DEFAULT 'Desktop',
            referrer VARCHAR(255) NOT NULL DEFAULT 'Langsung',
            visitor_name VARCHAR(140) NOT NULL DEFAULT '',
            visitor_email VARCHAR(180) NOT NULL DEFAULT '',
            visitor_phone VARCHAR(40) NOT NULL DEFAULT '',
            lead_source VARCHAR(80) NOT NULL DEFAULT 'Kunjungan Anonim',
            interest_summary VARCHAR(400) NOT NULL DEFAULT '',
            marketing_consent TINYINT(1) NOT NULL DEFAULT 0,
            follow_up_status ENUM('Belum Dihubungi', 'Sudah Dihubungi', 'Tertarik', 'Selesai') NOT NULL DEFAULT 'Belum Dihubungi',
            notes TEXT NULL,
            INDEX idx_visitor_started (started_at),
            INDEX idx_visitor_email (visitor_email),
            INDEX idx_visitor_followup (follow_up_status, started_at)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        visitorTableState = 'ready';
        return true;
      }
    } catch (err) {
      console.warn(
        '[mysql] visitor_sessions table unavailable (using in-memory session buffer):',
        (err as Error).message
      );
      visitorTableState = 'unavailable';
      return false;
    } finally {
      visitorTablePromise = null;
    }
  })();

  return visitorTablePromise;
}

export async function getVisitorStorageStatus(): Promise<{ mysqlTableReady: boolean }> {
  const ready = await ensureVisitorSessionsTable();
  return { mysqlTableReady: ready };
}

function mergePagesViewed(existing: string[], incoming: string[]): string[] {
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const item of [...existing, ...incoming]) {
    const clean = item.trim().slice(0, 80);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      merged.push(clean);
      if (merged.length >= 30) break;
    }
  }
  return merged;
}

function mapVisitorRow(row: RowDataPacket): VisitorSessionItem {
  const started =
    row.started_at instanceof Date
      ? row.started_at.toISOString()
      : String(row.started_at || new Date().toISOString());
  const ended =
    row.ended_at instanceof Date
      ? row.ended_at.toISOString()
      : String(row.ended_at || started);
  const dev = String(row.device_type || 'Desktop');
  const deviceType: VisitorDeviceType =
    dev === 'Mobile' || dev === 'Tablet' ? dev : 'Desktop';
  return {
    id: Number(row.id),
    session_key: String(row.session_key),
    started_at: started,
    ended_at: ended,
    duration_seconds: Math.max(0, Number(row.duration_seconds || 0)),
    pages_viewed: parseDeliverables(row.pages_viewed),
    device_type: deviceType,
    referrer: String(row.referrer || 'Langsung'),
    visitor_name: String(row.visitor_name || ''),
    visitor_email: String(row.visitor_email || ''),
    visitor_phone: String(row.visitor_phone || ''),
    lead_source: String(row.lead_source || 'Kunjungan Anonim'),
    interest_summary: String(row.interest_summary || ''),
    marketing_consent: Boolean(row.marketing_consent),
    follow_up_status: (row.follow_up_status as VisitorFollowUpStatus) || 'Belum Dihubungi',
    notes: String(row.notes || ''),
  };
}

export async function trackVisitorSession(input: {
  session_key: string;
  pages_viewed: string[];
  device_type: VisitorDeviceType;
  referrer: string;
}): Promise<void> {
  const useMysql = await ensureVisitorSessionsTable();
  if (!useMysql) {
    const nowIso = new Date().toISOString();
    const idx = previewStore.visitorSessions.findIndex((s) => s.session_key === input.session_key);
    if (idx === -1) {
      previewStore.visitorSessions.unshift({
        id: previewStore.nextVisitorId++,
        session_key: input.session_key,
        started_at: nowIso,
        ended_at: nowIso,
        duration_seconds: 0,
        pages_viewed: mergePagesViewed([], input.pages_viewed),
        device_type: input.device_type,
        referrer: input.referrer || 'Langsung',
        visitor_name: '',
        visitor_email: '',
        visitor_phone: '',
        lead_source: 'Kunjungan Anonim',
        interest_summary: '',
        marketing_consent: false,
        follow_up_status: 'Belum Dihubungi',
        notes: '',
      });
      if (previewStore.visitorSessions.length > 500) {
        previewStore.visitorSessions.length = 500;
      }
    } else {
      const existing = previewStore.visitorSessions[idx];
      const startMs = Date.parse(existing.started_at);
      const endMs = Date.now();
      const duration = Number.isFinite(startMs) ? Math.max(0, Math.round((endMs - startMs) / 1000)) : existing.duration_seconds;
      previewStore.visitorSessions[idx] = {
        ...existing,
        ended_at: nowIso,
        duration_seconds: Math.max(existing.duration_seconds, duration),
        pages_viewed: mergePagesViewed(existing.pages_viewed, input.pages_viewed),
      };
    }
    return;
  }

  try {
    const db = getPool();
    const [rows] = await db.execute<RowDataPacket[]>(
      'SELECT id, pages_viewed FROM visitor_sessions WHERE session_key = ? LIMIT 1',
      [input.session_key]
    );
    if (rows.length === 0) {
      const pages = mergePagesViewed([], input.pages_viewed);
      await db.execute<ResultSetHeader>(
        `INSERT INTO visitor_sessions (
          session_key, started_at, ended_at, duration_seconds, pages_viewed, device_type, referrer
        ) VALUES (?, NOW(), NOW(), 0, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          ended_at = NOW(),
          duration_seconds = GREATEST(duration_seconds, TIMESTAMPDIFF(SECOND, started_at, NOW()))`,
        [
          input.session_key,
          JSON.stringify(pages),
          input.device_type,
          input.referrer || 'Langsung',
        ]
      );
    } else {
      const existingPages = parseDeliverables(rows[0].pages_viewed);
      const mergedPages = mergePagesViewed(existingPages, input.pages_viewed);
      await db.execute<ResultSetHeader>(
        `UPDATE visitor_sessions
         SET ended_at = NOW(),
             duration_seconds = GREATEST(duration_seconds, TIMESTAMPDIFF(SECOND, started_at, NOW())),
             pages_viewed = ?
         WHERE session_key = ?`,
        [JSON.stringify(mergedPages), input.session_key]
      );
    }
  } catch (err) {
    console.warn('[mysql] trackVisitorSession failed:', (err as Error).message);
  }
}

export async function attachVisitorLead(input: {
  session_key: string;
  visitor_name: string;
  visitor_email: string;
  visitor_phone: string;
  lead_source: string;
  interest_summary: string;
  marketing_consent: boolean;
  pages_viewed?: string[];
  device_type?: VisitorDeviceType;
  referrer?: string;
}): Promise<VisitorSessionItem> {
  const useMysql = await ensureVisitorSessionsTable();
  const incomingPages = input.pages_viewed ?? [];

  if (!useMysql) {
    const nowIso = new Date().toISOString();
    const idx = previewStore.visitorSessions.findIndex((s) => s.session_key === input.session_key);
    if (idx === -1) {
      const created: VisitorSessionItem = {
        id: previewStore.nextVisitorId++,
        session_key: input.session_key,
        started_at: nowIso,
        ended_at: nowIso,
        duration_seconds: 0,
        pages_viewed: mergePagesViewed([], incomingPages),
        device_type: input.device_type || 'Desktop',
        referrer: input.referrer || 'Langsung',
        visitor_name: input.visitor_name,
        visitor_email: input.visitor_email,
        visitor_phone: input.visitor_phone,
        lead_source: input.lead_source,
        interest_summary: input.interest_summary,
        marketing_consent: input.marketing_consent,
        follow_up_status: 'Belum Dihubungi',
        notes: '',
      };
      previewStore.visitorSessions.unshift(created);
      return { ...created };
    }
    const existing = previewStore.visitorSessions[idx];
    const startMs = Date.parse(existing.started_at);
    const duration = Number.isFinite(startMs)
      ? Math.max(existing.duration_seconds, Math.round((Date.now() - startMs) / 1000))
      : existing.duration_seconds;
    const updated: VisitorSessionItem = {
      ...existing,
      ended_at: nowIso,
      duration_seconds: duration,
      pages_viewed: mergePagesViewed(existing.pages_viewed, incomingPages),
      visitor_name: input.visitor_name || existing.visitor_name,
      visitor_email: input.visitor_email || existing.visitor_email,
      visitor_phone: input.visitor_phone || existing.visitor_phone,
      lead_source: input.lead_source || existing.lead_source,
      interest_summary: input.interest_summary || existing.interest_summary,
      marketing_consent: existing.marketing_consent || input.marketing_consent,
    };
    previewStore.visitorSessions[idx] = updated;
    return { ...updated };
  }

  try {
    const db = getPool();
    const [existingRows] = await db.execute<RowDataPacket[]>(
      'SELECT * FROM visitor_sessions WHERE session_key = ? LIMIT 1',
      [input.session_key]
    );
    if (existingRows.length === 0) {
      const pages = mergePagesViewed([], incomingPages);
      const [result] = await db.execute<ResultSetHeader>(
        `INSERT INTO visitor_sessions (
          session_key, started_at, ended_at, duration_seconds, pages_viewed, device_type, referrer,
          visitor_name, visitor_email, visitor_phone, lead_source, interest_summary, marketing_consent
        ) VALUES (?, NOW(), NOW(), 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.session_key,
          JSON.stringify(pages),
          input.device_type || 'Desktop',
          input.referrer || 'Langsung',
          input.visitor_name,
          input.visitor_email,
          input.visitor_phone,
          input.lead_source,
          input.interest_summary,
          input.marketing_consent ? 1 : 0,
        ]
      );
      const [rows] = await db.execute<RowDataPacket[]>(
        'SELECT * FROM visitor_sessions WHERE id = ? LIMIT 1',
        [result.insertId]
      );
      if (rows.length > 0) return mapVisitorRow(rows[0]);
    } else {
      const existing = mapVisitorRow(existingRows[0]);
      const mergedPages = mergePagesViewed(existing.pages_viewed, incomingPages);
      await db.execute<ResultSetHeader>(
        `UPDATE visitor_sessions
         SET ended_at = NOW(),
             duration_seconds = GREATEST(duration_seconds, TIMESTAMPDIFF(SECOND, started_at, NOW())),
             pages_viewed = ?,
             visitor_name = ?,
             visitor_email = ?,
             visitor_phone = ?,
             lead_source = ?,
             interest_summary = ?,
             marketing_consent = ?
         WHERE session_key = ?`,
        [
          JSON.stringify(mergedPages),
          input.visitor_name || existing.visitor_name,
          input.visitor_email || existing.visitor_email,
          input.visitor_phone || existing.visitor_phone,
          input.lead_source || existing.lead_source,
          input.interest_summary || existing.interest_summary,
          existing.marketing_consent || input.marketing_consent ? 1 : 0,
          input.session_key,
        ]
      );
      const [rows] = await db.execute<RowDataPacket[]>(
        'SELECT * FROM visitor_sessions WHERE session_key = ? LIMIT 1',
        [input.session_key]
      );
      if (rows.length > 0) return mapVisitorRow(rows[0]);
    }
    throw new Error('Gagal menyimpan data kunjungan.');
  } catch (err) {
    console.error('[mysql] attachVisitorLead failed:', err);
    throw new Error('Gagal menyimpan riwayat kunjungan dan kontak ke MySQL VPS.', { cause: err });
  }
}

export async function listVisitorSessions(): Promise<VisitorSessionItem[]> {
  const useMysql = await ensureVisitorSessionsTable();
  if (!useMysql) {
    return previewStore.visitorSessions
      .slice()
      .sort((a, b) => b.started_at.localeCompare(a.started_at) || b.id - a.id)
      .map((s) => ({ ...s, pages_viewed: [...s.pages_viewed] }));
  }
  try {
    const [rows] = await getPool().execute<RowDataPacket[]>(
      'SELECT * FROM visitor_sessions ORDER BY started_at DESC, id DESC LIMIT 500'
    );
    return rows.map(mapVisitorRow);
  } catch (err) {
    console.error('[mysql] listVisitorSessions failed:', err);
    throw new Error('Gagal memuat catatan kunjungan dari MySQL VPS.', { cause: err });
  }
}

export async function updateVisitorSessionFollowUp(
  id: number,
  followUpStatus: VisitorFollowUpStatus,
  notes: string
): Promise<VisitorSessionItem | null> {
  const useMysql = await ensureVisitorSessionsTable();
  if (!useMysql) {
    const idx = previewStore.visitorSessions.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    const updated: VisitorSessionItem = {
      ...previewStore.visitorSessions[idx],
      follow_up_status: followUpStatus,
      notes,
    };
    previewStore.visitorSessions[idx] = updated;
    return { ...updated, pages_viewed: [...updated.pages_viewed] };
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>(
      'UPDATE visitor_sessions SET follow_up_status = ?, notes = ? WHERE id = ?',
      [followUpStatus, notes, id]
    );
    if (result.affectedRows === 0) return null;
    const [rows] = await getPool().execute<RowDataPacket[]>(
      'SELECT * FROM visitor_sessions WHERE id = ? LIMIT 1',
      [id]
    );
    return rows.length > 0 ? mapVisitorRow(rows[0]) : null;
  } catch (err) {
    console.error('[mysql] updateVisitorSessionFollowUp failed:', err);
    throw new Error('Gagal memperbarui status tindak lanjut pengunjung.', { cause: err });
  }
}

export async function deleteVisitorSession(id: number): Promise<boolean> {
  const useMysql = await ensureVisitorSessionsTable();
  if (!useMysql) {
    const before = previewStore.visitorSessions.length;
    previewStore.visitorSessions = previewStore.visitorSessions.filter((s) => s.id !== id);
    return previewStore.visitorSessions.length < before;
  }
  try {
    const [result] = await getPool().execute<ResultSetHeader>(
      'DELETE FROM visitor_sessions WHERE id = ?',
      [id]
    );
    return result.affectedRows > 0;
  } catch (err) {
    console.error('[mysql] deleteVisitorSession failed:', err);
    throw new Error('Gagal menghapus catatan kunjungan.', { cause: err });
  }
}

