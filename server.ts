import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  applyDefaultContactMigration,
  attachVisitorLead,
  createArticle,
  createInquiry,
  createProject,
  createService,
  deleteArticle,
  deleteInquiry,
  deleteProject,
  deleteService,
  deleteVisitorSession,
  getCompanySettings,
  getDbMode,
  getMysqlPasswordFromEnv,
  getPool,
  getPublicBundle,
  getStoredAdminPasswordHash,
  getVisitorStorageStatus,
  isMysqlConfigured,
  listArticles,
  listInquiries,
  listProjects,
  listServices,
  listTestimonials,
  listVisitorSessions,
  saveAdminPasswordHashOnce,
  testMysqlConnection,
  trackVisitorSession,
  updateArticle,
  updateCompanySettings,
  updateInquiry,
  updateProject,
  updateService,
  updateVisitorSessionFollowUp,
} from './server/db.ts';
import {
  addAdminAuditLog,
  buildAnalyticsOverview,
  createAdminUser,
  createSurveyBooking,
  deleteAdminUser,
  deleteMediaFile,
  deleteSurveyBooking,
  findAdminUserByUsername,
  getEstimatorConfig,
  getMediaFileBlob,
  getOfferTemplates,
  getTrustData,
  getWorkflowFaq,
  listAdminAuditLogs,
  listAdminUsers,
  listMediaFiles,
  listSurveyBookings,
  saveEstimatorConfig,
  saveMediaFile,
  saveOfferTemplates,
  saveTrustData,
  saveWorkflowFaq,
  touchAdminUserLogin,
  updateAdminUser,
  updateSurveyBooking,
} from './server/extensions.ts';
import {
  getMailerDiagnostics,
  sendEstimateLeadNotificationEmail,
  sendInquiryNotificationEmail,
  sendSurveyNotificationEmail,
  sendTestNotificationEmail,
  setSmtpConnectionOverride,
} from './server/mailer.ts';
import { generateCompanyProfilePdf } from './server/pdfProfile.ts';
import type { AdminRole } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IS_VERCEL = Boolean(process.env.VERCEL);
const UPLOADS_DIR = IS_VERCEL
  ? '/tmp/jpu-uploads'
  : path.resolve(__dirname, 'public', 'uploads');
try {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
} catch (err) {
  console.warn('[server] Tidak dapat membuat folder uploads:', (err as Error).message);
}

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// ============================================================================
// Secure Password Hashing & Multi-Role Session Store
// ============================================================================

interface AdminSession {
  expiresAt: number;
  role: AdminRole;
  displayName: string;
  username: string;
}

interface AuthenticatedRequest extends Request {
  adminUser?: AdminSession;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const revokedTokens = new Map<string, number>();

function getSessionSecret(): string {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const passcode = process.env.ADMIN_PASSCODE?.trim();
  if (passcode) {
    return crypto.createHash('sha256').update(`jpu-session:${passcode}`).digest('hex');
  }
  const mysqlPass = getMysqlPasswordFromEnv().trim();
  if (mysqlPass) {
    return crypto.createHash('sha256').update(`jpu-session-db:${mysqlPass}`).digest('hex');
  }
  return EPHEMERAL_SESSION_SECRET;
}

function signSessionPayload(payloadB64: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvPasscode(input: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

function createSessionToken(identity: Omit<AdminSession, 'expiresAt'>): string {
  const payload: AdminSession & { jti: string } = {
    ...identity,
    expiresAt: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomUUID(),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signSessionPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 16 ? token : null;
}

function getValidSession(token: string | null): AdminSession | null {
  if (!token) return null;
  const expRevoked = revokedTokens.get(token);
  if (expRevoked !== undefined) {
    if (expRevoked < Date.now()) {
      revokedTokens.delete(token);
    }
    return null;
  }
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payloadB64 || !sig) return null;
  const expectedSig = signSessionPayload(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Partial<AdminSession>;
    if (
      !parsed ||
      typeof parsed.expiresAt !== 'number' ||
      parsed.expiresAt < Date.now() ||
      !parsed.role ||
      !parsed.displayName ||
      !parsed.username
    ) {
      return null;
    }
    return {
      expiresAt: parsed.expiresAt,
      role: parsed.role,
      displayName: parsed.displayName,
      username: parsed.username,
    };
  } catch {
    return null;
  }
}

function revokeSessionToken(token: string): void {
  const session = getValidSession(token);
  if (session) {
    revokedTokens.set(token, session.expiresAt);
  }
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const session = getValidSession(extractBearerToken(req));
  if (!session) {
    res.status(401).json({ error: 'Sesi admin tidak valid atau sudah berakhir. Silakan masuk kembali.' });
    return;
  }
  req.adminUser = session;
  next();
}

function requireRole(...allowedRoles: AdminRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.adminUser || !allowedRoles.includes(req.adminUser.role)) {
      res.status(403).json({
        error: 'Akses ditolak. Peran akun Anda tidak memiliki izin untuk tindakan ini.',
      });
      return;
    }
    next();
  };
}

setInterval(() => {
  const now = Date.now();
  for (const [token, expiresAt] of revokedTokens.entries()) {
    if (expiresAt < now) revokedTokens.delete(token);
  }
}, 1000 * 60 * 15).unref();

// ============================================================================
// Validation Schemas
// ============================================================================

const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith('/') && !val.startsWith('//')) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL gambar harus diawali dengan /, http://, atau https://' }
  );

const settingsSchema = z.object({
  brand_name: z.string().trim().min(2).max(120),
  legal_name: z.string().trim().min(2).max(180),
  hero_badge: z.string().trim().max(120),
  hero_headline: z.string().trim().min(8).max(220),
  hero_subheadline: z.string().trim().min(10).max(600),
  hero_image_url: safeUrlSchema,
  logo_url: safeUrlSchema.optional().default('/api/media/logo-matrix-karya-konstruksi.jpg'),
  kpi_projects: z.string().trim().min(1).max(40),
  kpi_projects_label: z.string().trim().min(1).max(80),
  kpi_years: z.string().trim().min(1).max(40),
  kpi_years_label: z.string().trim().min(1).max(80),
  kpi_ontime: z.string().trim().min(1).max(40),
  kpi_ontime_label: z.string().trim().min(1).max(80),
  kpi_cert: z.string().trim().min(1).max(40),
  kpi_cert_label: z.string().trim().min(1).max(80),
  about_summary: z.string().trim().min(10).max(1000),
  phone: z.string().trim().max(60),
  whatsapp: z.string().trim().max(40),
  email: z.string().trim().email().max(160),
  address: z.string().trim().max(300),
  office_hours: z.string().trim().max(120),
});

const progressPhotoSchema = z.object({
  stage: z.string().trim().min(1).max(80),
  caption: z.string().trim().max(220),
  image_url: safeUrlSchema.refine((u) => u.length > 0, { message: 'URL foto progres wajib diisi' }),
});

