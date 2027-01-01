-- ============================================================================
-- PT Matrix Karya Konstruksi - Data Awal (Seed) MySQL
-- Jalankan setelah mysql_schema.sql:
--   mysql -u root -p nama_database < database/mysql_seed.sql
-- ============================================================================

SET NAMES utf8mb4;

INSERT INTO company_settings (
  id, brand_name, legal_name, hero_badge, hero_headline, hero_subheadline, hero_image_url, logo_url,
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
  '/api/media/hero-contractor-tower.jpg',
  '/api/media/logo-matrix-karya-konstruksi.jpg',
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
  phone = VALUES(phone),
  whatsapp = VALUES(whatsapp),
  email = VALUES(email),
  address = VALUES(address);

INSERT INTO services (code, title, short_desc, full_desc, deliverables, image_url, sort_order, is_active) VALUES
('01', 'Konstruksi Gedung Komersial', 'Pembangunan perkantoran, ritel, hotel, dan ruang usaha bertingkat rendah hingga menengah dengan jadwal terkendali.', 'Kami menangani siklus lengkap konstruksi gedung komersial mulai dari persiapan lahan, fondasi dalam, struktur beton bertulang, fasad kaca curtain wall, hingga serah terima laik fungsi.', '["Perhitungan struktur & shop drawing","Fondasi tiang pancang / bore pile","Struktur beton & baja komposit","Fasad arsitektur & sistem MEP"]', '/api/media/project-commercial-plaza.jpg', 1, 1),
('02', 'Fasilitas Industri & Gudang', 'Struktur baja bentang lebar untuk pabrik, pusat logistik, dan cold storage sesuai standar K3 industri.', 'Perancangan dan konstruksi lantai beton heavy-duty dengan trowel finish serta sistem rangka baja WF yang efisien untuk operasional logistik dan manufaktur skala besar.', '["Konstruksi rangka baja WF & atap zincalume","Pengecoran lantai epoxy & floor hardener","Area loading dock & perkerasan rigid","Instalasi hydrant & proteksi kebakaran"]', '/api/media/project-industrial-warehouse.jpg', 2, 1),
('03', 'Renovasi & Interior Kantor', 'Fit-out ruang kerja, penataan akustik, dan peremajaan bangunan operasional tanpa mengganggu produktivitas.', 'Layanan renovasi menyeluruh dengan manajemen waktu ketat untuk perusahaan yang memerlukan penyegaran ruang kantor, showroom, klinik, maupun fasilitas perbankan.', '["Partisi kaca, plafon akustik & millwork","Reconfigurasi HVAC, listrik & jaringan data","Pekerjaan finishing lantai & pencahayaan","Koordinasi jadwal kerja malam hari"]', '/api/media/service-interior-fitout.jpg', 3, 1),
('04', 'Infrastruktur & Pekerjaan Sipil', 'Pembangunan akses jalan beton, jembatan pendekat, drainase kawasan, dan dinding penahan tanah.', 'Tim sipil berpengalaman dalam pematangan lahan, pekerjaan cut-and-fill, saluran U-ditch pracetak, serta struktur jembatan beton prategang untuk kawasan industri dan perkotaan.', '["Pematangan lahan & uji tanah Sondir/SPT","Jalan rigid pavement & pengaspalan hotmix","Sistem drainase & kolam retensi","Struktur jembatan & DPT beton bertulang"]', '/api/media/project-civil-infrastructure.jpg', 4, 1);

INSERT INTO projects (slug, title, category, location, year, area_m2, client_name, budget_label, duration_months, status, progress_pct, summary, scope_notes, image_url, is_featured) VALUES
('plaza-setiabudi-hub', 'Plaza Setiabudi Hub', 'Komersial', 'Jakarta Selatan', 2025, 8400, 'PT Setiabudi Propertindo', 'Rp 68 Miliar', 14, 'Selesai', 100, 'Gedung komersial 4 lantai dengan beton ekspos, kanopi kayu ulin, dan dinding kaca low-iron di koridor bisnis Jakarta Selatan.', 'Pekerjaan struktur utama, fasad curtain wall, lanskap plaza pejalan kaki, serta integrasi utilitas hemat energi selesai 2 minggu lebih cepat dari target.', '/api/media/project-commercial-plaza.jpg', 1),
('pusat-logistik-cikarang', 'Pusat Logistik Cikarang Timur', 'Industri', 'Bekasi, Jawa Barat', 2025, 14500, 'PT Lintas Rantai Nusantara', 'Rp 52 Miliar', 9, 'Selesai', 100, 'Gudang distribusi baja bentang lebar 12 dock leveler dengan pelataran beton K-350 untuk truk kontainer 40 feet.', 'Struktur baja WF 450, floor hardener ketebalan 20 cm, sistem drainase keliling tertutup, dan instalasi panel surya atap.', '/api/media/project-industrial-warehouse.jpg', 1),
('villa-kemang-residence', 'Kediaman Kemang Tropis', 'Hunian', 'Jakarta Selatan', 2026, 680, 'Keluarga Hendrawan', 'Rp 9,4 Miliar', 11, 'Selesai', 100, 'Hunian dua lantai bergaya tropis minimalis memadukan beton papan ekspos, kisi kayu jati, dan halaman kolam renang privat.', 'Struktur tahan gempa, pengerjaan kisi kayu eksterior tahan cuaca, kolam renang sistem overflow, dan smart lighting terpadu.', '/api/media/project-luxury-residence.jpg', 1),
('overpass-kawasan-karawang', 'Jembatan Akses Karawang Barat', 'Infrastruktur', 'Karawang, Jawa Barat', 2026, 3200, 'Konsorsium Kawasan Industri', 'Rp 84 Miliar', 16, 'Berjalan', 78, 'Jembatan layang beton prategang bentang 140 meter penghubung kawasan manufaktur menuju akses tol utama.', 'Pemasangan girder prategang telah tuntas 100%. Pekerjaan saat ini berfokus pada pengecoran parapet, pelapisan aspal, dan penerangan jalan.', '/api/media/project-civil-infrastructure.jpg', 1),
('interior-menara-sudirman', 'Fit-Out Kantor Menara Sudirman', 'Komersial', 'Jakarta Pusat', 2026, 1850, 'PT Bintang Finansial Tbk', 'Rp 14,2 Miliar', 4, 'Selesai', 100, 'Renovasi ruang kantor eksekutif lantai 18 dengan lantai beton poles, slat kayu oak akustik, dan ruang rapat kaca frameless.', 'Eksekusi dilakukan secara bertahap tanpa menghentikan aktivitas operasional divisi utama.', '/api/media/service-interior-fitout.jpg', 0),
('menara-karya-tb-simatupang', 'Menara Karya Blok B', 'Komersial', 'Jakarta Selatan', 2026, 12600, 'PT Graha Mandiri Utama', 'Rp 112 Miliar', 20, 'Berjalan', 64, 'Gedung perkantoran 6 lantai dengan struktur rangka baja hibrida dan fasad kaca reflektif ganda.', 'Tahap topping-off struktur atap baja selesai. Pekerjaan aktif pada pemasangan curtain wall lantai 4–6 serta mekanikal gedung.', '/api/media/hero-contractor-tower.jpg', 0);

INSERT INTO testimonials (client_name, role_title, company_name, project_ref, quote, sort_order, is_active) VALUES
('Budi Santoso', 'Direktur Operasional', 'PT Lintas Rantai Nusantara', 'Pusat Logistik Cikarang Timur', 'Penjadwalan dan laporan mingguan dari tim Matrix Karya Konstruksi sangat rapi. Gudang 14.500 m2 kami selesai tepat waktu tanpa biaya tambahan di luar adendum resmi.', 1, 1),
('Ratna Wulandari', 'VP Properti & Fasilitas', 'PT Setiabudi Propertindo', 'Plaza Setiabudi Hub', 'Kualitas finishing beton ekspos dan pemasangan kaca curtain wall melampaui ekspektasi arsitek kami. Proses serah terima berjalan mulus.', 2, 1),
('Arif Rahman', 'Kepala Pengembangan Aset', 'PT Bintang Finansial Tbk', 'Fit-Out Kantor Menara Sudirman', 'Renovasi kantor di gedung aktif tidak pernah mudah, tetapi tim mereka disiplin menjaga kebisingan, kebersihan, dan tenggat waktu 16 minggu.', 3, 1);

INSERT INTO articles (slug, title, category, excerpt, body, read_minutes, author_name, published_at, is_published) VALUES
('efisiensi-struktur-baja-gudang-modern', 'Mengoptimalkan Struktur Baja Bentang Lebar untuk Pusat Logistik', 'Teknis Konstruksi', 'Pertimbangan profil WF, ketebalan slab lantai K-350, dan ventilasi silang agar biaya pemeliharaan gudang tetap rendah dalam 15 tahun pertama.', 'Pemilihan sistem struktur baja pada fasilitas pergudangan modern menentukan kelincahan tata letak rak sekaligus total biaya kepemilikan. Dengan kombinasi profil baja WF terukur dan pelat lantai beton bertulang dengan floor hardener, area bebas kolom dapat mencapai 28 hingga 36 meter.\n\nSelain faktor kekuatan, tim teknis juga perlu memperhitungkan kemiringan drainase atap, insulasi panas aluminium foil, dan akses pencahayaan alami menggunakan skylight polycarbonate tahan UV untuk menekan beban listrik siang hari.', 5, 'Ir. Darmawan Putra', '2026-10-12', 1),
('panduan-estimasi-rab-gedung-komersial', 'Panduan Membaca Komponen Utama RAB Gedung Komersial 2026', 'Perencanaan Biaya', 'Memahami pembagian porsi biaya struktur, arsitektur, mekanikal-elektrikal, serta cadangan risiko sebelum menandatangani kontrak lump sum.', 'Rencana Anggaran Biaya (RAB) yang sehat tidak hanya menampilkan harga satuan terendah, melainkan rincian spesifikasi material yang dapat diuji silang. Pada proyek komersial 3–5 lantai, porsi struktur umumnya berkisar 35–42 persen, arsitektur 30–35 persen, dan MEP 20–28 persen.\n\nPastikan setiap item pekerjaan persiapan, pengujian tanah (sondir/boring), perizinan PBG, dan jaminan pemeliharaan tercantum secara eksplisit dalam dokumen penawaran agar tidak timbul selisih saat pelaksanaan.', 4, 'Siti Rahmawati, ST', '2026-11-04', 1),
('progres-jembatan-akses-karawang-oktober', 'Tahap Akhir Pemasangan Girder Jembatan Akses Karawang Barat', 'Laporan Proyek', 'Seluruh balok beton prategang bentang 140 meter telah terpasang aman dengan catatan zero accident selama 310 hari kerja berturut-turut.', 'Setelah menyelesaikan pengecoran pier head dan pengujian beban tiang bor, tim infrastruktur PT Matrix Karya Konstruksi menuntaskan erection seluruh girder prategang pada koridor akses Karawang Barat.\n\nPekerjaan berikutnya berfokus pada diafragma, lantai jembatan, pagar pengaman parapet, serta pelapisan aspal AC-WC sebelum uji laik fungsi bersama dinas terkait dijadwalkan kuartal depan.', 3, 'Hendra Wijaya', '2026-11-28', 1);
