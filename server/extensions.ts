import fs from 'fs';
import path from 'path';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type {
  AdminAuditLogItem,
  AdminRole,
  AdminUserItem,
  AnalyticsOverview,
  EstimatorConfig,
  InquiryItem,
  OfferTemplateConfig,
  ProjectProgressPhoto,
  SurveyBookingItem,
  SurveyBookingStatus,
  TrustSectionData,
  VisitorSessionItem,
  WorkflowFaqData,
} from '../src/types.ts';

export const DEFAULT_ESTIMATOR_CONFIG: EstimatorConfig = {
  regionNote:
    'Angka bersifat indikatif (belum termasuk uji tanah, PBG, dan pajak), dihitung dari referensi harga satuan bangunan di wilayah Jabodetabek.',
  buildingTypes: [
    {
      id: 'komersial',
      label: 'Gedung Komersial',
      service: 'Konstruksi Gedung Komersial',
      baseMin: 5800000,
      baseMax: 7400000,
    },
    {
      id: 'industri',
      label: 'Gudang / Industri',
      service: 'Fasilitas Industri & Gudang',
      baseMin: 3400000,
      baseMax: 4600000,
    },
    {
      id: 'renovasi',
      label: 'Renovasi & Interior',
      service: 'Renovasi & Interior Kantor',
      baseMin: 2800000,
      baseMax: 4200000,
    },
    {
      id: 'hunian',
      label: 'Hunian Modern',
      service: 'Konstruksi Gedung Komersial',
      baseMin: 5200000,
      baseMax: 7200000,
    },
  ],
  specTiers: [
    {
      id: 'standar',
      label: 'Standar',
      multiplier: 1.0,
      desc: 'Material SNI fungsional dan efisien.',
    },
    {
      id: 'menengah',
      label: 'Menengah',
      multiplier: 1.25,
      desc: 'Finishing arsitektur rapi dengan utilitas modern.',
    },
    {
      id: 'premium',
      label: 'Premium',
      multiplier: 1.55,
      desc: 'Spesifikasi fasad, akustik, dan MEP kelas atas.',
    },
  ],
};

export const DEFAULT_TRUST_DATA: TrustSectionData = {
  certifications: [
    {
      id: 'sbu-g7',
      code: 'SBU · Grade 7',
      title: 'Sertifikat Badan Usaha Jasa Pelaksana Konstruksi (BG001 - Kualifikasi Besar)',
      issuer: 'LPJK Kementerian PUPR',
      validity: 'Aktif · Terverifikasi OSS',
    },
    {
      id: 'iso-9001',
      code: 'ISO 9001:2015',
      title: 'Sistem Manajemen Mutu Konstruksi Gedung & Infrastruktur Sipil',
      issuer: 'Lembaga Sertifikasi Internasional',
      validity: 'Terakreditasi KAN',
    },
    {
      id: 'iso-45001',
      code: 'ISO 45001:2018',
      title: 'Sistem Manajemen Keselamatan & Kesehatan Kerja (SMK3 / Zero Accident)',
      issuer: 'Audit K3 Konstruksi Nasional',
      validity: 'Aktif · Audit Tahunan',
    },
    {
      id: 'nib-pkp',
      code: 'NIB & PKP',
      title: 'Nomor Induk Berusaha, Pengusaha Kena Pajak (Faktur Pajak Resmi), & SKT',
      issuer: 'OSS RBA & DJP RI',
      validity: 'Badan Usaha Aktif',
    },
  ],
  clients: [
    { id: 'c1', name: 'PT Setiabudi Propertindo', sector: 'Komersial & Perkantoran' },
    { id: 'c2', name: 'PT Lintas Rantai Nusantara', sector: 'Logistik & Pergudangan' },
    { id: 'c3', name: 'PT Bintang Finansial Tbk', sector: 'Perbankan & Korporasi' },
    { id: 'c4', name: 'PT Graha Mandiri Utama', sector: 'Properti Terpadu' },
    { id: 'c5', name: 'Konsorsium Kawasan Karawang', sector: 'Infrastruktur Industri' },
    { id: 'c6', name: 'PT Mitra Medika Nusantara', sector: 'Fasilitas Kesehatan' },
  ],
};

export const DEFAULT_WORKFLOW_FAQ: WorkflowFaqData = {
  workflowSteps: [
    {
      step: '01',
      title: 'Konsultasi & Survei Lokasi',
      desc: 'Tim teknik meninjau kondisi lahan, akses alat, kontur, dan kebutuhan fungsional secara langsung tanpa biaya survei di wilayah Jabodetabek.',
    },
    {
      step: '02',
      title: 'Gambar Kerja & RAB Transparan',
      desc: 'Penyusunan spesifikasi material SNI, BoQ rinci, serta jadwal kerja (S-Curve) sehingga nilai kontrak jelas sejak awal.',
    },
    {
      step: '03',
      title: 'Pelaksanaan & Laporan Mingguan',
      desc: 'Pekerjaan diawasi manajer proyek & ahli K3 bersertifikat SKK dengan laporan progres foto mingguan dan kontrol mutu material.',
    },
    {
      step: '04',
      title: 'Serah Terima & Masa Retensi',
      desc: 'Uji laik fungsi MEP, penyerahan as-built drawing, serta jaminan pemeliharaan (retensi) penuh selama masa garansi kontrak.',
    },
  ],
  faqs: [
    {
      id: 'faq-1',
      question: 'Bagaimana skema pembayaran termin proyek di PT Matrix Karya Konstruksi?',
      answer:
        'Pembayaran dilakukan bertahap sesuai progres fisik di lapangan (misalnya DP 20% setelah tanda tangan SPK, lalu termin bertahap 30%–50%–80%–95% setelah berita acara opname disetujui bersama, dan 5% retensi ditahan selama masa pemeliharaan).',
    },
    {
      id: 'faq-2',
      question: 'Apakah tersedia garansi pemeliharaan setelah bangunan diserahterimakan?',
      answer:
        'Ya. Seluruh proyek disertai masa retensi/pemeliharaan standar selama 3 hingga 6 bulan (atau sesuai perjanjian kontrak) ditambah garansi struktur sesuai peraturan jasa konstruksi.',
    },
    {
      id: 'faq-3',
      question: 'Apakah perusahaan dapat membantu pengurusan perizinan PBG (IMB) dan SLF?',
      answer:
        'Tim perizinan dan perencana teknis kami dapat mendampingi penyiapan dokumen struktur, arsitektur, dan MEP yang dipersyaratkan untuk pengurusan PBG maupun Sertifikat Laik Fungsi (SLF).',
    },
    {
      id: 'faq-4',
      question: 'Berapa lama penyusunan RAB resmi setelah survei lokasi dilakukan?',
      answer:
        'Setelah survei lapangan dan gambar konsep tersedia, tim estimator kami menyusun dokumen BoQ dan RAB penawaran resmi dalam waktu 3 sampai 5 hari kerja.',
    },
    {
      id: 'faq-5',
      question: 'Apakah PT Matrix Karya Konstruksi melayani proyek di luar Jabodetabek?',
      answer:
        'Ya. Selain wilayah Jabodetabek, kami aktif mengerjakan fasilitas industri, pergudangan, dan komersial di Jawa Barat (Karawang, Cikarang, Bandung), Jawa Tengah, Jawa Timur, hingga Bali.',
    },
  ],
};