const projectSchema = z.object({
  title: z.string().trim().min(3).max(180),
  category: z.enum(['Komersial', 'Industri', 'Hunian', 'Infrastruktur']),
  location: z.string().trim().min(2).max(140),
  year: z.coerce.number().int().min(1990).max(2050),
  area_m2: z.coerce.number().int().min(0).max(10000000),
  client_name: z.string().trim().max(160),
  budget_label: z.string().trim().max(80),
  duration_months: z.coerce.number().int().min(1).max(120),
  status: z.enum(['Selesai', 'Berjalan', 'Perencanaan']),
  progress_pct: z.coerce.number().int().min(0).max(100),
  summary: z.string().trim().min(10).max(800),
  scope_notes: z.string().trim().max(1200),
  image_url: safeUrlSchema,
  before_image_url: safeUrlSchema.optional().default(''),
  progress_gallery: z.array(progressPhotoSchema).max(8).optional().default([]),
  is_featured: z.boolean(),
});

const serviceSchema = z.object({
  code: z.string().trim().min(1).max(16),
  title: z.string().trim().min(3).max(140),
  short_desc: z.string().trim().min(10).max(280),
  full_desc: z.string().trim().min(10).max(1200),
  deliverables: z.array(z.string().trim().min(1).max(180)).max(12),
  image_url: safeUrlSchema,
  sort_order: z.coerce.number().int().min(0).max(999),
  is_active: z.boolean(),
});

const articleSchema = z.object({
  title: z.string().trim().min(5).max(200),
  category: z.string().trim().min(2).max(80),
  excerpt: z.string().trim().min(10).max(320),
  body: z.string().trim().min(20).max(8000),
  read_minutes: z.coerce.number().int().min(1).max(60),
  author_name: z.string().trim().min(2).max(120),
  published_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  is_published: z.boolean(),
});

const inquiryCreateSchema = z.object({
  full_name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(140),
  company_name: z.string().trim().max(160).optional().default(''),
  email: z.string().trim().email('Format email tidak valid').max(180),
  phone: z
    .string()
    .trim()
    .min(8, 'Nomor telepon/WhatsApp minimal 8 digit')
    .max(40)
    .regex(/^[0-9+\-\s()]+$/, 'Format nomor telepon tidak valid'),
  service_type: z.string().trim().min(2).max(140),
  project_location: z.string().trim().min(2, 'Lokasi proyek wajib diisi').max(160),
  area_m2: z
    .union([z.coerce.number().int().min(1).max(10000000), z.literal(''), z.null(), z.undefined()])
    .transform((v) => (v === '' || v === undefined || v === null ? null : Number(v))),
  estimated_budget: z.string().trim().max(120).optional().default(''),
  message: z.string().trim().min(10, 'Mohon jelaskan kebutuhan proyek minimal 10 karakter').max(2000),
  session_key: z
    .string()
    .trim()
    .max(64)
    .regex(/^[a-zA-Z0-9_-]*$/)
    .optional()
    .default(''),
  pages_viewed: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
});

const inquiryUpdateSchema = z.object({
  status: z.enum(['Baru', 'Disurvei', 'Penawaran Dikirim', 'Disetujui', 'Arsip']),
  internal_notes: z.string().trim().max(2000).optional().default(''),
});

const surveyCreateSchema = z.object({
  full_name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(140),
  company_name: z.string().trim().max(160).optional().default(''),
  email: z.string().trim().email('Format email tidak valid').max(180),
  phone: z
    .string()
    .trim()
    .min(8, 'Nomor telepon/WhatsApp minimal 8 digit')
    .max(40)
    .regex(/^[0-9+\-\s()]+$/, 'Format nomor telepon tidak valid'),
  service_type: z.string().trim().min(2).max(140),
  project_location: z.string().trim().min(3, 'Alamat lokasi survei wajib diisi').max(220),
  survey_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pilih tanggal survei yang valid'),
  time_slot: z.string().trim().min(3).max(60),
  notes: z.string().trim().max(1500).optional().default(''),
  session_key: z
    .string()
    .trim()
    .max(64)
    .regex(/^[a-zA-Z0-9_-]*$/)
    .optional()
    .default(''),
  pages_viewed: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
});

const surveyUpdateSchema = z.object({
  status: z.enum(['Menunggu Konfirmasi', 'Terjadwal', 'Selesai', 'Dibatalkan']),
  internal_notes: z.string().trim().max(2000).optional().default(''),
});

const profileDownloadLeadSchema = z.object({
  visitor_name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(140),
  visitor_email: z.string().trim().email('Format email tidak valid').max(180),
  visitor_phone: z.string().trim().max(40).optional().default(''),
  company_name: z.string().trim().max(140).optional().default(''),
  session_key: z
    .string()
    .trim()
    .max(64)
    .regex(/^[a-zA-Z0-9_-]*$/)
    .optional()
    .default(''),
  pages_viewed: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
  marketing_consent: z.literal(true, {
    message: 'Centang persetujuan untuk mengunduh Company Profile resmi.',
  }),
});

const authPasswordSchema = z.object({
  password: z.string().min(6, 'Password minimal 6 karakter').max(128),
});

const smtpConfigSchema = z.object({
  host: z
    .string()
    .trim()
    .min(3, 'SMTP_HOST minimal 3 karakter.')
    .max(255, 'SMTP_HOST terlalu panjang.')
    .regex(/^[a-zA-Z0-9.-]+$/, 'Format SMTP_HOST hanya boleh berisi huruf, angka, titik, dan tanda hubung.'),
  port: z.coerce
    .number()
    .int('SMTP_PORT harus berupa bilangan bulat.')
    .min(1, 'SMTP_PORT minimal 1.')
    .max(65535, 'SMTP_PORT maksimal 65535.'),
  secure: z.boolean(),
});

const visitorTrackSchema = z.object({
  session_key: z
    .string()
    .trim()
    .min(8)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/),
  pages_viewed: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  referrer: z.string().trim().max(240).optional().default(''),
});

const estimateLeadSchema = z.object({
  session_key: z
    .string()
    .trim()
    .min(8)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/),
  visitor_name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(140),
  visitor_email: z.string().trim().email('Format alamat email tidak valid').max(180),
  visitor_phone: z
    .string()
    .trim()
    .max(40)
    .refine((v) => !v || /^[0-9+\-\s()]{8,40}$/.test(v), 'Format nomor telepon/WA tidak valid')
    .optional()
    .default(''),
  service_type: z.string().trim().min(2).max(140),
  spec_tier: z.string().trim().min(2).max(60),
  area_m2: z.coerce.number().int().min(10).max(500000),
  estimated_budget: z.string().trim().min(3).max(120),
  duration_months: z.coerce.number().int().min(1).max(120),
  pages_viewed: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
  referrer: z.string().trim().max(240).optional().default(''),
  marketing_consent: z.literal(true, {
    message: 'Centang persetujuan agar tim kami dapat mengirimkan penawaran.',
  }),
});

