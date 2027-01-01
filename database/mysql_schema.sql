-- ============================================================================
-- PT Matrix Karya Konstruksi - Skema Database MySQL 8.0+ / MariaDB 10.6+
-- Siap diimpor ke MySQL VPS melalui phpMyAdmin atau MySQL CLI:
--   mysql -u root -p nama_database < database/mysql_schema.sql
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+07:00';

-- 1. Pengaturan Profil Perusahaan & Konten Hero Dinamis
CREATE TABLE IF NOT EXISTS company_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY DEFAULT 1,
  brand_name VARCHAR(120) NOT NULL,
  legal_name VARCHAR(180) NOT NULL,
  hero_badge VARCHAR(120) NOT NULL DEFAULT '',
  hero_headline VARCHAR(220) NOT NULL,
  hero_subheadline TEXT NOT NULL,
  hero_image_url VARCHAR(500) NOT NULL DEFAULT '',
  logo_url VARCHAR(500) NOT NULL DEFAULT '',
  kpi_projects VARCHAR(40) NOT NULL DEFAULT '120+',
  kpi_projects_label VARCHAR(80) NOT NULL DEFAULT 'Proyek Selesai',
  kpi_years VARCHAR(40) NOT NULL DEFAULT '18 Tahun',
  kpi_years_label VARCHAR(80) NOT NULL DEFAULT 'Pengalaman',
  kpi_ontime VARCHAR(40) NOT NULL DEFAULT '98%',
  kpi_ontime_label VARCHAR(80) NOT NULL DEFAULT 'Tepat Waktu',
  kpi_cert VARCHAR(40) NOT NULL DEFAULT 'ISO 9001',
  kpi_cert_label VARCHAR(80) NOT NULL DEFAULT 'Sistem Mutu',
  about_summary TEXT NOT NULL,
  phone VARCHAR(60) NOT NULL DEFAULT '',
  whatsapp VARCHAR(40) NOT NULL DEFAULT '',
  email VARCHAR(160) NOT NULL DEFAULT '',
  address VARCHAR(300) NOT NULL DEFAULT '',
  office_hours VARCHAR(120) NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Layanan Konstruksi
CREATE TABLE IF NOT EXISTS services (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(16) NOT NULL,
  title VARCHAR(140) NOT NULL,
  short_desc VARCHAR(280) NOT NULL,
  full_desc TEXT NOT NULL,
  deliverables TEXT NOT NULL COMMENT 'JSON array string of deliverables',
  image_url VARCHAR(500) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_services_active_sort (is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Portofolio Proyek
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

-- 4. Testimoni Klien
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

-- 5. Artikel & Berita Lapangan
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

-- 6. Permintaan Penawaran / Leads / Estimasi RAB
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

-- 7. Hash Kredensial Admin (digunakan hanya bila ADMIN_PASSCODE di .env belum diisi)
CREATE TABLE IF NOT EXISTS admin_config (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY DEFAULT 1,
  password_hash VARCHAR(255) NOT NULL,
  claimed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Log Kunjungan & Prospek Pengunjung (jam mulai, jam keluar, halaman, & email opt-in)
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

-- 9. Galeri Before-After & Progres Pelaksanaan Proyek
CREATE TABLE IF NOT EXISTS project_media (
  project_id INT UNSIGNED NOT NULL PRIMARY KEY,
  before_image_url VARCHAR(500) NOT NULL DEFAULT '',
  progress_gallery MEDIUMTEXT NOT NULL COMMENT 'JSON array of {stage, caption, image_url}',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Jadwal Survei Lokasi Proyek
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

-- 11. Konfigurasi Modul Dinamis (Tarif RAB, Legalitas/Klien, Alur & FAQ, Template Penawaran)
CREATE TABLE IF NOT EXISTS site_dynamic_config (
  config_key VARCHAR(64) NOT NULL PRIMARY KEY,
  config_json MEDIUMTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Multi-Akun Staf & Hak Akses Admin (RBAC)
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

-- 13. Log Aktivitas Admin (Audit Log)
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_name VARCHAR(120) NOT NULL,
  actor_role VARCHAR(40) NOT NULL,
  action_label VARCHAR(120) NOT NULL,
  target_info VARCHAR(280) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Galeri Foto & Media Upload (disimpan permanen sebagai BLOB di MySQL VPS)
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