export const DEFAULT_OFFER_TEMPLATES: OfferTemplateConfig = {
  emailSubject: 'Penawaran Konstruksi & Jadwal Survei — {{layanan}} ({{brand}})',
  emailBody:
    'Yth. Bapak/Ibu {{nama}},\n\nTerima kasih telah mengunjungi situs {{brand}} dan meninjau layanan {{layanan}} ({{estimasi}}).\n\nTim estimator kami siap membantu menyiapkan rincian RAB resmi serta menjadwalkan survei lokasi tanpa biaya awal di area Jabodetabek. Silakan balas email ini atau hubungi WhatsApp kami di {{telepon}} untuk menentukan waktu diskusi.\n\nHormat kami,\nTim Estimator {{brand}}',
  whatsappBody:
    'Halo Bapak/Ibu {{nama}}, kami dari {{brand}}. Terima kasih atas ketertarikan Anda pada layanan *{{layanan}}* ({{estimasi}}). Apakah berkenan kami jadwalkan diskusi singkat atau survei lokasi minggu ini?',
};

export interface ProjectMediaPayload {
  before_image_url: string;
  progress_gallery: ProjectProgressPhoto[];
}

const DEFAULT_PROJECT_MEDIA: Record<number, ProjectMediaPayload> = {
  1: {
    before_image_url: '/api/media/project-civil-infrastructure.jpg',
    progress_gallery: [
      {
        stage: 'Struktur & Fondasi',
        caption: 'Pemasangan bore pile & pengecoran kolom utama lantai 1–4',
        image_url: '/api/media/hero-contractor-tower.jpg',
      },
      {
        stage: 'Fasad & Interior',
        caption: 'Pemasangan curtain wall kaca low-iron dan lobi utama',
        image_url: '/api/media/service-interior-fitout.jpg',
      },
      {
        stage: 'Serah Terima',
        caption: 'Plaza Setiabudi Hub selesai 2 minggu lebih cepat dari jadwal',
        image_url: '/api/media/project-commercial-plaza.jpg',
      },
    ],
  },
  2: {
    before_image_url: '/api/media/project-civil-infrastructure.jpg',
    progress_gallery: [
      {
        stage: 'Pekerjaan Tanah & Slab',
        caption: 'Pemadatan subgrade dan pengecoran lantai floor hardener K-350',
        image_url: '/api/media/project-civil-infrastructure.jpg',
      },
      {
        stage: 'Erection Rangka Baja',
        caption: 'Pemasangan bentang lebar baja WF 450 & 12 dock leveler',
        image_url: '/api/media/project-industrial-warehouse.jpg',
      },
    ],
  },
  4: {
    before_image_url: '/api/media/project-industrial-warehouse.jpg',
    progress_gallery: [
      {
        stage: 'Abutment & Tiang Pancang',
        caption: 'Pancang spun pile diameter 60 cm dan pengecoran kepala jembatan',
        image_url: '/api/media/hero-contractor-tower.jpg',
      },
      {
        stage: 'Erection Girder Prategang',
        caption: 'Pengangkatan PCI girder bentang 140 meter & diafragma struktur',
        image_url: '/api/media/project-civil-infrastructure.jpg',
      },
    ],
  },
};

export interface AdminUserWithHash extends AdminUserItem {
  password_hash: string;
}

interface ExtMemoryStore {
  projectMedia: Map<number, ProjectMediaPayload>;
  surveyBookings: SurveyBookingItem[];
  nextSurveyId: number;
  estimatorConfig: EstimatorConfig;
  trustData: TrustSectionData;
  workflowFaq: WorkflowFaqData;
  offerTemplates: OfferTemplateConfig;
  adminUsers: AdminUserWithHash[];
  nextAdminUserId: number;
  auditLogs: AdminAuditLogItem[];
  nextAuditLogId: number;
}

const extMemory: ExtMemoryStore = {
  projectMedia: new Map(Object.entries(DEFAULT_PROJECT_MEDIA).map(([k, v]) => [Number(k), v])),
  surveyBookings: [],
  nextSurveyId: 1,
  estimatorConfig: structuredClone(DEFAULT_ESTIMATOR_CONFIG),
  trustData: structuredClone(DEFAULT_TRUST_DATA),
  workflowFaq: structuredClone(DEFAULT_WORKFLOW_FAQ),
  offerTemplates: structuredClone(DEFAULT_OFFER_TEMPLATES),
  adminUsers: [],
  nextAdminUserId: 1,
  auditLogs: [],
  nextAuditLogId: 1,
};