const visitorFollowUpSchema = z.object({
  follow_up_status: z.enum(['Belum Dihubungi', 'Sudah Dihubungi', 'Tertarik', 'Selesai']),
  notes: z.string().trim().max(2000).optional().default(''),
});

const estimatorConfigSchema = z.object({
  regionNote: z.string().trim().min(5).max(400),
  buildingTypes: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        label: z.string().trim().min(2).max(60),
        service: z.string().trim().min(2).max(140),
        baseMin: z.coerce.number().int().min(100000).max(100000000),
        baseMax: z.coerce.number().int().min(100000).max(100000000),
      })
    )
    .min(1)
    .max(10),
  specTiers: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        label: z.string().trim().min(2).max(40),
        multiplier: z.coerce.number().min(0.5).max(5),
        desc: z.string().trim().min(4).max(200),
      })
    )
    .min(1)
    .max(6),
});

const trustDataSchema = z.object({
  certifications: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        code: z.string().trim().min(1).max(40),
        title: z.string().trim().min(3).max(180),
        issuer: z.string().trim().min(2).max(120),
        validity: z.string().trim().min(2).max(80),
      })
    )
    .max(12),
  clients: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        name: z.string().trim().min(2).max(140),
        sector: z.string().trim().min(2).max(100),
      })
    )
    .max(20),
});

const workflowFaqSchema = z.object({
  workflowSteps: z
    .array(
      z.object({
        step: z.string().trim().min(1).max(8),
        title: z.string().trim().min(3).max(120),
        desc: z.string().trim().min(8).max(400),
      })
    )
    .min(1)
    .max(8),
  faqs: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        question: z.string().trim().min(5).max(240),
        answer: z.string().trim().min(10).max(1200),
      })
    )
    .max(20),
});

const offerTemplatesSchema = z.object({
  emailSubject: z.string().trim().min(3).max(220),
  emailBody: z.string().trim().min(10).max(3000),
  whatsappBody: z.string().trim().min(10).max(1500),
});

const adminUserCreateSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter')
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh berisi huruf, angka, titik, dan garis bawah'),
  display_name: z.string().trim().min(2, 'Nama tampilan minimal 2 karakter').max(120),
  role: z.enum(['super_admin', 'marketing', 'editor']),
  password: z.string().min(8, 'Password staf minimal 8 karakter').max(128),
  is_active: z.boolean().default(true),
});

const adminUserUpdateSchema = z.object({
  display_name: z.string().trim().min(2).max(120),
  role: z.enum(['super_admin', 'marketing', 'editor']),
  is_active: z.boolean(),
  password: z.string().max(128).optional().default(''),
});

const uploadImageSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  dataUrl: z.string().min(30).max(6 * 1024 * 1024),
});

function detectDeviceType(userAgent: string | undefined): 'Desktop' | 'Mobile' | 'Tablet' {
  const ua = (userAgent || '').toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) return 'Tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

function sanitizeReferrerHost(rawReferrer: string): string {
  const trimmed = rawReferrer.trim();
  if (!trimmed) return 'Langsung';
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.hostname.slice(0, 120) || 'Langsung';
    }
  } catch {
    return trimmed.slice(0, 120) || 'Langsung';
  }
  return 'Langsung';
}

function parseIdParam(req: Request): number | null {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}

function detectImageExtensionFromMagicBytes(buf: Buffer): '.jpg' | '.png' | '.webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return '.png';
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  return null;
}

function extToImageMime(ext: '.jpg' | '.png' | '.webp'): 'image/jpeg' | 'image/png' | 'image/webp' {
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

const SAFE_MEDIA_NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,115}\.(jpg|jpeg|png|webp)$/i;
const ALLOWED_SERVED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function isSafeMediaFilename(raw: string): boolean {
  if (!raw || raw.includes('..') || raw.includes('/') || raw.includes('\\')) return false;
  return SAFE_MEDIA_NAME_RE.test(raw);
}

// ============================================================================
// Express App Setup
// ============================================================================

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
  if (req.path === '/api/admin/upload') {
    express.json({ limit: '6mb' })(req, res, next);
    return;
  }
  express.json({ limit: '1mb' })(req, res, next);
});

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    maxAge: '7d',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

async function serveStoredMedia(req: Request, res: Response): Promise<void> {
  const fileName = String(req.params.name || '').trim();
  if (!isSafeMediaFilename(fileName)) {
    res.status(404).end();
    return;
  }
  try {
    const file = await getMediaFileBlob(fileName, getPool, isMysqlConfigured);
    if (!file) {
      res.status(404).end();
      return;
    }
    const safeMime = ALLOWED_SERVED_MIMES.has(file.mimeType) ? file.mimeType : 'image/jpeg';
    res.setHeader('Content-Type', safeMime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(file.dataBlob);
  } catch (err) {
    console.error('[media] Failed to serve image:', (err as Error).message);
    res.status(500).end();
  }
}

app.get('/api/media/:name', serveStoredMedia);
app.get('/uploads/:name', serveStoredMedia);

const submitTimestamps = new Map<string, number[]>();
function limitInquirySubmit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const windowMs = 1000 * 60 * 10;
  const recent = (submitTimestamps.get(ip) || []).filter((t) => now - t < windowMs);
  if (recent.length >= 15) {
    res.status(429).json({ error: 'Terlalu banyak permintaan dalam waktu singkat. Coba lagi beberapa menit lagi.' });
    return;
  }
  recent.push(now);
  submitTimestamps.set(ip, recent);
  next();
}

const trackTimestamps = new Map<string, number[]>();
function limitVisitorTrack(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const windowMs = 1000 * 60;
  const recent = (trackTimestamps.get(ip) || []).filter((t) => now - t < windowMs);
  if (recent.length >= 60) {
    res.status(204).end();
    return;
  }
  recent.push(now);
  trackTimestamps.set(ip, recent);
  next();
}

// ============================================================================
// Public API Routes
// ============================================================================

app.get('/api/health', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  if (req.query.check === 'db' || req.query.db === '1') {
    try {
      const db = await testMysqlConnection();
      res.json({
        ok: db.connected,
        mode: db.mode,
        configured: db.configured,
        connected: db.connected,
        latencyMs: db.latencyMs,
        message: db.message,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        mode: getDbMode(),
        configured: isMysqlConfigured(),
        connected: false,
        message: (err as Error).message || 'Gagal menguji koneksi database.',
      });
    }
    return;
  }
  res.json({ ok: true, mode: getDbMode(), configured: isMysqlConfigured() });
});

app.get('/api/bootstrap', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  try {
    res.json(await getPublicBundle());
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Terjadi kesalahan server.' });
  }
});

