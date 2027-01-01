import nodemailer from 'nodemailer';
import type { CompanySettings, InquiryItem, MailerDiagnostics, SurveyBookingItem } from '../src/types';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function sanitizeDisplayName(value: string): string {
  return value.replace(/[\r\n"<>]+/g, ' ').replace(/\s+/g, ' ').trim();
}

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

interface SmtpConnectionOverride {
  host: string;
  port: number;
  secure: boolean;
}

const DEFAULT_SMTP_CONNECTION: SmtpConnectionOverride = {
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
};

let runtimeConnectionOverride: SmtpConnectionOverride | null = null;

function resolveConnectionSettings(): SmtpConnectionOverride {
  if (runtimeConnectionOverride) {
    return { ...runtimeConnectionOverride };
  }

  const rawHost = (process.env.SMTP_HOST || '').trim();
  const host = rawHost || DEFAULT_SMTP_CONNECTION.host;

  const rawPort = Number(process.env.SMTP_PORT || DEFAULT_SMTP_CONNECTION.port);
  const port =
    Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535
      ? rawPort
      : DEFAULT_SMTP_CONNECTION.port;

  const secureEnv = (process.env.SMTP_SECURE || '').trim().toLowerCase();
  const secure =
    secureEnv === 'true'
      ? true
      : secureEnv === 'false'
      ? false
      : port === DEFAULT_SMTP_CONNECTION.port
      ? DEFAULT_SMTP_CONNECTION.secure
      : false;

  return { host, port, secure };
}

export function setSmtpConnectionOverride(config: SmtpConnectionOverride): MailerDiagnostics {
  runtimeConnectionOverride = {
    host: sanitizeHeaderValue(config.host),
    port: config.port,
    secure: Boolean(config.secure),
  };
  return getMailerDiagnostics();
}

function isGmailHost(host: string): boolean {
  const h = host.trim().toLowerCase();
  return h === 'smtp.gmail.com' || h === 'smtp.googlemail.com';
}

function normalizeSmtpPassword(rawPass: string, host: string): string {
  const trimmed = rawPass.trim();
  // Google displays App Passwords grouped with spaces (e.g. "abcd efgh ijkl mnop")
  return isGmailHost(host) ? trimmed.replace(/\s+/g, '') : trimmed;
}

function isValidGmailAppPasswordFormat(pass: string): boolean {
  return /^[a-zA-Z]{16}$/.test(pass);
}

function formatSmtpError(err: unknown, cfg: SmtpConfig): string {
  const e = err as { code?: string; responseCode?: number; message?: string };
  const rawMessage = e?.message || 'Gagal menghubungi server SMTP.';
  if (
    e?.code === 'EAUTH' ||
    e?.responseCode === 535 ||
    /535-5\.7\.8|Username and Password not accepted|BadCredentials/i.test(rawMessage)
  ) {
    if (isGmailHost(cfg.host)) {
      return `Login SMTP Gmail ditolak (535). Pastikan Verifikasi 2 Langkah aktif pada ${cfg.user} dan isi SMTP_PASS di .env dengan App Password Gmail 16 huruf (bukan kata sandi login biasa).`;
    }
    return `Autentikasi SMTP ditolak oleh ${cfg.host}. Periksa kembali SMTP_USER dan SMTP_PASS di file .env.`;
  }
  return rawMessage.replace(/\s+/g, ' ').trim();
}

function resolveSmtpConfig(): SmtpConfig | null {
  const conn = resolveConnectionSettings();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = normalizeSmtpPassword(process.env.SMTP_PASS || '', conn.host);

  if (!conn.host || !user || !pass) {
    return null;
  }

  // Prevent repeated failed logins (535 BadCredentials) when a Gmail regular password or placeholder is set
  if (isGmailHost(conn.host) && !isValidGmailAppPasswordFormat(pass)) {
    return null;
  }

  const from = sanitizeHeaderValue(process.env.SMTP_FROM || user);

  return {
    host: conn.host,
    port: conn.port,
    secure: conn.secure,
    user,
    pass,
    from,
  };
}

export function isSmtpConfigured(): boolean {
  return resolveSmtpConfig() !== null;
}

export function getMailerDiagnostics(): MailerDiagnostics {
  const conn = resolveConnectionSettings();
  const user = (process.env.SMTP_USER || '').trim();
  const rawPass = process.env.SMTP_PASS || '';
  const pass = normalizeSmtpPassword(rawPass, conn.host);
  const from = sanitizeHeaderValue(process.env.SMTP_FROM || user);

  if (!conn.host || !user || !pass) {
    return {
      configured: false,
      host: conn.host,
      port: conn.port,
      secure: conn.secure,
      userConfigured: Boolean(user),
      from,
      message:
        'SMTP belum aktif sepenuhnya. Pastikan SMTP_USER dan SMTP_PASS (misalnya App Password Gmail) sudah diatur di environment server (.env) agar notifikasi otomatis terkirim ke email perusahaan.',
    };
  }

  if (isGmailHost(conn.host) && !isValidGmailAppPasswordFormat(pass)) {
    return {
      configured: false,
      host: conn.host,
      port: conn.port,
      secure: conn.secure,
      userConfigured: true,
      from,
      message:
        'Format SMTP_PASS tidak sesuai App Password Gmail (harus 16 huruf dari menu Keamanan Akun Google → Sandi aplikasi, bukan kata sandi login biasa atau placeholder). Perbarui SMTP_PASS di .env lalu restart server.',
    };
  }

  return {
    configured: true,
    host: conn.host,
    port: conn.port,
    secure: conn.secure,
    userConfigured: true,
    from,
    message: `Pengiriman email SMTP aktif melalui ${conn.host}:${conn.port} (${conn.secure ? 'SSL/TLS' : 'STARTTLS'}).`,
  };
}

function createTransport(cfg: SmtpConfig) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
}

export interface EmailDispatchResult {
  configured: boolean;
  sent: boolean;
  recipient: string;
  error?: string;
}

export async function sendInquiryNotificationEmail(
  inquiry: InquiryItem,
  settings: CompanySettings
): Promise<EmailDispatchResult> {
  const recipient = sanitizeHeaderValue(settings.email);
  const cfg = resolveSmtpConfig();

  if (!cfg) {
    const diag = getMailerDiagnostics();
    return {
      configured: false,
      sent: false,
      recipient,
      error: diag.message,
    };
  }

  const refCode = `#MKK-${String(inquiry.id).padStart(4, '0')}`;
  const brand = sanitizeHeaderValue(settings.brand_name || 'Matrix Karya Konstruksi');
  const subject = sanitizeHeaderValue(
    `[Penawaran ${refCode}] ${inquiry.service_type} — ${inquiry.full_name}`
  );
  const areaLabel = inquiry.area_m2 ? `${inquiry.area_m2.toLocaleString('id-ID')} m²` : '-';
  const budgetLabel = inquiry.estimated_budget || '-';
  const companyLabel = inquiry.company_name || '-';

  const requesterName = sanitizeHeaderValue(inquiry.full_name);
  const requesterEmail = sanitizeHeaderValue(inquiry.email);

  const textBody = [
    `Permintaan Penawaran Baru (${refCode})`,
    `====================================`,
    `Nama Pemohon   : ${inquiry.full_name}`,
    `Perusahaan     : ${companyLabel}`,
    `Email Pemohon  : ${inquiry.email} (Klik Balas / Reply untuk menghubungi pemohon)`,
    `Telepon / WA   : ${inquiry.phone}`,
    `Jenis Layanan  : ${inquiry.service_type}`,
    `Lokasi Proyek  : ${inquiry.project_location}`,
    `Estimasi Luas  : ${areaLabel}`,
    `Perkiraan Dana : ${budgetLabel}`,
    ``,
    `Ringkasan Kebutuhan:`,
    inquiry.message,
    ``,
    `--`,
    `Notifikasi ini dikirim oleh sistem web ${brand} (${cfg.from}) atas pengajuan dari ${requesterEmail}.`,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; max-width: 640px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
      <div style="background: #12343b; color: #ffffff; padding: 20px 24px;">
        <p style="margin: 0; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: #f5b971;">Permintaan Penawaran Baru</p>
        <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 600;">Referensi ${escapeHtml(refCode)} — ${escapeHtml(brand)}</h1>
      </div>
      <div style="padding: 24px; background: #ffffff;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 8px 0; color: #475569; width: 160px;">Nama Pemohon</td><td style="padding: 8px 0; font-weight: 600;">${escapeHtml(inquiry.full_name)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Perusahaan / Instansi</td><td style="padding: 8px 0;">${escapeHtml(companyLabel)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Email Pemohon</td><td style="padding: 8px 0; font-weight: 600;"><a href="mailto:${escapeHtml(inquiry.email)}">${escapeHtml(inquiry.email)}</a></td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Telepon / WhatsApp</td><td style="padding: 8px 0;">${escapeHtml(inquiry.phone)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Jenis Layanan</td><td style="padding: 8px 0; font-weight: 600;">${escapeHtml(inquiry.service_type)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Lokasi Proyek</td><td style="padding: 8px 0;">${escapeHtml(inquiry.project_location)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Estimasi Luas</td><td style="padding: 8px 0;">${escapeHtml(areaLabel)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Perkiraan Anggaran</td><td style="padding: 8px 0;">${escapeHtml(budgetLabel)}</td></tr>
        </table>
        <div style="margin-top: 20px; padding: 16px; background: #f8fafc; border-left: 3px solid #b45309; border-radius: 4px;">
          <p style="margin: 0 0 6px; font-size: 12px; font-weight: 600; color: #475569; text-transform: uppercase;">Ringkasan Kebutuhan Proyek</p>
          <p style="margin: 0; font-size: 14px; line-height: 1.6; white-space: pre-line;">${escapeHtml(inquiry.message)}</p>
        </div>
        <div style="margin-top: 20px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #475569;">
          <a href="mailto:${escapeHtml(inquiry.email)}?subject=${encodeURIComponent(`Re: Penawaran ${refCode} - ${inquiry.service_type}`)}" style="display: inline-block; padding: 10px 16px; background: #1d4ed8; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600;">Balas ke ${escapeHtml(inquiry.email)}</a>
          <p style="margin: 10px 0 0; font-size: 12px; color: #64748b;">Catatan: Alamat SMTP pengirim teknis tetap ${escapeHtml(cfg.from)} sesuai kebijakan keamanan Gmail, namun tombol <strong>Balas (Reply)</strong> sudah diarahkan langsung ke ${escapeHtml(inquiry.email)}.</p>
        </div>
      </div>
    </div>
  `;

  const safeDisplayFrom = sanitizeDisplayName(`${requesterName} (${requesterEmail}) via ${brand}`);
  const safeReplyName = sanitizeDisplayName(requesterName);

  try {
    const transporter = createTransport(cfg);
    await transporter.sendMail({
      from: `"${safeDisplayFrom}" <${cfg.from}>`,
      to: recipient,
      replyTo: `"${safeReplyName}" <${requesterEmail}>`,
      subject,
      text: textBody,
      html: htmlBody,
    });
    return {
      configured: true,
      sent: true,
      recipient,
    };
  } catch (err) {
    const msg = formatSmtpError(err, cfg);
    console.warn('[mailer] sendInquiryNotificationEmail failed:', msg);
    return {
      configured: true,
      sent: false,
      recipient,
      error: msg,
    };
  }
}

export async function sendTestNotificationEmail(
  settings: CompanySettings
): Promise<{ ok: boolean; recipient: string; message: string }> {
  const recipient = sanitizeHeaderValue(settings.email);
  const cfg = resolveSmtpConfig();

  if (!cfg) {
    const diag = getMailerDiagnostics();
    return {
      ok: false,
      recipient,
      message: diag.message,
    };
  }

  const brand = sanitizeHeaderValue(settings.brand_name || 'Matrix Karya Konstruksi');

  try {
    const transporter = createTransport(cfg);
    await transporter.sendMail({
      from: `"${brand} Web" <${cfg.from}>`,
      to: recipient,
      subject: sanitizeHeaderValue(`[Uji Email] Notifikasi Penawaran — ${brand}`),
      text: `Ini adalah email pengujian dari Panel Admin CMS ${brand}.\nPengiriman notifikasi penawaran masuk ke ${recipient} berhasil dikonfigurasi melalui ${cfg.host}:${cfg.port} (SMTP_SECURE=${cfg.secure}).`,
    });
    return {
      ok: true,
      recipient,
      message: `Email uji berhasil dikirim ke ${recipient}. Periksa kotak masuk atau folder Spam Anda.`,
    };
  } catch (err) {
    const msg = formatSmtpError(err, cfg);
    console.warn('[mailer] sendTestNotificationEmail failed:', msg);
    return {
      ok: false,
      recipient,
      message: `Gagal mengirim email uji: ${msg}`,
    };
  }
}

export async function sendEstimateLeadNotificationEmail(
  lead: {
    visitor_name: string;
    visitor_email: string;
    visitor_phone: string;
    service_type: string;
    spec_tier: string;
    area_m2: number;
    estimated_budget: string;
    duration_months: number;
    pages_viewed: string[];
  },
  settings: CompanySettings
): Promise<EmailDispatchResult> {
  const recipient = sanitizeHeaderValue(settings.email);
  const cfg = resolveSmtpConfig();

  if (!cfg) {
    const diag = getMailerDiagnostics();
    return {
      configured: false,
      sent: false,
      recipient,
      error: diag.message,
    };
  }

  const brand = sanitizeHeaderValue(settings.brand_name || 'Matrix Karya Konstruksi');
  const requesterName = sanitizeHeaderValue(lead.visitor_name);
  const requesterEmail = sanitizeHeaderValue(lead.visitor_email);
  const subject = sanitizeHeaderValue(
    `[Prospek Estimasi RAB] ${lead.service_type} (${lead.area_m2.toLocaleString('id-ID')} m²) — ${requesterName}`
  );
  const pagesList = lead.pages_viewed.length > 0 ? lead.pages_viewed.join(' · ') : 'Estimasi Biaya';

  const textBody = [
    `Prospek Baru dari Kalkulator Estimasi Biaya`,
    `==========================================`,
    `Nama Pengunjung : ${lead.visitor_name}`,
    `Email           : ${lead.visitor_email}`,
    `Telepon / WA    : ${lead.visitor_phone || '-'}`,
    `Jenis Bangunan  : ${lead.service_type}`,
    `Spesifikasi     : ${lead.spec_tier}`,
    `Luas Bangunan   : ${lead.area_m2.toLocaleString('id-ID')} m²`,
    `Estimasi Biaya  : ${lead.estimated_budget}`,
    `Estimasi Durasi : ±${lead.duration_months} bulan`,
    `Halaman Dilihat : ${pagesList}`,
    ``,
    `Pengunjung telah menyetujui untuk dihubungi tim ${brand}. Klik Balas (Reply) untuk mengirim penawaran.`,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; max-width: 640px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
      <div style="background: #000080; color: #ffffff; padding: 20px 24px;">
        <p style="margin: 0; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: #f5b971;">Prospek Kalkulator Estimasi RAB</p>
        <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 600;">${escapeHtml(lead.visitor_name)} — ${escapeHtml(brand)}</h1>
      </div>
      <div style="padding: 24px; background: #ffffff;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 8px 0; color: #475569; width: 165px;">Nama Pengunjung</td><td style="padding: 8px 0; font-weight: 600;">${escapeHtml(lead.visitor_name)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Email Pengunjung</td><td style="padding: 8px 0; font-weight: 600;"><a href="mailto:${escapeHtml(lead.visitor_email)}">${escapeHtml(lead.visitor_email)}</a></td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">No. WhatsApp / Telp</td><td style="padding: 8px 0;">${escapeHtml(lead.visitor_phone || '-')}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Jenis Bangunan</td><td style="padding: 8px 0; font-weight: 600;">${escapeHtml(lead.service_type)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Tingkat Spesifikasi</td><td style="padding: 8px 0;">${escapeHtml(lead.spec_tier)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Estimasi Luas</td><td style="padding: 8px 0;">${escapeHtml(lead.area_m2.toLocaleString('id-ID'))} m²</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Kisaran Biaya</td><td style="padding: 8px 0; font-weight: 600;">${escapeHtml(lead.estimated_budget)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Estimasi Durasi</td><td style="padding: 8px 0;">±${escapeHtml(String(lead.duration_months))} bulan</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Riwayat Halaman</td><td style="padding: 8px 0; color: #334155;">${escapeHtml(pagesList)}</td></tr>
        </table>
        <div style="margin-top: 20px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #475569;">
          <a href="mailto:${escapeHtml(lead.visitor_email)}?subject=${encodeURIComponent(`Estimasi RAB ${lead.service_type} - ${brand}`)}" style="display: inline-block; padding: 10px 16px; background: #1d4ed8; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600;">Tawarkan Penawaran ke ${escapeHtml(lead.visitor_email)}</a>
        </div>
      </div>
    </div>
  `;

  const safeDisplayFrom = sanitizeDisplayName(`${requesterName} (${requesterEmail}) via ${brand}`);
  const safeReplyName = sanitizeDisplayName(requesterName);

  try {
    const transporter = createTransport(cfg);
    await transporter.sendMail({
      from: `"${safeDisplayFrom}" <${cfg.from}>`,
      to: recipient,
      replyTo: `"${safeReplyName}" <${requesterEmail}>`,
      subject,
      text: textBody,
      html: htmlBody,
    });
    return {
      configured: true,
      sent: true,
      recipient,
    };
  } catch (err) {
    const msg = formatSmtpError(err, cfg);
    console.warn('[mailer] sendEstimateLeadNotificationEmail failed:', msg);
    return {
      configured: true,
      sent: false,
      recipient,
      error: msg,
    };
  }
}

export async function sendSurveyNotificationEmail(
  booking: SurveyBookingItem,
  settings: CompanySettings
): Promise<EmailDispatchResult> {
  const recipient = sanitizeHeaderValue(settings.email);
  const cfg = resolveSmtpConfig();

  if (!cfg) {
    const diag = getMailerDiagnostics();
    return {
      configured: false,
      sent: false,
      recipient,
      error: diag.message,
    };
  }

  const refCode = `#SRV-${String(booking.id).padStart(4, '0')}`;
  const brand = sanitizeHeaderValue(settings.brand_name || 'Matrix Karya Konstruksi');
  const requesterName = sanitizeHeaderValue(booking.full_name);
  const requesterEmail = sanitizeHeaderValue(booking.email);
  const subject = sanitizeHeaderValue(
    `[Jadwal Survei ${refCode}] ${booking.survey_date} (${booking.time_slot}) — ${requesterName}`
  );

  const textBody = [
    `Permintaan Jadwal Survei Lokasi (${refCode})`,
    `==========================================`,
    `Tanggal Survei : ${booking.survey_date}`,
    `Sesi Waktu     : ${booking.time_slot}`,
    `Nama Pemohon   : ${booking.full_name}`,
    `Perusahaan     : ${booking.company_name || '-'}`,
    `Email          : ${booking.email}`,
    `Telepon / WA   : ${booking.phone}`,
    `Jenis Layanan  : ${booking.service_type}`,
    `Lokasi Proyek  : ${booking.project_location}`,
    `Catatan Lahan  : ${booking.notes || '-'}`,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; max-width: 640px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
      <div style="background: #12343b; color: #ffffff; padding: 20px 24px;">
        <p style="margin: 0; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: #f5b971;">Permintaan Jadwal Survei Lokasi</p>
        <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 600;">${escapeHtml(refCode)} · ${escapeHtml(booking.survey_date)} (${escapeHtml(booking.time_slot)})</h1>
      </div>
      <div style="padding: 24px; background: #ffffff;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 8px 0; color: #475569; width: 160px;">Nama Pemohon</td><td style="padding: 8px 0; font-weight: 600;">${escapeHtml(booking.full_name)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Perusahaan</td><td style="padding: 8px 0;">${escapeHtml(booking.company_name || '-')}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Email</td><td style="padding: 8px 0;"><a href="mailto:${escapeHtml(booking.email)}">${escapeHtml(booking.email)}</a></td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Telepon / WA</td><td style="padding: 8px 0;">${escapeHtml(booking.phone)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Layanan</td><td style="padding: 8px 0; font-weight: 600;">${escapeHtml(booking.service_type)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Lokasi Survei</td><td style="padding: 8px 0;">${escapeHtml(booking.project_location)}</td></tr>
          <tr><td style="padding: 8px 0; color: #475569;">Catatan Lahan</td><td style="padding: 8px 0;">${escapeHtml(booking.notes || '-')}</td></tr>
        </table>
      </div>
    </div>
  `;

  const safeDisplayFrom = sanitizeDisplayName(`${requesterName} (${requesterEmail}) via ${brand}`);
  const safeReplyName = sanitizeDisplayName(requesterName);

  try {
    const transporter = createTransport(cfg);
    await transporter.sendMail({
      from: `"${safeDisplayFrom}" <${cfg.from}>`,
      to: recipient,
      replyTo: `"${safeReplyName}" <${requesterEmail}>`,
      subject,
      text: textBody,
      html: htmlBody,
    });
    return { configured: true, sent: true, recipient };
  } catch (err) {
    const msg = formatSmtpError(err, cfg);
    console.warn('[mailer] sendSurveyNotificationEmail failed:', msg);
    return { configured: true, sent: false, recipient, error: msg };
  }
}


