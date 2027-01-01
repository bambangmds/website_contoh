-- ============================================================================
-- PT Matrix Karya Konstruksi - Script SQL Lengkap (Skema + Contoh Data)
-- Target Database : website_jpu
-- Kompatibilitas  : MySQL 5.7+ / MySQL 8.0+ / MariaDB 10.4+
-- Cara impor CLI  : mysql -u root -p < database/website_jpu_full.sql
-- Cara phpMyAdmin : Pilih tab SQL -> tempel seluruh isi file -> klik Kirim/Go
-- ============================================================================

CREATE DATABASE IF NOT EXISTS website_jpu
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE website_jpu;

SET NAMES utf8mb4;
SET time_zone = '+07:00';

-- ----------------------------------------------------------------------------
-- 1. Tabel: company_settings (Profil Perusahaan & Konten Beranda Dinamis)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS company_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY DEFAULT 1,
  brand_name VARCHAR(120) NOT NULL,
  legal_name VARCHAR(180) NOT NULL,
  hero_badge VARCHAR(120) NOT NULL DEFAULT '',
  hero_headline VARCHAR(220) NOT NULL,
  hero_subheadline TEXT NOT NULL,
  hero_image_url VARCHAR(500) NOT NULL DEFAULT '',
  kpi_projects VARCHAR(40) NOT NULL DEFAULT '128+',
  kpi_projects_label VARCHAR(80) NOT NULL DEFAULT 'Proyek Selesai',
  kpi_years VARCHAR(40) NOT NULL DEFAULT '18 Tahun',
  kpi_years_label VARCHAR(80) NOT NULL DEFAULT 'Pengalaman Lapangan',
  kpi_ontime VARCHAR(40) NOT NULL DEFAULT '98%',
  kpi_ontime_label VARCHAR(80) NOT NULL DEFAULT 'Tepat Waktu',
  kpi_cert VARCHAR(40) NOT NULL DEFAULT 'ISO 9001',
  kpi_cert_label VARCHAR(80) NOT NULL DEFAULT 'Sistem Manajemen Mutu',
  about_summary TEXT NOT NULL,
  phone VARCHAR(60) NOT NULL DEFAULT '',
  whatsapp VARCHAR(40) NOT NULL DEFAULT '',
  email VARCHAR(160) NOT NULL DEFAULT '',
  address VARCHAR(300) NOT NULL DEFAULT '',
  office_hours VARCHAR(120) NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Tabel: services (Daftar Layanan Konstruksi)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS services (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(16) NOT NULL,
  title VARCHAR(140) NOT NULL,
  short_desc VARCHAR(280) NOT NULL,
  full_desc TEXT NOT NULL,
  deliverables TEXT NOT NULL COMMENT 'JSON array string daftar cakupan pekerjaan',
  image_url VARCHAR(500) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_services_active_sort (is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Tabel: projects (Portofolio Proyek)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS projects (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(160) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  category ENUM('Komersial', 'Industri', 'Hunian', 'Infrastruktur') NOT NULL,
  location VARCHAR(140) NOT NULL,
  year SMALLINT UNSIGNED NOT NULL,
  area_m2 INT UNSIGNED NOT NULL DEFAULT 0,
  client_name VARCHAR(160) NOT NULL DEFAULT '',
  budget_label VARCHAR(80) NOT NULL DEFAULT '',
  duration_months SMALLINT UNSIGNED NOT NULL DEFAULT 6,
  status ENUM('Selesai', 'Berjalan', 'Perencanaan') NOT NULL DEFAULT 'Selesai',
  progress_pct TINYINT UNSIGNED NOT NULL DEFAULT 100,
  summary TEXT NOT NULL,
  scope_notes TEXT NOT NULL,
  image_url VARCHAR(500) NOT NULL DEFAULT '',
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_projects_category (category),
  INDEX idx_projects_featured_year (is_featured, year),
  INDEX idx_projects_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Tabel: testimonials (Testimoni Klien)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS testimonials (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  client_name VARCHAR(140) NOT NULL,
  role_title VARCHAR(120) NOT NULL,
  company_name VARCHAR(160) NOT NULL,
  project_ref VARCHAR(160) NOT NULL DEFAULT '',
  quote TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_testimonials_active (is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Tabel: articles (Artikel & Laporan Proyek)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS articles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(180) NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Berita Proyek',
  excerpt VARCHAR(320) NOT NULL,
  body TEXT NOT NULL,
  read_minutes TINYINT UNSIGNED NOT NULL DEFAULT 4,
  author_name VARCHAR(120) NOT NULL DEFAULT 'Tim Redaksi',
  published_at DATE NOT NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_articles_published (is_published, published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Tabel: inquiries (Permintaan Penawaran / Leads / Estimasi RAB)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inquiries (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(140) NOT NULL,
  company_name VARCHAR(160) NOT NULL DEFAULT '',
  email VARCHAR(180) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  service_type VARCHAR(140) NOT NULL,
  project_location VARCHAR(160) NOT NULL,
  area_m2 INT UNSIGNED NULL,
  estimated_budget VARCHAR(120) NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status ENUM('Baru', 'Disurvei', 'Penawaran Dikirim', 'Disetujui', 'Arsip') NOT NULL DEFAULT 'Baru',
  internal_notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_inquiries_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Tabel: admin_config (Hash password admin bila ADMIN_PASSCODE di .env kosong)
--    Biarkan kosong saat impor awal; password akan diisi aman melalui halaman
--    "Atur Password Admin Pertama" di Panel Admin CMS (format hash scrypt).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_config (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY DEFAULT 1,
  password_hash VARCHAR(255) NOT NULL,
  claimed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Tabel: visitor_sessions (Log Kunjungan & Prospek Pengunjung)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS visitor_sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  session_key VARCHAR(64) NOT NULL UNIQUE,
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  duration_seconds INT UNSIGNED NOT NULL DEFAULT 0,
  pages_viewed TEXT NOT NULL COMMENT 'JSON array string of pages/sections viewed',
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. Tabel: project_media (Foto Before-After & Galeri Tahap Proyek)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS project_media (
  project_id INT UNSIGNED NOT NULL PRIMARY KEY,
  before_image_url VARCHAR(500) NOT NULL DEFAULT '',
  progress_gallery MEDIUMTEXT NOT NULL COMMENT 'JSON array of {stage, caption, image_url}',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. Tabel: survey_bookings (Jadwal Survei Lokasi Proyek)
-- ----------------------------------------------------------------------------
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. Tabel: site_dynamic_config (Tarif RAB, Legalitas/Klien, Alur/FAQ, Template)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS site_dynamic_config (
  config_key VARCHAR(64) NOT NULL PRIMARY KEY,
  config_json MEDIUMTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. Tabel: admin_users (Multi-Akun Staf & Hak Akses RBAC)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  display_name VARCHAR(120) NOT NULL,
  role ENUM('super_admin', 'marketing', 'editor') NOT NULL DEFAULT 'editor',
  password_hash VARCHAR(255) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at TIMESTAMP NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 13. Tabel: admin_audit_logs (Catatan Aktivitas Staf Admin)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_name VARCHAR(120) NOT NULL,
  actor_role VARCHAR(40) NOT NULL,
  action_label VARCHAR(120) NOT NULL,
  target_info VARCHAR(280) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 14. Tabel: media_files (Penyimpanan Foto Upload Permanen di MySQL VPS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS media_files (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  file_name VARCHAR(120) NOT NULL UNIQUE,
  original_name VARCHAR(180) NOT NULL DEFAULT '',
  mime_type VARCHAR(40) NOT NULL,
  size_bytes INT UNSIGNED NOT NULL DEFAULT 0,
  data_blob MEDIUMBLOB NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_media_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- CONTOH DATA AWAL (SEED)
-- ============================================================================

-- 1. company_settings
INSERT INTO company_settings (
  id, brand_name, legal_name, hero_badge, hero_headline, hero_subheadline, hero_image_url,
  kpi_projects, kpi_projects_label, kpi_years, kpi_years_label,
  kpi_ontime, kpi_ontime_label, kpi_cert, kpi_cert_label,
  about_summary, phone, whatsapp, email, address, office_hours
) VALUES (
  1,
  'Matrix Karya Konstruksi',
  'PT Matrix Karya Konstruksi',
  'Sertifikasi ISO 9001:2015 · Kualifikasi Grade 7',
  'Membangun struktur presisi untuk bisnis dan infrastruktur Anda.',
  'Kontraktor umum spesialis gedung komersial, fasilitas industri, hunian modern, dan pekerjaan sipil dengan pengendalian mutu terukur sejak 2008.',
  '/src/assets/images/hero_contractor_tower_1797826906122.jpg',
  '128+', 'Proyek Selesai',
  '18 Tahun', 'Pengalaman Lapangan',
  '98%', 'Tepat Waktu',
  'ISO 9001', 'Sistem Manajemen Mutu',
  'PT Matrix Karya Konstruksi melayani perancangan teknis, pelaksanaan struktur, arsitektur, hingga mekanikal-elektrikal di seluruh Pulau Jawa dan Bali. Setiap proyek diawasi langsung oleh tim insinyur bersertifikat SKK dengan laporan progres mingguan yang transparan.',
  '0877-2177-0079',
  '6287721770079',
  'mds.solution91@gmail.com',
  'Jl. HR Lukman No. 17 RT.02 RW.04, Cirimekar, Cibinong, Kabupaten Bogor 16919',
  'Senin - Jumat, 08:00 - 17:00 WIB'
) ON DUPLICATE KEY UPDATE
  brand_name = VALUES(brand_name),
  legal_name = VALUES(legal_name),
  phone = VALUES(phone),
  whatsapp = VALUES(whatsapp),
  email = VALUES(email),
  address = VALUES(address);

-- 2. services
INSERT INTO services (id, code, title, short_desc, full_desc, deliverables, image_url, sort_order, is_active) VALUES
(1, '01', 'Konstruksi Gedung Komersial', 'Pembangunan perkantoran, ritel, hotel, dan ruang usaha bertingkat rendah hingga menengah dengan jadwal terkendali.', 'Kami menangani siklus lengkap konstruksi gedung komersial mulai dari persiapan lahan, fondasi dalam, struktur beton bertulang, fasad kaca curtain wall, hingga serah terima laik fungsi.', '["Perhitungan struktur & shop drawing","Fondasi tiang pancang / bore pile","Struktur beton & baja komposit","Fasad arsitektur & sistem MEP"]', '/src/assets/images/project_commercial_plaza_1797826907314.jpg', 1, 1),
(2, '02', 'Fasilitas Industri & Gudang', 'Struktur baja bentang lebar untuk pabrik, pusat logistik, dan cold storage sesuai standar K3 industri.', 'Perancangan dan konstruksi lantai beton heavy-duty dengan trowel finish serta sistem rangka baja WF yang efisien untuk operasional logistik dan manufaktur skala besar.', '["Konstruksi rangka baja WF & atap zincalume","Pengecoran lantai epoxy & floor hardener","Area loading dock & perkerasan rigid","Instalasi hydrant & proteksi kebakaran"]', '/src/assets/images/project_industrial_warehouse_1797826908107.jpg', 2, 1),
(3, '03', 'Renovasi & Interior Kantor', 'Fit-out ruang kerja, penataan akustik, dan peremajaan bangunan operasional tanpa mengganggu produktivitas.', 'Layanan renovasi menyeluruh dengan manajemen waktu ketat untuk perusahaan yang memerlukan penyegaran ruang kantor, showroom, klinik, maupun fasilitas perbankan.', '["Partisi kaca, plafon akustik & millwork","Reconfigurasi HVAC, listrik & jaringan data","Pekerjaan finishing lantai & pencahayaan","Koordinasi jadwal kerja malam hari"]', '/src/assets/images/service_interior_fitout_1797826910388.jpg', 3, 1),
(4, '04', 'Infrastruktur & Pekerjaan Sipil', 'Pembangunan akses jalan beton, jembatan pendekat, drainase kawasan, dan dinding penahan tanah.', 'Tim sipil berpengalaman dalam pematangan lahan, pekerjaan cut-and-fill, saluran U-ditch pracetak, serta struktur jembatan beton prategang untuk kawasan industri dan perkotaan.', '["Pematangan lahan & uji tanah Sondir/SPT","Jalan rigid pavement & pengaspalan hotmix","Sistem drainase & kolam retensi","Struktur jembatan & DPT beton bertulang"]', '/src/assets/images/project_civil_infrastructure_1797826907637.jpg', 4, 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

-- 3. projects
INSERT INTO projects (slug, title, category, location, year, area_m2, client_name, budget_label, duration_months, status, progress_pct, summary, scope_notes, image_url, is_featured) VALUES
('plaza-setiabudi-hub', 'Plaza Setiabudi Hub', 'Komersial', 'Jakarta Selatan', 2025, 8400, 'PT Setiabudi Propertindo', 'Rp 68 Miliar', 14, 'Selesai', 100, 'Gedung komersial 4 lantai dengan beton ekspos, kanopi kayu ulin, dan dinding kaca low-iron di koridor bisnis Jakarta Selatan.', 'Pekerjaan struktur utama, fasad curtain wall, lanskap plaza pejalan kaki, serta integrasi utilitas hemat energi selesai 2 minggu lebih cepat dari target.', '/src/assets/images/project_commercial_plaza_1797826907314.jpg', 1),
('pusat-logistik-cikarang', 'Pusat Logistik Cikarang Timur', 'Industri', 'Bekasi, Jawa Barat', 2025, 14500, 'PT Lintas Rantai Nusantara', 'Rp 52 Miliar', 9, 'Selesai', 100, 'Gudang distribusi baja bentang lebar 12 dock leveler dengan pelataran beton K-350 untuk truk kontainer 40 feet.', 'Struktur baja WF 450, floor hardener ketebalan 20 cm, sistem drainase keliling tertutup, dan instalasi panel surya atap.', '/src/assets/images/project_industrial_warehouse_1797826908107.jpg', 1),
('villa-kemang-residence', 'Kediaman Kemang Tropis', 'Hunian', 'Jakarta Selatan', 2026, 680, 'Keluarga Hendrawan', 'Rp 9,4 Miliar', 11, 'Selesai', 100, 'Hunian dua lantai bergaya tropis minimalis memadukan beton papan ekspos, kisi kayu jati, dan halaman kolam renang privat.', 'Struktur tahan gempa, pengerjaan kisi kayu eksterior tahan cuaca, kolam renang sistem overflow, dan smart lighting terpadu.', '/src/assets/images/project_luxury_residence_1797826908023.jpg', 1),
('overpass-kawasan-karawang', 'Jembatan Akses Karawang Barat', 'Infrastruktur', 'Karawang, Jawa Barat', 2026, 3200, 'Konsorsium Kawasan Industri', 'Rp 84 Miliar', 16, 'Berjalan', 78, 'Jembatan layang beton prategang bentang 140 meter penghubung kawasan manufaktur menuju akses tol utama.', 'Pemasangan girder prategang telah tuntas 100%. Pekerjaan saat ini berfokus pada pengecoran parapet, pelapisan aspal, dan penerangan jalan.', '/src/assets/images/project_civil_infrastructure_1797826907637.jpg', 1),
('interior-menara-sudirman', 'Fit-Out Kantor Menara Sudirman', 'Komersial', 'Jakarta Pusat', 2026, 1850, 'PT Bintang Finansial Tbk', 'Rp 14,2 Miliar', 4, 'Selesai', 100, 'Renovasi ruang kantor eksekutif lantai 18 dengan lantai beton poles, slat kayu oak akustik, dan ruang rapat kaca frameless.', 'Eksekusi dilakukan secara bertahap tanpa menghentikan aktivitas operasional divisi utama.', '/src/assets/images/service_interior_fitout_1797826910388.jpg', 0),
('menara-karya-tb-simatupang', 'Menara Karya Blok B', 'Komersial', 'Jakarta Selatan', 2026, 12600, 'PT Graha Mandiri Utama', 'Rp 112 Miliar', 20, 'Berjalan', 64, 'Gedung perkantoran 6 lantai dengan struktur rangka baja hibrida dan fasad kaca reflektif ganda.', 'Tahap topping-off struktur atap baja selesai. Pekerjaan aktif pada pemasangan curtain wall lantai 4–6 serta mekanikal gedung.', '/src/assets/images/hero_contractor_tower_1797826906122.jpg', 0)
ON DUPLICATE KEY UPDATE title = VALUES(title);

-- 4. testimonials
INSERT INTO testimonials (id, client_name, role_title, company_name, project_ref, quote, sort_order, is_active) VALUES
(1, 'Budi Santoso', 'Direktur Operasional', 'PT Lintas Rantai Nusantara', 'Pusat Logistik Cikarang Timur', 'Penjadwalan dan laporan mingguan dari tim Matrix Karya Konstruksi sangat rapi. Gudang 14.500 m2 kami selesai tepat waktu tanpa biaya tambahan di luar adendum resmi.', 1, 1),
(2, 'Ratna Wulandari', 'VP Properti & Fasilitas', 'PT Setiabudi Propertindo', 'Plaza Setiabudi Hub', 'Kualitas finishing beton ekspos dan pemasangan kaca curtain wall melampaui ekspektasi arsitek kami. Proses serah terima berjalan mulus.', 2, 1),
(3, 'Arif Rahman', 'Kepala Pengembangan Aset', 'PT Bintang Finansial Tbk', 'Fit-Out Kantor Menara Sudirman', 'Renovasi kantor di gedung aktif tidak pernah mudah, tetapi tim mereka disiplin menjaga kebisingan, kebersihan, dan tenggat waktu 16 minggu.', 3, 1)
ON DUPLICATE KEY UPDATE client_name = VALUES(client_name);

-- 5. articles
INSERT INTO articles (slug, title, category, excerpt, body, read_minutes, author_name, published_at, is_published) VALUES
('efisiensi-struktur-baja-gudang-modern', 'Mengoptimalkan Struktur Baja Bentang Lebar untuk Pusat Logistik', 'Teknis Konstruksi', 'Pertimbangan profil WF, ketebalan slab lantai K-350, dan ventilasi silang agar biaya pemeliharaan gudang tetap rendah dalam 15 tahun pertama.', 'Pemilihan sistem struktur baja pada fasilitas pergudangan modern menentukan kelincahan tata letak rak sekaligus total biaya kepemilikan. Dengan kombinasi profil baja WF terukur dan pelat lantai beton bertulang dengan floor hardener, area bebas kolom dapat mencapai 28 hingga 36 meter.\n\nSelain faktor kekuatan, tim teknis juga perlu memperhitungkan kemiringan drainase atap, insulasi panas aluminium foil, dan akses pencahayaan alami menggunakan skylight polycarbonate tahan UV untuk menekan beban listrik siang hari.', 5, 'Ir. Darmawan Putra', '2026-10-12', 1),
('panduan-estimasi-rab-gedung-komersial', 'Panduan Membaca Komponen Utama RAB Gedung Komersial 2026', 'Perencanaan Biaya', 'Memahami pembagian porsi biaya struktur, arsitektur, mekanikal-elektrikal, serta cadangan risiko sebelum menandatangani kontrak lump sum.', 'Rencana Anggaran Biaya (RAB) yang sehat tidak hanya menampilkan harga satuan terendah, melainkan rincian spesifikasi material yang dapat diuji silang. Pada proyek komersial 3–5 lantai, porsi struktur umumnya berkisar 35–42 persen, arsitektur 30–35 persen, dan MEP 20–28 persen.\n\nPastikan setiap item pekerjaan persiapan, pengujian tanah (sondir/boring), perizinan PBG, dan jaminan pemeliharaan tercantum secara eksplisit dalam dokumen penawaran agar tidak timbul selisih saat pelaksanaan.', 4, 'Siti Rahmawati, ST', '2026-11-04', 1),
('progres-jembatan-akses-karawang-oktober', 'Tahap Akhir Pemasangan Girder Jembatan Akses Karawang Barat', 'Laporan Proyek', 'Seluruh balok beton prategang bentang 140 meter telah terpasang aman dengan catatan zero accident selama 310 hari kerja berturut-turut.', 'Setelah menyelesaikan pengecoran pier head dan pengujian beban tiang bor, tim infrastruktur PT Matrix Karya Konstruksi menuntaskan erection seluruh girder prategang pada koridor akses Karawang Barat.\n\nPekerjaan berikutnya berfokus pada diafragma, lantai jembatan, pagar pengaman parapet, serta pelapisan aspal AC-WC sebelum uji laik fungsi bersama dinas terkait dijadwalkan kuartal depan.', 3, 'Hendra Wijaya', '2026-11-28', 1)
ON DUPLICATE KEY UPDATE title = VALUES(title);

-- 6. inquiries (contoh data permintaan penawaran masuk)
INSERT INTO inquiries (id, full_name, company_name, email, phone, service_type, project_location, area_m2, estimated_budget, message, status, internal_notes) VALUES
(1, 'Wahyu Pratama', 'PT Sinar Pangan Mandiri', 'wahyu@sinarpangan.co.id', '081345678910', 'Fasilitas Industri & Gudang', 'Cikarang, Bekasi', 3500, 'Rp 12,3 - 15,8 Miliar', 'Membutuhkan pembangunan gudang distribusi kering beserta 4 loading dock dan kantor operasional 2 lantai.', 'Disurvei', 'Tim struktur sudah melakukan survei awal lahan; menunggu hasil uji sondir.'),
(2, 'Nadia Kusuma', 'Klinik Medika Utama', 'nadia@medikautama.id', '081298765432', 'Renovasi & Interior Kantor', 'Bandung, Jawa Barat', 950, 'Rp 3,8 - 4,9 Miliar', 'Rencana peremajaan ruang tunggu, 8 ruang konsultasi, serta penataan ulang instalasi AC sentral.', 'Baru', '')
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name);

-- Catatan: Tabel `admin_config` sengaja dikosongkan.
-- Saat pertama kali membuka Panel Admin, Anda akan diminta membuat password
-- admin baru (tersimpan sebagai hash scrypt aman), atau Anda dapat langsung
-- mengisi variabel ADMIN_PASSCODE pada file .env di VPS.