app.get('/api/settings', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(await getCompanySettings());
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat pengaturan.' });
  }
});

app.get('/api/services', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(await listServices(false));
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat layanan.' });
  }
});

app.get('/api/projects', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const allowed = ['Semua', 'Komersial', 'Industri', 'Hunian', 'Infrastruktur'];
    const safeCategory = category && allowed.includes(category) ? category : undefined;
    res.json(await listProjects(safeCategory));
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat proyek.' });
  }
});

app.get('/api/testimonials', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(await listTestimonials());
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat testimoni.' });
  }
});

app.get('/api/articles', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(await listArticles(false));
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat artikel.' });
  }
});

app.get('/api/company-profile.pdf', async (_req, res) => {
  try {
    const [settings, services, projects, trustData] = await Promise.all([
      getCompanySettings(),
      listServices(false),
      listProjects(),
      getTrustData(getPool, isMysqlConfigured),
    ]);
    const pdfBuf = await generateCompanyProfilePdf({ settings, services, projects, trustData });
    const safeSlug = (settings.brand_name || 'matrix-karya-konstruksi').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="company-profile-${safeSlug}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(pdfBuf);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal membuat PDF Company Profile.' });
  }
});

app.post('/api/company-profile/request', limitInquirySubmit, async (req, res) => {
  const parsed = profileDownloadLeadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Mohon lengkapi nama dan email Anda.',
    });
    return;
  }
  try {
    const d = parsed.data;
    if (d.session_key) {
      await attachVisitorLead({
        session_key: d.session_key,
        visitor_name: d.visitor_name,
        visitor_email: d.visitor_email,
        visitor_phone: d.visitor_phone,
        lead_source: 'Unduh Company Profile PDF',
        interest_summary: d.company_name
          ? `Company Profile PDF · ${d.company_name}`
          : 'Company Profile PDF',
        marketing_consent: true,
        pages_viewed: d.pages_viewed.length > 0 ? d.pages_viewed : ['Beranda', 'Company Profile'],
        device_type: detectDeviceType(req.headers['user-agent']),
        referrer: sanitizeReferrerHost(String(req.headers.referer || '')),
      }).catch(() => {});
    }
    res.json({ ok: true, downloadUrl: '/api/company-profile.pdf' });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memproses permintaan unduhan.' });
  }
});

app.post('/api/visitors/track', limitVisitorTrack, async (req, res) => {
  const parsed = visitorTrackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false });
    return;
  }
  try {
    await trackVisitorSession({
      session_key: parsed.data.session_key,
      pages_viewed: parsed.data.pages_viewed,
      device_type: detectDeviceType(req.headers['user-agent']),
      referrer: sanitizeReferrerHost(parsed.data.referrer),
    });
    res.status(204).end();
  } catch {
    res.status(204).end();
  }
});

app.post('/api/visitors/capture-estimate', limitInquirySubmit, async (req, res) => {
  const parsed = estimateLeadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Mohon periksa kembali data estimasi Anda.',
    });
    return;
  }
  try {
    const d = parsed.data;
    const interestSummary = `${d.service_type} · ${d.area_m2.toLocaleString('id-ID')} m² · ${d.spec_tier} · ${d.estimated_budget}`;
    await attachVisitorLead({
      session_key: d.session_key,
      visitor_name: d.visitor_name,
      visitor_email: d.visitor_email,
      visitor_phone: d.visitor_phone,
      lead_source: 'Simpan Estimasi RAB',
      interest_summary: interestSummary,
      marketing_consent: true,
      pages_viewed: d.pages_viewed.length > 0 ? d.pages_viewed : ['Estimasi Biaya'],
      device_type: detectDeviceType(req.headers['user-agent']),
      referrer: sanitizeReferrerHost(d.referrer),
    });

    const settings = await getCompanySettings();
    const emailResult = await sendEstimateLeadNotificationEmail(
      {
        visitor_name: d.visitor_name,
        visitor_email: d.visitor_email,
        visitor_phone: d.visitor_phone,
        service_type: d.service_type,
        spec_tier: d.spec_tier,
        area_m2: d.area_m2,
        estimated_budget: d.estimated_budget,
        duration_months: d.duration_months,
        pages_viewed: d.pages_viewed,
      },
      settings
    );

    res.status(201).json({
      ok: true,
      emailSent: emailResult.sent,
      recipientEmail: emailResult.recipient,
      message: 'Rincian estimasi biaya berhasil disimpan ke sistem kami.',
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal menyimpan rincian estimasi.' });
  }
});

app.post('/api/surveys', limitInquirySubmit, async (req, res) => {
  const parsed = surveyCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Mohon periksa kembali jadwal survei Anda.',
    });
    return;
  }
  try {
    const { session_key, pages_viewed, ...surveyInput } = parsed.data;
    const created = await createSurveyBooking(surveyInput, getPool, isMysqlConfigured);
    if (session_key) {
      attachVisitorLead({
        session_key,
        visitor_name: surveyInput.full_name,
        visitor_email: surveyInput.email,
        visitor_phone: surveyInput.phone,
        lead_source: 'Booking Survei Lokasi',
        interest_summary: `${surveyInput.service_type} · Survei ${surveyInput.survey_date} (${surveyInput.time_slot})`,
        marketing_consent: true,
        pages_viewed,
        device_type: detectDeviceType(req.headers['user-agent']),
        referrer: sanitizeReferrerHost(String(req.headers.referer || '')),
      }).catch(() => {});
    }
    const settings = await getCompanySettings();
    const emailResult = await sendSurveyNotificationEmail(created, settings);
    res.status(201).json({
      id: created.id,
      booking: created,
      emailSent: emailResult.sent,
      recipientEmail: emailResult.recipient,
      message: emailResult.sent
        ? 'Jadwal survei lokasi berhasil diajukan dan dikirim ke email perusahaan.'
        : 'Jadwal survei lokasi berhasil tercatat ke sistem.',
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal mengajukan jadwal survei.' });
  }
});

app.post('/api/inquiries', limitInquirySubmit, async (req, res) => {
  const parsed = inquiryCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Mohon periksa kembali isian formulir.',
    });
    return;
  }
  try {
    const { session_key, pages_viewed, ...inquiryInput } = parsed.data;
    const created = await createInquiry(inquiryInput);
    if (session_key) {
      const summary = `${inquiryInput.service_type}${inquiryInput.area_m2 ? ` · ${inquiryInput.area_m2.toLocaleString('id-ID')} m²` : ''}${inquiryInput.estimated_budget ? ` · ${inquiryInput.estimated_budget}` : ''}`;
      attachVisitorLead({
        session_key,
        visitor_name: inquiryInput.full_name,
        visitor_email: inquiryInput.email,
        visitor_phone: inquiryInput.phone,
        lead_source: 'Permintaan Penawaran',
        interest_summary: summary,
        marketing_consent: true,
        pages_viewed,
        device_type: detectDeviceType(req.headers['user-agent']),
        referrer: sanitizeReferrerHost(String(req.headers.referer || '')),
      }).catch(() => {});
    }
    const settings = await getCompanySettings();
    const emailResult = await sendInquiryNotificationEmail(created, settings);
    res.status(201).json({
      id: created.id,
      message: emailResult.sent
        ? 'Permintaan penawaran berhasil disimpan dan dikirim ke email perusahaan.'
        : 'Permintaan penawaran berhasil disimpan ke sistem.',
      emailSent: emailResult.sent,
      emailConfigured: emailResult.configured,
      recipientEmail: emailResult.recipient,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal mengirim penawaran.' });
  }
});

