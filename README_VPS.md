# Panduan Deployment di VPS dengan MySQL

Aplikasi website dinamis **PT Matrix Karya Konstruksi (PWA)** ini dirancang untuk langsung terhubung ke server **MySQL / MariaDB di VPS** Anda.

## 1. Import Database MySQL di VPS

Login ke VPS Anda lalu jalankan perintah berikut (sesuaikan nama user dan database):

```bash
mysql -u root -p -e "CREATE DATABASE website_jpu CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p website_jpu < database/mysql_schema.sql
mysql -u root -p website_jpu < database/mysql_seed.sql
```

Sangat disarankan membuat user MySQL khusus untuk aplikasi (jangan memakai `root` di produksi):

```sql
CREATE USER 'nk_app'@'localhost' IDENTIFIED BY 'GANTI_DENGAN_PASSWORD_KUAT';
GRANT SELECT, INSERT, UPDATE, DELETE ON website_jpu.* TO 'nk_app'@'localhost';
FLUSH PRIVILEGES;
```

## 2. Konfigurasi File `.env`

Salin `.env.example` menjadi `.env` dan isi kredensial VPS MySQL Anda:

```env
PORT=3000
NODE_ENV=production
APP_URL=https://domainperusahaananda.co.id

MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=nk_app
MYSQL_PASSWORD=GANTI_DENGAN_PASSWORD_KUAT
MYSQL_DATABASE=website_jpu
MYSQL_SSL=false

ADMIN_PASSCODE=GANTI_DENGAN_PASSWORD_ADMIN_MIN_12_KARAKTER
SESSION_SECRET=GANTI_DENGAN_STRING_ACAK_PANJANG

# Opsional: Aktifkan pengiriman email otomatis ke email perusahaan (misal via Gmail App Password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=mds.solution91@gmail.com
SMTP_PASS=GANTI_APP_PASSWORD_GMAIL_16_KARAKTER
SMTP_FROM=mds.solution91@gmail.com
```

> Catatan: Apabila `ADMIN_PASSCODE` dikosongkan pada pengujian pertama, Panel Admin akan menampilkan formulir **Setup Password Admin Pertama** dan menyimpannya dalam bentuk hash `scrypt` di tabel `admin_config`.
> Untuk Gmail, buat **App Password** (16 karakter) di menu Keamanan Akun Google lalu masukkan ke `SMTP_PASS` agar setiap permintaan penawaran dari pengunjung otomatis masuk ke kotak masuk `mds.solution91@gmail.com`.

## 3. Build & Jalankan dengan PM2

```bash
npm install
npm run build
npx pm2 start "npx tsx server.ts" --name nusantara-karya
npx pm2 save
npx pm2 startup
```

## 4. Konfigurasi Nginx + HTTPS (Wajib untuk PWA)

Service worker dan tombol **Pasang Aplikasi (Install PWA)** memerlukan **HTTPS** di domain produksi. Contoh konfigurasi server block Nginx:

```nginx
server {
    listen 80;
    server_name domainperusahaananda.co.id www.domainperusahaananda.co.id;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Lalu aktifkan SSL gratis menggunakan Certbot:

```bash
sudo certbot --nginx -d domainperusahaananda.co.id -d www.domainperusahaananda.co.id
```

## 5. Keamanan VPS yang Disarankan

- Biarkan port `3306` **tertutup dari publik** di firewall (`ufw`) bila aplikasi Node.js dan MySQL berada di VPS yang sama (`MYSQL_HOST=127.0.0.1`).
- Jika aplikasi dan database berada di VPS berbeda, aktifkan `MYSQL_SSL=true` dan batasi akses port `3306` hanya untuk IP server aplikasi Anda.
- Lakukan backup otomatis database harian dengan `mysqldump`.