const tableStates = new Map<string, 'unknown' | 'ready' | 'unavailable'>();
const tablePromises = new Map<string, Promise<boolean>>();

async function ensureTable(
  tableName: string,
  createSql: string,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<boolean> {
  if (!isMysqlFn()) return false;
  const cached = tableStates.get(tableName);
  if (cached === 'ready') return true;
  if (cached === 'unavailable') return false;
  const pending = tablePromises.get(tableName);
  if (pending) return pending;

  const promise = (async () => {
    try {
      const db = getPoolFn();
      try {
        await db.execute(`SELECT 1 FROM ${tableName} LIMIT 1`);
        tableStates.set(tableName, 'ready');
        return true;
      } catch {
        await db.execute(createSql);
        tableStates.set(tableName, 'ready');
        return true;
      }
    } catch (err) {
      console.warn(`[mysql] table ${tableName} unavailable (using memory fallback):`, (err as Error).message);
      tableStates.set(tableName, 'unavailable');
      return false;
    } finally {
      tablePromises.delete(tableName);
    }
  })();

  tablePromises.set(tableName, promise);
  return promise;
}

// ----------------------------------------------------------------------------
// 1. Project Before-After & Progress Gallery Media
// ----------------------------------------------------------------------------

const PROJECT_MEDIA_SQL = `
  CREATE TABLE IF NOT EXISTS project_media (
    project_id INT UNSIGNED NOT NULL PRIMARY KEY,
    before_image_url VARCHAR(500) NOT NULL DEFAULT '',
    progress_gallery MEDIUMTEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

function parseProgressGallery(raw: unknown): ProjectProgressPhoto[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object' && typeof item.image_url === 'string')
      .map((item) => ({
        stage: String(item.stage || '').slice(0, 80),
        caption: String(item.caption || '').slice(0, 220),
        image_url: String(item.image_url || '').slice(0, 500),
      }))
      .slice(0, 8);
  } catch {
    return [];
  }
}

export async function loadProjectMediaMap(
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<Map<number, ProjectMediaPayload>> {
  if (!isMysqlFn()) {
    return new Map(extMemory.projectMedia);
  }
  try {
    const [rows] = await getPoolFn().query<RowDataPacket[]>('SELECT * FROM project_media');
    tableStates.set('project_media', 'ready');
    const result = new Map<number, ProjectMediaPayload>();
    for (const r of rows) {
      result.set(Number(r.project_id), {
        before_image_url: String(r.before_image_url || ''),
        progress_gallery: parseProgressGallery(r.progress_gallery),
      });
    }
    return result;
  } catch (err) {
    const errno = (err as { errno?: number; code?: string })?.errno;
    const code = (err as { errno?: number; code?: string })?.code;
    if (errno === 1146 || code === 'ER_NO_SUCH_TABLE') {
      await ensureTable('project_media', PROJECT_MEDIA_SQL, getPoolFn, isMysqlFn);
    }
    return new Map(extMemory.projectMedia);
  }
}

export async function saveProjectMedia(
  projectId: number,
  media: ProjectMediaPayload,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<void> {
  const clean: ProjectMediaPayload = {
    before_image_url: (media.before_image_url || '').trim().slice(0, 500),
    progress_gallery: (media.progress_gallery || [])
      .filter((g) => g.image_url && g.image_url.trim())
      .slice(0, 8)
      .map((g) => ({
        stage: g.stage.trim().slice(0, 80),
        caption: g.caption.trim().slice(0, 220),
        image_url: g.image_url.trim().slice(0, 500),
      })),
  };

  const ready = await ensureTable('project_media', PROJECT_MEDIA_SQL, getPoolFn, isMysqlFn);
  if (!ready) {
    extMemory.projectMedia.set(projectId, clean);
    return;
  }
  await getPoolFn().execute<ResultSetHeader>(
    `INSERT INTO project_media (project_id, before_image_url, progress_gallery)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE
       before_image_url = VALUES(before_image_url),
       progress_gallery = VALUES(progress_gallery)`,
    [projectId, clean.before_image_url, JSON.stringify(clean.progress_gallery)]
  );
}

// ----------------------------------------------------------------------------
// 2. Dynamic Config Store (Estimator Rates, Trust/Clients, Workflow/FAQ, Templates)
// ----------------------------------------------------------------------------

const DYNAMIC_CONFIG_SQL = `
  CREATE TABLE IF NOT EXISTS site_dynamic_config (
    config_key VARCHAR(64) NOT NULL PRIMARY KEY,
    config_json MEDIUMTEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

async function readDynamicConfig<T>(
  key: string,
  fallback: T,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<T> {
  const ready = await ensureTable('site_dynamic_config', DYNAMIC_CONFIG_SQL, getPoolFn, isMysqlFn);
  if (!ready) return structuredClone(fallback);
  try {
    const [rows] = await getPoolFn().execute<RowDataPacket[]>(
      'SELECT config_json FROM site_dynamic_config WHERE config_key = ? LIMIT 1',
      [key]
    );
    if (rows.length === 0) {
      await getPoolFn()
        .execute<ResultSetHeader>(
          'INSERT IGNORE INTO site_dynamic_config (config_key, config_json) VALUES (?, ?)',
          [key, JSON.stringify(fallback)]
        )
        .catch(() => {});
      return structuredClone(fallback);
    }
    const parsed = JSON.parse(String(rows[0].config_json));
    return parsed as T;
  } catch {
    return structuredClone(fallback);
  }
}

async function writeDynamicConfig<T>(
  key: string,
  value: T,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<T> {
  const ready = await ensureTable('site_dynamic_config', DYNAMIC_CONFIG_SQL, getPoolFn, isMysqlFn);
  if (!ready) return structuredClone(value);
  await getPoolFn().execute<ResultSetHeader>(
    `INSERT INTO site_dynamic_config (config_key, config_json)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)`,
    [key, JSON.stringify(value)]
  );
  return structuredClone(value);
}

export async function getEstimatorConfig(
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<EstimatorConfig> {
  const val = await readDynamicConfig('estimator_config', extMemory.estimatorConfig, getPoolFn, isMysqlFn);
  extMemory.estimatorConfig = val;
  return val;
}

export async function saveEstimatorConfig(
  config: EstimatorConfig,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<EstimatorConfig> {
  extMemory.estimatorConfig = structuredClone(config);
  return writeDynamicConfig('estimator_config', config, getPoolFn, isMysqlFn);
}

export async function getTrustData(
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<TrustSectionData> {
  const val = await readDynamicConfig('trust_data', extMemory.trustData, getPoolFn, isMysqlFn);
  extMemory.trustData = val;
  return val;
}

export async function saveTrustData(
  data: TrustSectionData,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<TrustSectionData> {
  extMemory.trustData = structuredClone(data);
  return writeDynamicConfig('trust_data', data, getPoolFn, isMysqlFn);
}

export async function getPublicDynamicConfigs(
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<{
  estimatorConfig: EstimatorConfig;
  trustData: TrustSectionData;
  workflowFaq: WorkflowFaqData;
}> {
  if (!isMysqlFn()) {
    return {
      estimatorConfig: structuredClone(extMemory.estimatorConfig),
      trustData: structuredClone(extMemory.trustData),
      workflowFaq: structuredClone(extMemory.workflowFaq),
    };
  }
  try {
    const [rows] = await getPoolFn().query<RowDataPacket[]>(
      "SELECT config_key, config_json FROM site_dynamic_config WHERE config_key IN ('estimator_config', 'trust_data', 'workflow_faq')"
    );
    tableStates.set('site_dynamic_config', 'ready');
    const map = new Map<string, unknown>();
    for (const r of rows) {
      try {
        map.set(String(r.config_key), JSON.parse(String(r.config_json)));
      } catch {
        // ignore invalid JSON row
      }
    }
    const estimatorConfig = (map.get('estimator_config') as EstimatorConfig | undefined) ?? structuredClone(extMemory.estimatorConfig);
    const trustData = (map.get('trust_data') as TrustSectionData | undefined) ?? structuredClone(extMemory.trustData);
    const workflowFaq = (map.get('workflow_faq') as WorkflowFaqData | undefined) ?? structuredClone(extMemory.workflowFaq);
    extMemory.estimatorConfig = estimatorConfig;
    extMemory.trustData = trustData;
    extMemory.workflowFaq = workflowFaq;
    return { estimatorConfig, trustData, workflowFaq };
  } catch (err) {
    const errno = (err as { errno?: number; code?: string })?.errno;
    const code = (err as { errno?: number; code?: string })?.code;
    if (errno === 1146 || code === 'ER_NO_SUCH_TABLE') {
      await ensureTable('site_dynamic_config', DYNAMIC_CONFIG_SQL, getPoolFn, isMysqlFn);
    }
    return {
      estimatorConfig: structuredClone(extMemory.estimatorConfig),
      trustData: structuredClone(extMemory.trustData),
      workflowFaq: structuredClone(extMemory.workflowFaq),
    };
  }
}

export async function getWorkflowFaq(
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<WorkflowFaqData> {
  const val = await readDynamicConfig('workflow_faq', extMemory.workflowFaq, getPoolFn, isMysqlFn);
  extMemory.workflowFaq = val;
  return val;
}

export async function saveWorkflowFaq(
  data: WorkflowFaqData,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<WorkflowFaqData> {
  extMemory.workflowFaq = structuredClone(data);
  return writeDynamicConfig('workflow_faq', data, getPoolFn, isMysqlFn);
}

export async function getOfferTemplates(
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<OfferTemplateConfig> {
  const val = await readDynamicConfig('offer_templates', extMemory.offerTemplates, getPoolFn, isMysqlFn);
  extMemory.offerTemplates = val;
  return val;
}

export async function saveOfferTemplates(
  data: OfferTemplateConfig,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<OfferTemplateConfig> {
  extMemory.offerTemplates = structuredClone(data);
  return writeDynamicConfig('offer_templates', data, getPoolFn, isMysqlFn);
}

// ----------------------------------------------------------------------------
// 3. Survey Bookings
// ----------------------------------------------------------------------------

const SURVEY_BOOKINGS_SQL = `
  CREATE TABLE IF NOT EXISTS survey_bookings (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(140) NOT NULL,
    company_name VARCHAR(160) NOT NULL DEFAULT '',
    email VARCHAR(180) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    service_type VARCHAR(140) NOT NULL,
    project_location VARCHAR(220) NOT NULL,
    survey_date DATE NOT NULL,
    time_slot VARCHAR(60) NOT NULL,
    notes TEXT NULL,
    status ENUM('Menunggu Konfirmasi', 'Terjadwal', 'Selesai', 'Dibatalkan') NOT NULL DEFAULT 'Menunggu Konfirmasi',
    internal_notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_survey_date_status (survey_date, status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

function mapSurveyRow(row: RowDataPacket): SurveyBookingItem {
  const surveyDate =
    row.survey_date instanceof Date
      ? row.survey_date.toISOString().slice(0, 10)
      : String(row.survey_date || '').slice(0, 10);
  const createdAt =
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
    survey_date: surveyDate,
    time_slot: String(row.time_slot),
    notes: String(row.notes || ''),
    status: (row.status as SurveyBookingStatus) || 'Menunggu Konfirmasi',
    internal_notes: String(row.internal_notes || ''),
    created_at: createdAt,
  };
}

export async function listSurveyBookings(
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<SurveyBookingItem[]> {
  const ready = await ensureTable('survey_bookings', SURVEY_BOOKINGS_SQL, getPoolFn, isMysqlFn);
  if (!ready) {
    return extMemory.surveyBookings.slice().sort((a, b) => b.id - a.id);
  }
  const [rows] = await getPoolFn().execute<RowDataPacket[]>(
    'SELECT * FROM survey_bookings ORDER BY survey_date ASC, id DESC'
  );
  return rows.map(mapSurveyRow);
}

export async function createSurveyBooking(
  input: Omit<SurveyBookingItem, 'id' | 'status' | 'internal_notes' | 'created_at'>,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<SurveyBookingItem> {
  const ready = await ensureTable('survey_bookings', SURVEY_BOOKINGS_SQL, getPoolFn, isMysqlFn);
  if (!ready) {
    const item: SurveyBookingItem = {
      ...input,
      id: extMemory.nextSurveyId++,
      status: 'Menunggu Konfirmasi',
      internal_notes: '',
      created_at: new Date().toISOString(),
    };
    extMemory.surveyBookings.unshift(item);
    return item;
  }
  const [res] = await getPoolFn().execute<ResultSetHeader>(
    `INSERT INTO survey_bookings (
      full_name, company_name, email, phone, service_type,
      project_location, survey_date, time_slot, notes, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu Konfirmasi')`,
    [
      input.full_name,
      input.company_name,
      input.email,
      input.phone,
      input.service_type,
      input.project_location,
      input.survey_date,
      input.time_slot,
      input.notes,
    ]
  );
  const [rows] = await getPoolFn().execute<RowDataPacket[]>(
    'SELECT * FROM survey_bookings WHERE id = ? LIMIT 1',
    [res.insertId]
  );
  return rows.length > 0
    ? mapSurveyRow(rows[0])
    : {
        ...input,
        id: res.insertId,
        status: 'Menunggu Konfirmasi',
        internal_notes: '',
        created_at: new Date().toISOString(),
      };
}

export async function updateSurveyBooking(
  id: number,
  status: SurveyBookingStatus,
  internalNotes: string,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<SurveyBookingItem | null> {
  const ready = await ensureTable('survey_bookings', SURVEY_BOOKINGS_SQL, getPoolFn, isMysqlFn);
  if (!ready) {
    const idx = extMemory.surveyBookings.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    extMemory.surveyBookings[idx] = {
      ...extMemory.surveyBookings[idx],
      status,
      internal_notes: internalNotes,
    };
    return extMemory.surveyBookings[idx];
  }
  const [res] = await getPoolFn().execute<ResultSetHeader>(
    'UPDATE survey_bookings SET status = ?, internal_notes = ? WHERE id = ?',
    [status, internalNotes, id]
  );
  if (res.affectedRows === 0) return null;
  const [rows] = await getPoolFn().execute<RowDataPacket[]>(
    'SELECT * FROM survey_bookings WHERE id = ? LIMIT 1',
    [id]
  );
  return rows.length > 0 ? mapSurveyRow(rows[0]) : null;
}

export async function deleteSurveyBooking(
  id: number,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<boolean> {
  const ready = await ensureTable('survey_bookings', SURVEY_BOOKINGS_SQL, getPoolFn, isMysqlFn);
  if (!ready) {
    const before = extMemory.surveyBookings.length;
    extMemory.surveyBookings = extMemory.surveyBookings.filter((s) => s.id !== id);
    return extMemory.surveyBookings.length < before;
  }
  const [res] = await getPoolFn().execute<ResultSetHeader>('DELETE FROM survey_bookings WHERE id = ?', [id]);
  return res.affectedRows > 0;
}

// ----------------------------------------------------------------------------
// 4. Multi-Account Staff & RBAC + Audit Logs
// ----------------------------------------------------------------------------

const ADMIN_USERS_SQL = `
  CREATE TABLE IF NOT EXISTS admin_users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(60) NOT NULL UNIQUE,
    display_name VARCHAR(120) NOT NULL,
    role ENUM('super_admin', 'marketing', 'editor') NOT NULL DEFAULT 'editor',
    password_hash VARCHAR(255) NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMP NULL DEFAULT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

const AUDIT_LOGS_SQL = `
  CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    actor_name VARCHAR(120) NOT NULL,
    actor_role VARCHAR(40) NOT NULL,
    action_label VARCHAR(120) NOT NULL,
    target_info VARCHAR(280) NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

function mapAdminUserRow(row: RowDataPacket): AdminUserWithHash {
  return {
    id: Number(row.id),
    username: String(row.username),
    display_name: String(row.display_name),
    role: (row.role as AdminRole) || 'editor',
    password_hash: String(row.password_hash || ''),
    is_active: Boolean(row.is_active),
    created_at:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at || ''),
    last_login_at: row.last_login_at
      ? row.last_login_at instanceof Date
        ? row.last_login_at.toISOString()
        : String(row.last_login_at)
      : null,
  };
}

export async function listAdminUsers(
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<AdminUserItem[]> {
  const ready = await ensureTable('admin_users', ADMIN_USERS_SQL, getPoolFn, isMysqlFn);
  if (!ready) {
    return extMemory.adminUsers.map(({ password_hash: _ph, ...safe }) => safe);
  }
  const [rows] = await getPoolFn().execute<RowDataPacket[]>(
    'SELECT id, username, display_name, role, is_active, created_at, last_login_at FROM admin_users ORDER BY id ASC'
  );
  return rows.map((r) => {
    const mapped = mapAdminUserRow(r);
    const { password_hash: _ph, ...safe } = mapped;
    return safe;
  });
}

export async function findAdminUserByUsername(
  username: string,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<AdminUserWithHash | null> {
  const normalized = username.trim().toLowerCase();
  const ready = await ensureTable('admin_users', ADMIN_USERS_SQL, getPoolFn, isMysqlFn);
  if (!ready) {
    return extMemory.adminUsers.find((u) => u.username.toLowerCase() === normalized) || null;
  }
  const [rows] = await getPoolFn().execute<RowDataPacket[]>(
    'SELECT * FROM admin_users WHERE LOWER(username) = ? LIMIT 1',
    [normalized]
  );
  return rows.length > 0 ? mapAdminUserRow(rows[0]) : null;
}

export async function createAdminUser(
  input: { username: string; display_name: string; role: AdminRole; password_hash: string; is_active: boolean },
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<AdminUserItem> {
  const username = input.username.trim().toLowerCase();
  const ready = await ensureTable('admin_users', ADMIN_USERS_SQL, getPoolFn, isMysqlFn);
  if (!ready) {
    if (extMemory.adminUsers.some((u) => u.username.toLowerCase() === username)) {
      throw new Error('Username staf sudah terdaftar.');
    }
    const created: AdminUserWithHash = {
      id: extMemory.nextAdminUserId++,
      username,
      display_name: input.display_name,
      role: input.role,
      password_hash: input.password_hash,
      is_active: input.is_active,
      created_at: new Date().toISOString(),
      last_login_at: null,
    };
    extMemory.adminUsers.push(created);
    const { password_hash: _ph, ...safe } = created;
    return safe;
  }
  const [res] = await getPoolFn().execute<ResultSetHeader>(
    `INSERT INTO admin_users (username, display_name, role, password_hash, is_active)
     VALUES (?, ?, ?, ?, ?)`,
    [username, input.display_name, input.role, input.password_hash, input.is_active ? 1 : 0]
  );
  const [rows] = await getPoolFn().execute<RowDataPacket[]>(
    'SELECT id, username, display_name, role, is_active, created_at, last_login_at FROM admin_users WHERE id = ? LIMIT 1',
    [res.insertId]
  );
  const mapped = mapAdminUserRow(rows[0]);
  const { password_hash: _ph, ...safe } = mapped;
  return safe;
}

export async function updateAdminUser(
  id: number,
  input: { display_name: string; role: AdminRole; is_active: boolean; password_hash?: string },
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<AdminUserItem | null> {
  const ready = await ensureTable('admin_users', ADMIN_USERS_SQL, getPoolFn, isMysqlFn);
  if (!ready) {
    const idx = extMemory.adminUsers.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    extMemory.adminUsers[idx] = {
      ...extMemory.adminUsers[idx],
      display_name: input.display_name,
      role: input.role,
      is_active: input.is_active,
      ...(input.password_hash ? { password_hash: input.password_hash } : {}),
    };
    const { password_hash: _ph, ...safe } = extMemory.adminUsers[idx];
    return safe;
  }
  if (input.password_hash) {
    await getPoolFn().execute<ResultSetHeader>(
      'UPDATE admin_users SET display_name = ?, role = ?, is_active = ?, password_hash = ? WHERE id = ?',
      [input.display_name, input.role, input.is_active ? 1 : 0, input.password_hash, id]
    );
  } else {
    await getPoolFn().execute<ResultSetHeader>(
      'UPDATE admin_users SET display_name = ?, role = ?, is_active = ? WHERE id = ?',
      [input.display_name, input.role, input.is_active ? 1 : 0, id]
    );
  }
  const [rows] = await getPoolFn().execute<RowDataPacket[]>(
    'SELECT id, username, display_name, role, is_active, created_at, last_login_at FROM admin_users WHERE id = ? LIMIT 1',
    [id]
  );
  if (rows.length === 0) return null;
  const { password_hash: _ph, ...safe } = mapAdminUserRow(rows[0]);
  return safe;
}

export async function deleteAdminUser(
  id: number,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<boolean> {
  const ready = await ensureTable('admin_users', ADMIN_USERS_SQL, getPoolFn, isMysqlFn);
  if (!ready) {
    const before = extMemory.adminUsers.length;
    extMemory.adminUsers = extMemory.adminUsers.filter((u) => u.id !== id);
    return extMemory.adminUsers.length < before;
  }
  const [res] = await getPoolFn().execute<ResultSetHeader>('DELETE FROM admin_users WHERE id = ?', [id]);
  return res.affectedRows > 0;
}

export async function touchAdminUserLogin(
  id: number,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<void> {
  const ready = await ensureTable('admin_users', ADMIN_USERS_SQL, getPoolFn, isMysqlFn);
  if (!ready) {
    const idx = extMemory.adminUsers.findIndex((u) => u.id === id);
    if (idx !== -1) extMemory.adminUsers[idx].last_login_at = new Date().toISOString();
    return;
  }
  await getPoolFn().execute('UPDATE admin_users SET last_login_at = NOW() WHERE id = ?', [id]);
}

export async function addAdminAuditLog(
  actorName: string,
  actorRole: string,
  actionLabel: string,
  targetInfo: string,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<void> {
  try {
    const ready = await ensureTable('admin_audit_logs', AUDIT_LOGS_SQL, getPoolFn, isMysqlFn);
    if (!ready) {
      extMemory.auditLogs.unshift({
        id: extMemory.nextAuditLogId++,
        actor_name: actorName.slice(0, 120),
        actor_role: actorRole.slice(0, 40),
        action_label: actionLabel.slice(0, 120),
        target_info: targetInfo.slice(0, 280),
        created_at: new Date().toISOString(),
      });
      if (extMemory.auditLogs.length > 150) extMemory.auditLogs.length = 150;
      return;
    }
    await getPoolFn().execute(
      `INSERT INTO admin_audit_logs (actor_name, actor_role, action_label, target_info)
       VALUES (?, ?, ?, ?)`,
      [actorName.slice(0, 120), actorRole.slice(0, 40), actionLabel.slice(0, 120), targetInfo.slice(0, 280)]
    );
  } catch {
    // Audit logging should never block primary requests
  }
}

export async function listAdminAuditLogs(
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<AdminAuditLogItem[]> {
  const ready = await ensureTable('admin_audit_logs', AUDIT_LOGS_SQL, getPoolFn, isMysqlFn);
  if (!ready) {
    return extMemory.auditLogs.slice(0, 80);
  }
  const [rows] = await getPoolFn().execute<RowDataPacket[]>(
    'SELECT * FROM admin_audit_logs ORDER BY created_at DESC, id DESC LIMIT 80'
  );
  return rows.map((r) => ({
    id: Number(r.id),
    actor_name: String(r.actor_name),
    actor_role: String(r.actor_role),
    action_label: String(r.action_label),
    target_info: String(r.target_info || ''),
    created_at:
      r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at || ''),
  }));
}

// ----------------------------------------------------------------------------
// 5. Analytics Computation
// ----------------------------------------------------------------------------

export function buildAnalyticsOverview(
  inquiries: InquiryItem[],
  visitorSessions: VisitorSessionItem[],
  surveys: SurveyBookingItem[]
): AnalyticsOverview {
  const now = new Date();
  const days: Array<{ date: string; label: string; visits: number; leads: number }> = [];
  const dayMap = new Map<string, { visits: number; leads: number }>();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(d);
    const bucket = { visits: 0, leads: 0 };
    dayMap.set(key, bucket);
    days.push({ date: key, label, visits: 0, leads: 0 });
  }

  const deviceCounts = new Map<string, number>([
    ['Desktop', 0],
    ['Mobile', 0],
    ['Tablet', 0],
  ]);

  let sessionsWithLead = 0;
  const serviceCounts = new Map<string, number>();

  for (const s of visitorSessions) {
    const key = (s.started_at || '').slice(0, 10);
    const hasContact = Boolean(s.visitor_email || s.visitor_phone);
    if (hasContact) sessionsWithLead += 1;

    const b = dayMap.get(key);
    if (b) {
      b.visits += 1;
      if (hasContact) b.leads += 1;
    }

    deviceCounts.set(s.device_type, (deviceCounts.get(s.device_type) || 0) + 1);

    if (s.interest_summary) {
      const firstPart = s.interest_summary.split('·')[0]?.trim();
      if (firstPart) {
        serviceCounts.set(firstPart, (serviceCounts.get(firstPart) || 0) + 1);
      }
    }
  }

  for (const inq of inquiries) {
    const key = (inq.created_at || '').slice(0, 10);
    const b = dayMap.get(key);
    if (b) b.leads += 1;
    if (inq.service_type) {
      serviceCounts.set(inq.service_type, (serviceCounts.get(inq.service_type) || 0) + 1);
    }
  }

  for (const sv of surveys) {
    const key = (sv.created_at || '').slice(0, 10);
    const b = dayMap.get(key);
    if (b) b.leads += 1;
    if (sv.service_type) {
      serviceCounts.set(sv.service_type, (serviceCounts.get(sv.service_type) || 0) + 1);
    }
  }

  for (const d of days) {
    const b = dayMap.get(d.date)!;
    d.visits = b.visits;
    d.leads = b.leads;
  }

  const topServices = Array.from(serviceCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  const deviceBreakdown = Array.from(deviceCounts.entries()).map(([device, count]) => ({
    device,
    count,
  }));

  const conversionRatePct =
    visitorSessions.length > 0
      ? Math.round((sessionsWithLead / visitorSessions.length) * 1000) / 10
      : 0;

  return {
    dailyTrend: days,
    topServices,
    deviceBreakdown,
    conversionRatePct,
  };
}

// ----------------------------------------------------------------------------
// 6. Media Files Storage (MySQL MEDIUMBLOB with preview-only memory fallback)
// ----------------------------------------------------------------------------

export interface MediaFileItem {
  url: string;
  name: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  source: 'mysql' | 'preview' | 'disk';
}

interface MediaMemoryEntry extends MediaFileItem {
  dataBlob: Buffer;
}

const mediaMemory = new Map<string, MediaMemoryEntry>();
let mediaTableReady = false;

const MEDIA_FILES_SQL = `
  CREATE TABLE IF NOT EXISTS media_files (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    file_name VARCHAR(120) NOT NULL UNIQUE,
    original_name VARCHAR(180) NOT NULL DEFAULT '',
    mime_type VARCHAR(40) NOT NULL,
    size_bytes INT UNSIGNED NOT NULL DEFAULT 0,
    data_blob MEDIUMBLOB NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_media_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

async function ensureMediaTable(
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<boolean> {
  if (!isMysqlFn()) return false;
  if (mediaTableReady) return true;
  const db = getPoolFn();
  try {
    await db.execute('SELECT 1 FROM media_files LIMIT 1');
    mediaTableReady = true;
    return true;
  } catch {
    await db.execute(MEDIA_FILES_SQL);
    mediaTableReady = true;
    return true;
  }
}

export async function saveMediaFile(
  input: {
    fileName: string;
    originalName: string;
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    dataBlob: Buffer;
  },
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<MediaFileItem> {
  const safeOriginal = input.originalName
    .replace(/[\r\n\t\0\\/]+/g, ' ')
    .trim()
    .slice(0, 180);
  const sizeBytes = input.dataBlob.length;
  const nowIso = new Date().toISOString();

  if (!isMysqlFn()) {
    const entry: MediaMemoryEntry = {
      url: `/api/media/${input.fileName}`,
      name: input.fileName,
      originalName: safeOriginal || input.fileName,
      mimeType: input.mimeType,
      sizeBytes,
      createdAt: nowIso,
      source: 'preview',
      dataBlob: input.dataBlob,
    };
    mediaMemory.set(input.fileName, entry);
    const { dataBlob: _blob, ...meta } = entry;
    return meta;
  }

  await ensureMediaTable(getPoolFn, isMysqlFn);
  await getPoolFn().execute<ResultSetHeader>(
    `INSERT INTO media_files (file_name, original_name, mime_type, size_bytes, data_blob)
     VALUES (?, ?, ?, ?, ?)`,
    [input.fileName, safeOriginal || input.fileName, input.mimeType, sizeBytes, input.dataBlob]
  );

  return {
    url: `/api/media/${input.fileName}`,
    name: input.fileName,
    originalName: safeOriginal || input.fileName,
    mimeType: input.mimeType,
    sizeBytes,
    createdAt: nowIso,
    source: 'mysql',
  };
}

export async function listMediaFiles(
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<MediaFileItem[]> {
  if (!isMysqlFn()) {
    return Array.from(mediaMemory.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ dataBlob: _blob, ...meta }) => meta);
  }

  const runListQuery = async () =>
    getPoolFn().query<RowDataPacket[]>(
      `SELECT file_name, original_name, mime_type, size_bytes, created_at
       FROM media_files
       ORDER BY created_at DESC, id DESC
       LIMIT 200`
    );

  let rows: RowDataPacket[];
  try {
    [rows] = await runListQuery();
    mediaTableReady = true;
  } catch (err) {
    const code = (err as { code?: string; errno?: number })?.code;
    const errno = (err as { code?: string; errno?: number })?.errno;
    if (errno === 1146 || code === 'ER_NO_SUCH_TABLE') {
      await ensureMediaTable(getPoolFn, isMysqlFn);
      [rows] = await runListQuery();
    } else if (
      code === 'ECONNRESET' ||
      code === 'PROTOCOL_CONNECTION_LOST' ||
      code === 'ETIMEDOUT'
    ) {
      [rows] = await runListQuery();
    } else {
      throw err;
    }
  }

  return rows.map((r) => {
    const fileName = String(r.file_name);
    const createdAt =
      r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at || '');
    return {
      url: `/api/media/${fileName}`,
      name: fileName,
      originalName: String(r.original_name || fileName),
      mimeType: String(r.mime_type || 'image/jpeg'),
      sizeBytes: Number(r.size_bytes || 0),
      createdAt,
      source: 'mysql' as const,
    };
  });
}

const PREVIEW_BUILTIN_MEDIA: Record<string, { file: string; mimeType: 'image/jpeg' }> = {
  'hero-contractor-tower.jpg': { file: 'hero_contractor_tower_1797826906122.jpg', mimeType: 'image/jpeg' },
  'project-commercial-plaza.jpg': { file: 'project_commercial_plaza_1797826907314.jpg', mimeType: 'image/jpeg' },
  'project-industrial-warehouse.jpg': { file: 'project_industrial_warehouse_1797826908107.jpg', mimeType: 'image/jpeg' },
  'service-interior-fitout.jpg': { file: 'service_interior_fitout_1797826910388.jpg', mimeType: 'image/jpeg' },
  'project-civil-infrastructure.jpg': { file: 'project_civil_infrastructure_1797826907637.jpg', mimeType: 'image/jpeg' },
  'project-luxury-residence.jpg': { file: 'project_luxury_residence_1797826908023.jpg', mimeType: 'image/jpeg' },
  'logo-matrix-karya-konstruksi.jpg': { file: 'matrix_logo_red_text_1798515854312.jpg', mimeType: 'image/jpeg' },
};

function readPreviewBuiltinMedia(fileName: string): { mimeType: string; dataBlob: Buffer } | null {
  const mapped = PREVIEW_BUILTIN_MEDIA[fileName];
  if (!mapped) return null;
  const assetsDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
  const resolved = path.resolve(assetsDir, mapped.file);
  if (!resolved.startsWith(assetsDir + path.sep) || !fs.existsSync(resolved)) {
    return null;
  }
  return { mimeType: mapped.mimeType, dataBlob: fs.readFileSync(resolved) };
}

export async function getMediaFileBlob(
  fileName: string,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<{ mimeType: string; dataBlob: Buffer } | null> {
  if (!isMysqlFn()) {
    const entry = mediaMemory.get(fileName);
    if (entry) return { mimeType: entry.mimeType, dataBlob: entry.dataBlob };
    return readPreviewBuiltinMedia(fileName);
  }

  const runSelect = async () =>
    getPoolFn().query<RowDataPacket[]>(
      'SELECT mime_type, data_blob FROM media_files WHERE file_name = ? LIMIT 1',
      [fileName]
    );

  let rows: RowDataPacket[];
  try {
    [rows] = await runSelect();
    mediaTableReady = true;
  } catch (err) {
    const code = (err as { code?: string; errno?: number })?.code;
    const errno = (err as { code?: string; errno?: number })?.errno;
    if (errno === 1146 || code === 'ER_NO_SUCH_TABLE') {
      await ensureMediaTable(getPoolFn, isMysqlFn);
      [rows] = await runSelect();
    } else if (
      code === 'ECONNRESET' ||
      code === 'PROTOCOL_CONNECTION_LOST' ||
      code === 'ETIMEDOUT'
    ) {
      [rows] = await runSelect();
    } else {
      throw err;
    }
  }

  if (rows.length === 0) return null;
  const rawBlob = rows[0].data_blob;
  const buf = Buffer.isBuffer(rawBlob) ? rawBlob : Buffer.from(rawBlob);
  return {
    mimeType: String(rows[0].mime_type || 'image/jpeg'),
    dataBlob: buf,
  };
}

export async function deleteMediaFile(
  fileName: string,
  getPoolFn: () => Pool,
  isMysqlFn: () => boolean
): Promise<boolean> {
  if (!isMysqlFn()) {
    return mediaMemory.delete(fileName);
  }

  await ensureMediaTable(getPoolFn, isMysqlFn);
  const [result] = await getPoolFn().execute<ResultSetHeader>(
    'DELETE FROM media_files WHERE file_name = ?',
    [fileName]
  );
  return result.affectedRows > 0;
}