// ============================================================================
// Admin Authentication Routes (Master + Multi-Role Staff)
// ============================================================================

app.get('/api/auth/status', async (req, res) => {
  try {
    const envPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const storedHash = envPasscodeConfigured ? '' : await getStoredAdminPasswordHash();
    const needsSetup = !envPasscodeConfigured && !storedHash;
    const session = getValidSession(extractBearerToken(req));
    res.json({
      authenticated: Boolean(session),
      needsSetup,
      envPasscodeConfigured,
      storageMode: getDbMode(),
      role: session?.role ?? null,
      displayName: session?.displayName ?? '',
      username: session?.username ?? '',
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memeriksa status admin.' });
  }
});

app.post('/api/auth/setup', async (req, res) => {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    res.status(403).json({
      error: 'ADMIN_PASSCODE sudah diatur di environment server. Silakan masuk langsung.',
    });
    return;
  }
  const parsed = authPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Password minimal 6 karakter.' });
    return;
  }
  try {
    const hashed = hashPassword(parsed.data.password);
    const saved = await saveAdminPasswordHashOnce(hashed);
    if (!saved) {
      res.status(409).json({
        error: 'Password admin sudah pernah diatur sebelumnya. Silakan gunakan halaman masuk.',
      });
      return;
    }
    const token = createSessionToken({
      role: 'super_admin',
      displayName: 'Pimpinan (Master)',
      username: 'master',
    });
    res.status(201).json({ token, role: 'super_admin', displayName: 'Pimpinan (Master)' });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal mengatur password admin.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const parsed = z
    .object({
      username: z.string().trim().max(60).optional().default(''),
      password: z.string().min(1).max(128),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Password wajib diisi.' });
    return;
  }
  try {
    const { username, password } = parsed.data;

    // 1. Staff account login when username is provided
    if (username) {
      const user = await findAdminUserByUsername(username, getPool, isMysqlConfigured);
      if (!user || !user.is_active || !verifyPasswordHash(password, user.password_hash)) {
        res.status(401).json({ error: 'Username atau password staf tidak sesuai / akun nonaktif.' });
        return;
      }
      await touchAdminUserLogin(user.id, getPool, isMysqlConfigured).catch(() => {});
      await addAdminAuditLog(
        user.display_name,
        user.role,
        'Login Panel Admin',
        `Masuk sebagai staf @${user.username}`,
        getPool,
        isMysqlConfigured
      );
      const token = createSessionToken({
        role: user.role,
        displayName: user.display_name,
        username: user.username,
      });
      res.json({ token, role: user.role, displayName: user.display_name, username: user.username });
      return;
    }

    // 2. Master Passcode login (Super Admin)
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      if (!verifyEnvPasscode(password, envPasscode)) {
        res.status(401).json({ error: 'Password admin tidak sesuai.' });
        return;
      }
      await addAdminAuditLog(
        'Pimpinan (Master)',
        'super_admin',
        'Login Master Admin',
        'Masuk menggunakan ADMIN_PASSCODE',
        getPool,
        isMysqlConfigured
      );
      const token = createSessionToken({
        role: 'super_admin',
        displayName: 'Pimpinan (Master)',
        username: 'master',
      });
      res.json({ token, role: 'super_admin', displayName: 'Pimpinan (Master)', username: 'master' });
      return;
    }

    const storedHash = await getStoredAdminPasswordHash();
    if (!storedHash) {
      res.status(409).json({ error: 'Admin belum diatur. Silakan buat password admin pertama.' });
      return;
    }
    if (!verifyPasswordHash(password, storedHash)) {
      res.status(401).json({ error: 'Password admin tidak sesuai.' });
      return;
    }
    await addAdminAuditLog(
      'Pimpinan (Master)',
      'super_admin',
      'Login Master Admin',
      'Masuk dengan password master',
      getPool,
      isMysqlConfigured
    );
    const token = createSessionToken({
      role: 'super_admin',
      displayName: 'Pimpinan (Master)',
      username: 'master',
    });
    res.json({ token, role: 'super_admin', displayName: 'Pimpinan (Master)', username: 'master' });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memproses login admin.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) revokeSessionToken(token);
  res.json({ ok: true });
});

// ============================================================================
// Protected Admin API Routes
// ============================================================================

async function listAllGalleryMedia() {
  const dbFiles = await listMediaFiles(getPool, isMysqlConfigured);
  const seenNames = new Set(dbFiles.map((f) => f.name));
  const diskFiles: typeof dbFiles = [];
  if (fs.existsSync(UPLOADS_DIR)) {
    for (const f of fs.readdirSync(UPLOADS_DIR)) {
      if (!isSafeMediaFilename(f) || seenNames.has(f)) continue;
      try {
        const resolved = path.resolve(UPLOADS_DIR, f);
        if (!resolved.startsWith(UPLOADS_DIR + path.sep)) continue;
        const stat = fs.statSync(resolved);
        const ext = path.extname(f).toLowerCase();
        const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
        diskFiles.push({
          url: `/uploads/${f}`,
          name: f,
          originalName: f,
          mimeType,
          sizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
          source: 'disk',
        });
      } catch {
        // skip unreadable files
      }
    }
  }
  return [...dbFiles, ...diskFiles.sort((a, b) => b.createdAt.localeCompare(a.createdAt))];
}

app.get('/api/admin/overview', requireAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const role = req.adminUser!.role;
    const canViewMedia = role === 'super_admin' || role === 'editor';
    let mediaError: string | null = null;
    const [
      settings,
      services,
      projects,
      articles,
      inquiries,
      visitorSessions,
      visitorStorage,
      surveyBookings,
      estimatorConfig,
      trustData,
      workflowFaq,
      offerTemplates,
      db,
      adminUsers,
      auditLogs,
      uploadedGallery,
    ] = await Promise.all([
      getCompanySettings(),
      listServices(true),
      listProjects(),
      listArticles(true),
      listInquiries(),
      listVisitorSessions(),
      getVisitorStorageStatus(),
      listSurveyBookings(getPool, isMysqlConfigured),
      getEstimatorConfig(getPool, isMysqlConfigured),
      getTrustData(getPool, isMysqlConfigured),
      getWorkflowFaq(getPool, isMysqlConfigured),
      getOfferTemplates(getPool, isMysqlConfigured),
      testMysqlConnection(),
      role === 'super_admin' ? listAdminUsers(getPool, isMysqlConfigured) : Promise.resolve([]),
      role === 'super_admin' ? listAdminAuditLogs(getPool, isMysqlConfigured) : Promise.resolve([]),
      canViewMedia
        ? listAllGalleryMedia().catch((err) => {
            mediaError = (err as Error).message || 'Gagal memuat galeri foto dari MySQL VPS.';
            console.error('[media] overview gallery load failed:', mediaError);
            return [];
          })
        : Promise.resolve([]),
    ]);

    const analytics = buildAnalyticsOverview(inquiries, visitorSessions, surveyBookings);

    res.json({
      currentUser: {
        role: req.adminUser!.role,
        displayName: req.adminUser!.displayName,
        username: req.adminUser!.username,
      },
      settings,
      services,
      projects,
      articles,
      inquiries,
      visitorSessions,
      visitorStorage,
      surveyBookings,
      estimatorConfig,
      trustData,
      workflowFaq,
      offerTemplates,
      analytics,
      adminUsers,
      auditLogs,
      uploadedGallery,
      mediaError,
      db,
      mailer: getMailerDiagnostics(),
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat data admin.' });
  }
});

// Secure Image Upload, Gallery Listing & Deletion (MySQL BLOB storage)
app.get('/api/admin/uploads', requireAdmin, requireRole('super_admin', 'editor'), async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(await listAllGalleryMedia());
  } catch (err) {
    console.error('[media] list failed:', (err as Error).message);
    res.status(500).json({ error: 'Gagal memuat daftar foto dari database MySQL.' });
  }
});

app.post(
  '/api/admin/upload',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = uploadImageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data gambar tidak valid atau melebihi batas ukuran 4 MB.' });
      return;
    }
    try {
      const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(
        parsed.data.dataUrl.trim()
      );
      if (!match) {
        res.status(400).json({ error: 'Format gambar harus JPG, PNG, atau WebP.' });
        return;
      }
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
        res.status(400).json({ error: 'Ukuran gambar maksimal 4 MB.' });
        return;
      }
      const ext = detectImageExtensionFromMagicBytes(buffer);
      if (!ext) {
        res.status(400).json({ error: 'File gambar rusak atau format tidak didukung.' });
        return;
      }
      const fileName = `jpu-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}${ext}`;
      const mimeType = extToImageMime(ext);
      const saved = await saveMediaFile(
        {
          fileName,
          originalName: parsed.data.filename,
          mimeType,
          dataBlob: buffer,
        },
        getPool,
        isMysqlConfigured
      );
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Upload Foto Media',
        `${saved.originalName} (${Math.round(saved.sizeBytes / 1024)} KB)`,
        getPool,
        isMysqlConfigured
      );
      res.status(201).json(saved);
    } catch (err) {
      console.error('[media] upload failed:', (err as Error).message);
      res.status(500).json({
        error: isMysqlConfigured()
          ? 'Gagal menyimpan foto ke database MySQL VPS. Pastikan user MySQL memiliki izin INSERT/CREATE pada tabel media_files.'
          : (err as Error).message || 'Gagal mengunggah gambar.',
      });
    }
  }
);

app.delete(
  '/api/admin/uploads/:name',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const fileName = String(req.params.name || '').trim();
    if (!isSafeMediaFilename(fileName)) {
      res.status(400).json({ error: 'Nama file foto tidak valid.' });
      return;
    }
    try {
      const deletedFromDb = await deleteMediaFile(fileName, getPool, isMysqlConfigured);
      let deletedFromDisk = false;
      const resolved = path.resolve(UPLOADS_DIR, fileName);
      if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
        deletedFromDisk = true;
      }
      if (!deletedFromDb && !deletedFromDisk) {
        res.status(404).json({ error: 'Foto tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Hapus Foto Media',
        fileName,
        getPool,
        isMysqlConfigured
      );
      res.json({ ok: true });
    } catch (err) {
      console.error('[media] delete failed:', (err as Error).message);
      res.status(500).json({ error: 'Gagal menghapus foto dari database MySQL.' });
    }
  }
);

app.get('/api/admin/db-status', requireAdmin, requireRole('super_admin'), async (_req, res) => {
  try {
    res.json(await testMysqlConnection());
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memeriksa koneksi MySQL.' });
  }
});

app.post('/api/admin/test-email', requireAdmin, requireRole('super_admin'), async (_req, res) => {
  try {
    const settings = await getCompanySettings();
    const result = await sendTestNotificationEmail(settings);
    res.json({ ...result, diagnostics: getMailerDiagnostics() });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal menguji pengiriman email.' });
  }
});

app.put('/api/admin/smtp-config', requireAdmin, requireRole('super_admin'), async (req: AuthenticatedRequest, res) => {
  const parsed = smtpConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Pengaturan SMTP_HOST, SMTP_PORT, dan SMTP_SECURE tidak valid.',
    });
    return;
  }
  const diagnostics = setSmtpConnectionOverride(parsed.data);
  await addAdminAuditLog(
    req.adminUser!.displayName,
    req.adminUser!.role,
    'Ubah Pengaturan SMTP',
    `${diagnostics.host}:${diagnostics.port}`,
    getPool,
    isMysqlConfigured
  );
  res.json({
    ok: true,
    message: `Pengaturan SMTP diperbarui (${diagnostics.host}:${diagnostics.port}, SMTP_SECURE=${String(diagnostics.secure)}).`,
    diagnostics,
  });
});

app.get('/api/admin/schema-sql', requireAdmin, requireRole('super_admin'), (_req, res) => {
  try {
    const schemaPath = path.resolve(__dirname, 'database', 'mysql_schema.sql');
    const resolved = path.resolve(schemaPath);
    const dbDir = path.resolve(__dirname, 'database');
    if (!resolved.startsWith(dbDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File skema SQL tidak ditemukan.' });
      return;
    }
    const content = fs.readFileSync(resolved, 'utf8');
    res.type('text/plain; charset=utf-8').send(content);
  } catch {
    res.status(500).json({ error: 'Gagal membaca file skema SQL.' });
  }
});

app.put('/api/admin/settings', requireAdmin, requireRole('super_admin'), async (req: AuthenticatedRequest, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data profil tidak valid.' });
    return;
  }
  try {
    const updated = await updateCompanySettings(parsed.data);
    await addAdminAuditLog(
      req.adminUser!.displayName,
      req.adminUser!.role,
      'Perbarui Profil Perusahaan',
      updated.brand_name,
      getPool,
      isMysqlConfigured
    );
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal menyimpan profil.' });
  }
});

// Dynamic Estimator Tariffs, Trust/Clients, Workflow/FAQ, Offer Templates
app.put(
  '/api/admin/estimator-config',
  requireAdmin,
  requireRole('super_admin'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = estimatorConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Tarif kalkulator tidak valid.' });
      return;
    }
    try {
      const saved = await saveEstimatorConfig(parsed.data, getPool, isMysqlConfigured);
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Ubah Tarif Kalkulator RAB',
        `${saved.buildingTypes.length} tipe bangunan`,
        getPool,
        isMysqlConfigured
      );
      res.json(saved);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menyimpan tarif kalkulator.' });
    }
  }
);

app.put(
  '/api/admin/trust-data',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = trustDataSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data legalitas/klien tidak valid.' });
      return;
    }
    try {
      const saved = await saveTrustData(parsed.data, getPool, isMysqlConfigured);
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Perbarui Legalitas & Klien',
        `${saved.certifications.length} sertifikat, ${saved.clients.length} klien`,
        getPool,
        isMysqlConfigured
      );
      res.json(saved);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menyimpan legalitas & klien.' });
    }
  }
);

app.put(
  '/api/admin/workflow-faq',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = workflowFaqSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data alur kerja/FAQ tidak valid.' });
      return;
    }
    try {
      const saved = await saveWorkflowFaq(parsed.data, getPool, isMysqlConfigured);
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Perbarui Alur Kerja & FAQ',
        `${saved.faqs.length} FAQ`,
        getPool,
        isMysqlConfigured
      );
      res.json(saved);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menyimpan alur kerja & FAQ.' });
    }
  }
);

app.put(
  '/api/admin/offer-templates',
  requireAdmin,
  requireRole('super_admin', 'marketing'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = offerTemplatesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Template penawaran tidak valid.' });
      return;
    }
    try {
      const saved = await saveOfferTemplates(parsed.data, getPool, isMysqlConfigured);
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Perbarui Template Penawaran',
        saved.emailSubject.slice(0, 80),
        getPool,
        isMysqlConfigured
      );
      res.json(saved);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menyimpan template penawaran.' });
    }
  }
);

// Projects CRUD (super_admin & editor)
app.post(
  '/api/admin/projects',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = projectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data proyek tidak valid.' });
      return;
    }
    try {
      const created = await createProject(parsed.data);
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Tambah Proyek',
        created.title,
        getPool,
        isMysqlConfigured
      );
      res.status(201).json(created);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menambah proyek.' });
    }
  }
);

app.put(
  '/api/admin/projects/:id',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID proyek tidak valid.' });
      return;
    }
    const parsed = projectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data proyek tidak valid.' });
      return;
    }
    try {
      const updated = await updateProject(id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Proyek tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Ubah Proyek',
        updated.title,
        getPool,
        isMysqlConfigured
      );
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal memperbarui proyek.' });
    }
  }
);

app.delete(
  '/api/admin/projects/:id',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID proyek tidak valid.' });
      return;
    }
    try {
      const ok = await deleteProject(id);
      if (!ok) {
        res.status(404).json({ error: 'Proyek tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Hapus Proyek',
        `ID #${id}`,
        getPool,
        isMysqlConfigured
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menghapus proyek.' });
    }
  }
);

// Services CRUD (super_admin & editor)
app.post(
  '/api/admin/services',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = serviceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data layanan tidak valid.' });
      return;
    }
    try {
      const created = await createService(parsed.data);
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Tambah Layanan',
        created.title,
        getPool,
        isMysqlConfigured
      );
      res.status(201).json(created);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menambah layanan.' });
    }
  }
);

app.put(
  '/api/admin/services/:id',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID layanan tidak valid.' });
      return;
    }
    const parsed = serviceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data layanan tidak valid.' });
      return;
    }
    try {
      const updated = await updateService(id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Layanan tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Ubah Layanan',
        updated.title,
        getPool,
        isMysqlConfigured
      );
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal memperbarui layanan.' });
    }
  }
);

app.delete(
  '/api/admin/services/:id',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID layanan tidak valid.' });
      return;
    }
    try {
      const ok = await deleteService(id);
      if (!ok) {
        res.status(404).json({ error: 'Layanan tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Hapus Layanan',
        `ID #${id}`,
        getPool,
        isMysqlConfigured
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menghapus layanan.' });
    }
  }
);

// Articles CRUD (super_admin & editor)
app.post(
  '/api/admin/articles',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = articleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data artikel tidak valid.' });
      return;
    }
    try {
      const created = await createArticle(parsed.data);
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Tambah Artikel',
        created.title,
        getPool,
        isMysqlConfigured
      );
      res.status(201).json(created);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menambah artikel.' });
    }
  }
);

app.put(
  '/api/admin/articles/:id',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID artikel tidak valid.' });
      return;
    }
    const parsed = articleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data artikel tidak valid.' });
      return;
    }
    try {
      const updated = await updateArticle(id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Artikel tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Ubah Artikel',
        updated.title,
        getPool,
        isMysqlConfigured
      );
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal memperbarui artikel.' });
    }
  }
);

app.delete(
  '/api/admin/articles/:id',
  requireAdmin,
  requireRole('super_admin', 'editor'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID artikel tidak valid.' });
      return;
    }
    try {
      const ok = await deleteArticle(id);
      if (!ok) {
        res.status(404).json({ error: 'Artikel tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Hapus Artikel',
        `ID #${id}`,
        getPool,
        isMysqlConfigured
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menghapus artikel.' });
    }
  }
);

// Inquiries Manage (super_admin & marketing)
app.patch(
  '/api/admin/inquiries/:id',
  requireAdmin,
  requireRole('super_admin', 'marketing'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID penawaran tidak valid.' });
      return;
    }
    const parsed = inquiryUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Status tidak valid.' });
      return;
    }
    try {
      const updated = await updateInquiry(id, parsed.data.status, parsed.data.internal_notes);
      if (!updated) {
        res.status(404).json({ error: 'Permintaan penawaran tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Ubah Status Penawaran',
        `#${id} -> ${parsed.data.status}`,
        getPool,
        isMysqlConfigured
      );
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal memperbarui penawaran.' });
    }
  }
);

app.post(
  '/api/admin/inquiries/:id/resend-email',
  requireAdmin,
  requireRole('super_admin', 'marketing'),
  async (req, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID penawaran tidak valid.' });
      return;
    }
    try {
      const [inquiries, settings] = await Promise.all([listInquiries(), getCompanySettings()]);
      const found = inquiries.find((item) => item.id === id);
      if (!found) {
        res.status(404).json({ error: 'Permintaan penawaran tidak ditemukan.' });
        return;
      }
      const result = await sendInquiryNotificationEmail(found, settings);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal mengirim ulang email penawaran.' });
    }
  }
);

app.delete(
  '/api/admin/inquiries/:id',
  requireAdmin,
  requireRole('super_admin', 'marketing'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID penawaran tidak valid.' });
      return;
    }
    try {
      const ok = await deleteInquiry(id);
      if (!ok) {
        res.status(404).json({ error: 'Permintaan penawaran tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Hapus Penawaran',
        `ID #${id}`,
        getPool,
        isMysqlConfigured
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menghapus penawaran.' });
    }
  }
);

// Survey Bookings Manage (super_admin & marketing)
app.patch(
  '/api/admin/surveys/:id',
  requireAdmin,
  requireRole('super_admin', 'marketing'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID jadwal survei tidak valid.' });
      return;
    }
    const parsed = surveyUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Status survei tidak valid.' });
      return;
    }
    try {
      const updated = await updateSurveyBooking(
        id,
        parsed.data.status,
        parsed.data.internal_notes,
        getPool,
        isMysqlConfigured
      );
      if (!updated) {
        res.status(404).json({ error: 'Jadwal survei tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Ubah Status Survei',
        `#${id} -> ${parsed.data.status}`,
        getPool,
        isMysqlConfigured
      );
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal memperbarui jadwal survei.' });
    }
  }
);

app.delete(
  '/api/admin/surveys/:id',
  requireAdmin,
  requireRole('super_admin', 'marketing'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID jadwal survei tidak valid.' });
      return;
    }
    try {
      const ok = await deleteSurveyBooking(id, getPool, isMysqlConfigured);
      if (!ok) {
        res.status(404).json({ error: 'Jadwal survei tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Hapus Jadwal Survei',
        `ID #${id}`,
        getPool,
        isMysqlConfigured
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menghapus jadwal survei.' });
    }
  }
);

// Visitor Sessions Manage (super_admin & marketing)
app.patch(
  '/api/admin/visitors/:id',
  requireAdmin,
  requireRole('super_admin', 'marketing'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID kunjungan tidak valid.' });
      return;
    }
    const parsed = visitorFollowUpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Status tindak lanjut tidak valid.' });
      return;
    }
    try {
      const updated = await updateVisitorSessionFollowUp(
        id,
        parsed.data.follow_up_status,
        parsed.data.notes
      );
      if (!updated) {
        res.status(404).json({ error: 'Catatan kunjungan tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Ubah Status Prospek',
        `#${id} -> ${parsed.data.follow_up_status}`,
        getPool,
        isMysqlConfigured
      );
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal memperbarui status kunjungan.' });
    }
  }
);

app.delete(
  '/api/admin/visitors/:id',
  requireAdmin,
  requireRole('super_admin', 'marketing'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID kunjungan tidak valid.' });
      return;
    }
    try {
      const ok = await deleteVisitorSession(id);
      if (!ok) {
        res.status(404).json({ error: 'Catatan kunjungan tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Hapus Catatan Kunjungan',
        `ID #${id}`,
        getPool,
        isMysqlConfigured
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menghapus catatan kunjungan.' });
    }
  }
);

// Multi-User Staff Management (super_admin ONLY)
app.post(
  '/api/admin/users',
  requireAdmin,
  requireRole('super_admin'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = adminUserCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data akun staf tidak valid.' });
      return;
    }
    try {
      const created = await createAdminUser(
        {
          username: parsed.data.username,
          display_name: parsed.data.display_name,
          role: parsed.data.role,
          password_hash: hashPassword(parsed.data.password),
          is_active: parsed.data.is_active,
        },
        getPool,
        isMysqlConfigured
      );
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Tambah Akun Staf',
        `@${created.username} (${created.role})`,
        getPool,
        isMysqlConfigured
      );
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Gagal menambahkan akun staf.' });
    }
  }
);

app.patch(
  '/api/admin/users/:id',
  requireAdmin,
  requireRole('super_admin'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID staf tidak valid.' });
      return;
    }
    const parsed = adminUserUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data pembaruan staf tidak valid.' });
      return;
    }
    if (parsed.data.password && parsed.data.password.length < 8) {
      res.status(400).json({ error: 'Password baru minimal 8 karakter.' });
      return;
    }
    try {
      const updated = await updateAdminUser(
        id,
        {
          display_name: parsed.data.display_name,
          role: parsed.data.role,
          is_active: parsed.data.is_active,
          ...(parsed.data.password ? { password_hash: hashPassword(parsed.data.password) } : {}),
        },
        getPool,
        isMysqlConfigured
      );
      if (!updated) {
        res.status(404).json({ error: 'Akun staf tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Ubah Akun Staf',
        `@${updated.username} (${updated.role})`,
        getPool,
        isMysqlConfigured
      );
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal memperbarui akun staf.' });
    }
  }
);

app.delete(
  '/api/admin/users/:id',
  requireAdmin,
  requireRole('super_admin'),
  async (req: AuthenticatedRequest, res) => {
    const id = parseIdParam(req);
    if (!id) {
      res.status(400).json({ error: 'ID staf tidak valid.' });
      return;
    }
    try {
      const ok = await deleteAdminUser(id, getPool, isMysqlConfigured);
      if (!ok) {
        res.status(404).json({ error: 'Akun staf tidak ditemukan.' });
        return;
      }
      await addAdminAuditLog(
        req.adminUser!.displayName,
        req.adminUser!.role,
        'Hapus Akun Staf',
        `ID #${id}`,
        getPool,
        isMysqlConfigured
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Gagal menghapus akun staf.' });
    }
  }
);

// ============================================================================
// Frontend Static / Vite Middleware
// ============================================================================

async function startServer(): Promise<void> {
  if (!IS_PROD) {
    process.env.DISABLE_HMR = process.env.DISABLE_HMR || 'true';
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      plugins: disableHmr
        ? [
            {
              name: 'disable-hmr-ws-client',
              enforce: 'post' as const,
              transform(code: string, id: string) {
                const normalizedId = id.replace(/\\/g, '/').split('?')[0];
                if (!normalizedId.endsWith('/vite/dist/client/client.mjs')) {
                  return null;
                }
                let next = code.replaceAll(
                  'await wsTransport.connect(handlers);',
                  'return; /* HMR WebSocket disabled in middleware mode */'
                );
                next = next.replace(
                  'ws.send(JSON.stringify(data));',
                  'if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(data));'
                );
                next = next.replace(
                  'else throw new SendBeforeConnectError("send was called before connect");',
                  'else return;'
                );
                return next === code ? null : { code: next, map: null };
              },
            },
          ]
        : [],
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  await applyDefaultContactMigration();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[server] Matrix Karya Konstruksi berjalan di http://localhost:${PORT} (mode penyimpanan: ${getDbMode()})`
    );
  });
}

if (!IS_VERCEL) {
  startServer().catch((err) => {
    console.error('[server] Fatal startup error:', err);
    process.exit(1);
  });
}

export { app };
export default app;
