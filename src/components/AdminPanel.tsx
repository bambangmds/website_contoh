import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Calculator,
  CalendarClock,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  Images,
  Inbox,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AdminAuditLogItem,
  AdminAuthStatus,
  AdminRole,
  AdminUserItem,
  AnalyticsOverview,
  ArticleItem,
  CompanySettings,
  DbDiagnostics,
  EstimatorConfig,
  InquiryItem,
  InquiryStatus,
  MailerDiagnostics,
  MediaFileItem,
  OfferTemplateConfig,
  ProjectCategory,
  ProjectItem,
  ProjectProgressPhoto,
  ProjectStatus,
  ServiceItem,
  SurveyBookingItem,
  TrustSectionData,
  VisitorFollowUpStatus,
  VisitorSessionItem,
  WorkflowFaqData,
} from '../types';
import { ImageUploadField } from './admin/ImageUploadField';
import { SafeImage } from './SafeImage';
import { MediaGalleryTab } from './admin/MediaGalleryTab';
import { AnalyticsOverviewWidgets } from './admin/AnalyticsOverviewWidgets';
import {
  AdminCommercialTab,
  AdminSurveysTab,
  AdminTrustFaqTab,
  AdminUsersTab,
} from './admin/AdminExtraTabs';

type AdminTab =
  | 'overview'
  | 'projects'
  | 'services'
  | 'media'
  | 'surveys'
  | 'inquiries'
  | 'visitors'
  | 'articles'
  | 'trust_faq'
  | 'commercial'
  | 'settings'
  | 'users'
  | 'mysql';

interface AdminPanelProps {
  token: string | null;
  onTokenChange: (token: string | null) => void;
  onBackToSite: () => void;
  onDataChanged: () => void;
  logoUrl?: string;
  brandName?: string;
}

const IMAGE_PRESETS = [
  { label: 'Menara Perkantoran', url: '/api/media/hero-contractor-tower.jpg' },
  { label: 'Plaza Komersial', url: '/api/media/project-commercial-plaza.jpg' },
  { label: 'Gudang Industri', url: '/api/media/project-industrial-warehouse.jpg' },
  { label: 'Hunian Tropis', url: '/api/media/project-luxury-residence.jpg' },
  { label: 'Jembatan Infrastruktur', url: '/api/media/project-civil-infrastructure.jpg' },
  { label: 'Interior Kantor', url: '/api/media/service-interior-fitout.jpg' },
  { label: 'Logo Matrix Karya Konstruksi', url: '/api/media/logo-matrix-karya-konstruksi.jpg' },
];

const INQUIRY_STATUSES: InquiryStatus[] = [
  'Baru',
  'Disurvei',
  'Penawaran Dikirim',
  'Disetujui',
  'Arsip',
];

const VISITOR_STATUSES: VisitorFollowUpStatus[] = [
  'Belum Dihubungi',
  'Sudah Dihubungi',
  'Tertarik',
  'Selesai',
];

function formatDurationId(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  if (sec < 60) return `${sec} dtk`;
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (mins < 60) return `${mins}m ${String(remSec).padStart(2, '0')}d`;
  const hours = Math.floor(mins / 60);
  const remMin = mins % 60;
  return `${hours}j ${String(remMin).padStart(2, '0')}m`;
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

function applyOfferTemplate(
  template: string,
  vars: { nama: string; layanan: string; estimasi: string; brand: string; telepon: string }
): string {
  return template
    .replaceAll('{{nama}}', vars.nama)
    .replaceAll('{{layanan}}', vars.layanan)
    .replaceAll('{{estimasi}}', vars.estimasi)
    .replaceAll('{{brand}}', vars.brand)
    .replaceAll('{{telepon}}', vars.telepon);
}

const ROLE_LABELS_SHORT: Record<AdminRole, string> = {
  super_admin: 'Pimpinan',
  marketing: 'Marketing',
  editor: 'Editor Konten',
};

const ENV_SAMPLE = `PORT=3000
NODE_ENV=production
APP_URL=https://domainanda.co.id

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=nk_app
DB_PASSWORD=GANTI_PASSWORD_MYSQL_ANDA
DB_NAME=website_matrix
DB_SSL=false

ADMIN_PASSCODE=GANTI_PASSWORD_ADMIN_KUAT
SESSION_SECRET=GANTI_KUNCI_RAHASIA_SESI_ACAK

# Pengiriman Email Otomatis (misal Gmail App Password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=mds.solution91@gmail.com
SMTP_PASS=GANTI_APP_PASSWORD_GMAIL_ANDA
SMTP_FROM=mds.solution91@gmail.com`;

export function AdminPanel({
  token,
  onTokenChange,
  onBackToSite,
  onDataChanged,
  logoUrl,
  brandName,
}: AdminPanelProps) {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [currentUser, setCurrentUser] = useState<{
    role: AdminRole;
    displayName: string;
    username: string;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingData, setLoadingData] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [surveyBookings, setSurveyBookings] = useState<SurveyBookingItem[]>([]);
  const [visitorSessions, setVisitorSessions] = useState<VisitorSessionItem[]>([]);
  const [visitorMysqlReady, setVisitorMysqlReady] = useState(true);
  const [visitorFilter, setVisitorFilter] = useState<'all' | 'leads' | 'anonymous'>('all');
  const [visitorSearch, setVisitorSearch] = useState('');
  const [editingVisitor, setEditingVisitor] = useState<VisitorSessionItem | null>(null);
  const [estimatorConfig, setEstimatorConfig] = useState<EstimatorConfig | null>(null);
  const [trustData, setTrustData] = useState<TrustSectionData | null>(null);
  const [workflowFaq, setWorkflowFaq] = useState<WorkflowFaqData | null>(null);
  const [offerTemplates, setOfferTemplates] = useState<OfferTemplateConfig | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [adminUsers, setAdminUsers] = useState<AdminUserItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogItem[]>([]);
  const [uploadedGallery, setUploadedGallery] = useState<MediaFileItem[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [dbInfo, setDbInfo] = useState<DbDiagnostics | null>(null);
  const [mailerInfo, setMailerInfo] = useState<MailerDiagnostics | null>(null);
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState('465');
  const [smtpSecure, setSmtpSecure] = useState(true);
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [schemaSql, setSchemaSql] = useState<string>('');
  const [copiedEnv, setCopiedEnv] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [checkingDb, setCheckingDb] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [resendingInquiryId, setResendingInquiryId] = useState<number | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Modals for CRUD
  const [editingProject, setEditingProject] = useState<Partial<ProjectItem> | null>(null);
  const [editingService, setEditingService] = useState<(Partial<ServiceItem> & { deliverablesText?: string }) | null>(null);
  const [editingArticle, setEditingArticle] = useState<Partial<ArticleItem> | null>(null);
  const [editingInquiry, setEditingInquiry] = useState<InquiryItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; onConfirm: () => Promise<void> } | null>(null);

  const notify = (type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const authHeaders = useCallback(
    (bearer?: string | null): Record<string, string> => {
      const t = bearer ?? token;
      return t
        ? { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }
        : { 'Content-Type': 'application/json' };
    },
    [token]
  );

  const checkAuth = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/status', { headers: authHeaders() });
      const data: AdminAuthStatus = await res.json();
      setAuthStatus(data);
      if (data.authenticated && data.role) {
        setCurrentUser({
          role: data.role,
          displayName: data.displayName || 'Pimpinan (Master)',
          username: data.username || 'master',
        });
      } else {
        setCurrentUser(null);
        if (token) onTokenChange(null);
      }
    } catch {
      setAuthError('Tidak dapat memeriksa status autentikasi server.');
    } finally {
      setAuthLoading(false);
    }
  }, [authHeaders, onTokenChange, token]);

  const refreshGallery = useCallback(
    async (overrideToken?: string) => {
      setGalleryLoading(true);
      setGalleryError(null);
      try {
        const res = await fetch('/api/admin/uploads', {
          headers: authHeaders(overrideToken),
          cache: 'no-store',
        });
        const list = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(
            (list && typeof list === 'object' && 'error' in list && String(list.error)) ||
              `Gagal memuat galeri foto (HTTP ${res.status}).`
          );
        }
        if (Array.isArray(list)) {
          setUploadedGallery(list);
        }
      } catch (err) {
        const msg = (err as Error).message || 'Gagal memuat daftar foto dari database MySQL.';
        setGalleryError(msg);
        notify('err', msg);
      } finally {
        setGalleryLoading(false);
      }
    },
    [authHeaders]
  );

  const loadOverview = useCallback(
    async (overrideToken?: string) => {
      setLoadingData(true);
      try {
        const headers = authHeaders(overrideToken);
        const res = await fetch('/api/admin/overview', { headers, cache: 'no-store' });
        if (res.status === 401) {
          onTokenChange(null);
          setCurrentUser(null);
          setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : prev));
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memuat data admin.');
        if (data.currentUser) {
          setCurrentUser(data.currentUser);
        }
        setSettings(data.settings);
        setProjects(data.projects);
        setServices(data.services);
        setArticles(data.articles);
        setInquiries(data.inquiries);
        setSurveyBookings(Array.isArray(data.surveyBookings) ? data.surveyBookings : []);
        setVisitorSessions(Array.isArray(data.visitorSessions) ? data.visitorSessions : []);
        setVisitorMysqlReady(data.visitorStorage?.mysqlTableReady !== false);
        setEstimatorConfig(data.estimatorConfig || null);
        setTrustData(data.trustData || null);
        setWorkflowFaq(data.workflowFaq || null);
        setOfferTemplates(data.offerTemplates || null);
        setAnalytics(data.analytics || null);
        setAdminUsers(Array.isArray(data.adminUsers) ? data.adminUsers : []);
        setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
        setDbInfo(data.db);
        const mailer: MailerDiagnostics | null = data.mailer || null;
        setMailerInfo(mailer);
        if (mailer) {
          setSmtpHost(mailer.host || 'smtp.gmail.com');
          setSmtpPort(String(mailer.port || 465));
          setSmtpSecure(Boolean(mailer.secure));
        }

        const effectiveRole: AdminRole | undefined = data.currentUser?.role;
        if (effectiveRole === 'super_admin' || effectiveRole === 'editor') {
          if (Array.isArray(data.uploadedGallery)) {
            setUploadedGallery(data.uploadedGallery);
            setGalleryError(typeof data.mediaError === 'string' && data.mediaError ? data.mediaError : null);
          } else {
            refreshGallery(overrideToken);
          }
        }
      } catch (err) {
        notify('err', (err as Error).message);
      } finally {
        setLoadingData(false);
      }
    },
    [authHeaders, onTokenChange, refreshGallery]
  );

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (authStatus?.authenticated && token) {
      loadOverview();
    }
  }, [authStatus?.authenticated, loadOverview, token]);

  const handleSetupOrLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (authStatus?.needsSetup) {
      if (passwordInput.length < 6) {
        setAuthError('Password minimal 6 karakter.');
        return;
      }
      if (passwordInput !== confirmPassword) {
        setAuthError('Konfirmasi password tidak cocok.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = authStatus?.needsSetup ? '/api/auth/setup' : '/api/auth/login';
      const bodyPayload = authStatus?.needsSetup
        ? { password: passwordInput }
        : { username: usernameInput.trim(), password: passwordInput };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Autentikasi gagal.');
      }
      const signedInRole: AdminRole = data.role || 'super_admin';
      const signedInName: string = data.displayName || 'Pimpinan (Master)';
      const signedInUsername: string = data.username || 'master';
      onTokenChange(data.token);
      setCurrentUser({ role: signedInRole, displayName: signedInName, username: signedInUsername });
      setUsernameInput('');
      setPasswordInput('');
      setConfirmPassword('');
      setShowPassword(false);
      setShowConfirmPassword(false);
      setActiveTab('overview');
      setAuthStatus((prev) =>
        prev
          ? {
              ...prev,
              authenticated: true,
              needsSetup: false,
              role: signedInRole,
              displayName: signedInName,
              username: signedInUsername,
            }
          : {
              authenticated: true,
              needsSetup: false,
              envPasscodeConfigured: false,
              storageMode: 'preview',
              role: signedInRole,
              displayName: signedInName,
              username: signedInUsername,
            }
      );
      await loadOverview(data.token);
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', headers: authHeaders() });
    } catch {
      // ignore network errors during logout
    }
    onTokenChange(null);
    setCurrentUser(null);
    setActiveTab('overview');
    setAuthStatus((prev) => (prev ? { ...prev, authenticated: false, role: null } : prev));
  };

  const handleTestDb = async () => {
    setCheckingDb(true);
    try {
      const res = await fetch('/api/admin/db-status', { headers: authHeaders() });
      const data: DbDiagnostics = await res.json();
      setDbInfo(data);
      notify(data.connected ? 'ok' : 'err', data.message);
    } catch {
      notify('err', 'Gagal menghubungi endpoint pengecekan database.');
    } finally {
      setCheckingDb(false);
    }
  };

  const handleTestEmail = async () => {
    setTestingEmail(true);
    try {
      const res = await fetch('/api/admin/test-email', {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (data.diagnostics) {
        setMailerInfo(data.diagnostics);
        setSmtpHost(data.diagnostics.host || 'smtp.gmail.com');
        setSmtpPort(String(data.diagnostics.port || 465));
        setSmtpSecure(Boolean(data.diagnostics.secure));
      }
      notify(data.ok ? 'ok' : 'err', data.message || 'Selesai menguji pengiriman email.');
    } catch {
      notify('err', 'Gagal menghubungi endpoint pengujian email.');
    } finally {
      setTestingEmail(false);
    }
  };

  const handleSaveSmtpConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSmtp(true);
    try {
      const res = await fetch('/api/admin/smtp-config', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          host: smtpHost.trim(),
          port: Number(smtpPort),
          secure: smtpSecure,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan pengaturan SMTP.');
      }
      if (data.diagnostics) {
        setMailerInfo(data.diagnostics);
        setSmtpHost(data.diagnostics.host || 'smtp.gmail.com');
        setSmtpPort(String(data.diagnostics.port || 465));
        setSmtpSecure(Boolean(data.diagnostics.secure));
      }
      notify('ok', data.message || 'Pengaturan SMTP berhasil diperbarui.');
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setSavingSmtp(false);
    }
  };

  const handleResendInquiryEmail = async (inqId: number) => {
    setResendingInquiryId(inqId);
    try {
      const res = await fetch(`/api/admin/inquiries/${inqId}/resend-email`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim email penawaran.');
      if (data.sent) {
        notify('ok', `Salinan penawaran #MKK-${String(inqId).padStart(4, '0')} berhasil dikirim ke ${data.recipient}.`);
      } else {
        notify(
          'err',
          data.error ||
            'SMTP server belum dikonfigurasi. Gunakan tombol Kirim via Email atau lengkapi SMTP di .env.'
        );
      }
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setResendingInquiryId(null);
    }
  };

  const loadSchemaSql = async () => {
    if (schemaSql) return;
    try {
      const res = await fetch('/api/admin/schema-sql', { headers: authHeaders() });
      if (res.ok) {
        setSchemaSql(await res.text());
      }
    } catch {
      notify('err', 'Tidak dapat memuat file skema SQL.');
    }
  };

  useEffect(() => {
    if (activeTab === 'mysql' && authStatus?.authenticated) {
      loadSchemaSql();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, authStatus?.authenticated]);

  const downloadSchemaSql = () => {
    if (!schemaSql) return;
    const blob = new Blob([schemaSql], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mysql_schema.sql';
    a.click();
    URL.revokeObjectURL(url);
  };

  // CRUD handlers
  const handleSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    const isEdit = Boolean(editingProject.id);
    const url = isEdit ? `/api/admin/projects/${editingProject.id}` : '/api/admin/projects';
    try {
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: editingProject.title || '',
          category: editingProject.category || 'Komersial',
          location: editingProject.location || '',
          year: Number(editingProject.year || new Date().getFullYear()),
          area_m2: Number(editingProject.area_m2 || 0),
          client_name: editingProject.client_name || '',
          budget_label: editingProject.budget_label || '',
          duration_months: Number(editingProject.duration_months || 6),
          status: editingProject.status || 'Selesai',
          progress_pct: Number(editingProject.progress_pct ?? 100),
          summary: editingProject.summary || '',
          scope_notes: editingProject.scope_notes || '',
          image_url: editingProject.image_url || IMAGE_PRESETS[0].url,
          before_image_url: editingProject.before_image_url || '',
          progress_gallery: (editingProject.progress_gallery || []).filter(
            (g) => g.stage.trim() && g.image_url.trim()
          ),
          is_featured: Boolean(editingProject.is_featured),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan proyek.');
      setEditingProject(null);
      notify('ok', isEdit ? 'Proyek berhasil diperbarui.' : 'Proyek baru berhasil ditambahkan.');
      await loadOverview();
      onDataChanged();
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const handleDeleteProject = (id: number, title: string) => {
    setConfirmDelete({
      label: `Hapus proyek "${title}"?`,
      onConfirm: async () => {
        const res = await fetch(`/api/admin/projects/${id}`, {
          method: 'DELETE',
          headers: authHeaders(),
        });
        if (!res.ok) throw new Error('Gagal menghapus proyek.');
        notify('ok', 'Proyek berhasil dihapus.');
        await loadOverview();
        onDataChanged();
      },
    });
  };

  const handleSaveService = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    const isEdit = Boolean(editingService.id);
    const deliverables = (editingService.deliverablesText || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const url = isEdit ? `/api/admin/services/${editingService.id}` : '/api/admin/services';
    try {
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          code: editingService.code || '01',
          title: editingService.title || '',
          short_desc: editingService.short_desc || '',
          full_desc: editingService.full_desc || '',
          deliverables,
          image_url: editingService.image_url || IMAGE_PRESETS[1].url,
          sort_order: Number(editingService.sort_order || 1),
          is_active: editingService.is_active !== false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan layanan.');
      setEditingService(null);
      notify('ok', 'Layanan berhasil disimpan.');
      await loadOverview();
      onDataChanged();
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const handleDeleteService = (id: number, title: string) => {
    setConfirmDelete({
      label: `Hapus layanan "${title}"?`,
      onConfirm: async () => {
        const res = await fetch(`/api/admin/services/${id}`, {
          method: 'DELETE',
          headers: authHeaders(),
        });
        if (!res.ok) throw new Error('Gagal menghapus layanan.');
        notify('ok', 'Layanan dihapus.');
        await loadOverview();
        onDataChanged();
      },
    });
  };

  const handleMediaUploaded = (item: MediaFileItem) => {
    setUploadedGallery((prev) => [item, ...prev.filter((g) => g.url !== item.url)]);
  };

  const handleDeleteMedia = (item: MediaFileItem, usedIn: string[]) => {
    const labelName = item.originalName || item.name;
    const warning =
      usedIn.length > 0
        ? ` (Peringatan: foto ini sedang dipakai di ${usedIn.slice(0, 2).join(', ')}.)`
        : '';
    setConfirmDelete({
      label: `Hapus permanen foto "${labelName}" dari database?${warning}`,
      onConfirm: async () => {
        const res = await fetch(`/api/admin/uploads/${encodeURIComponent(item.name)}`, {
          method: 'DELETE',
          headers: authHeaders(),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Gagal menghapus foto.');
        setUploadedGallery((prev) => prev.filter((g) => g.name !== item.name));
        notify('ok', `Foto "${labelName}" berhasil dihapus dari database.`);
      },
    });
  };

  const handleSaveArticle = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingArticle) return;
    const isEdit = Boolean(editingArticle.id);
    const url = isEdit ? `/api/admin/articles/${editingArticle.id}` : '/api/admin/articles';
    try {
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: editingArticle.title || '',
          category: editingArticle.category || 'Berita Proyek',
          excerpt: editingArticle.excerpt || '',
          body: editingArticle.body || '',
          read_minutes: Number(editingArticle.read_minutes || 4),
          author_name: editingArticle.author_name || 'Tim Redaksi',
          published_at: editingArticle.published_at || new Date().toISOString().slice(0, 10),
          is_published: editingArticle.is_published !== false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan artikel.');
      setEditingArticle(null);
      notify('ok', 'Artikel berhasil disimpan.');
      await loadOverview();
      onDataChanged();
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const handleDeleteArticle = (id: number, title: string) => {
    setConfirmDelete({
      label: `Hapus artikel "${title}"?`,
      onConfirm: async () => {
        const res = await fetch(`/api/admin/articles/${id}`, {
          method: 'DELETE',
          headers: authHeaders(),
        });
        if (!res.ok) throw new Error('Gagal menghapus artikel.');
        notify('ok', 'Artikel dihapus.');
        await loadOverview();
        onDataChanged();
      },
    });
  };

  const handleUpdateInquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingInquiry) return;
    try {
      const res = await fetch(`/api/admin/inquiries/${editingInquiry.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          status: editingInquiry.status,
          internal_notes: editingInquiry.internal_notes || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status.');
      setEditingInquiry(null);
      notify('ok', 'Status permintaan penawaran diperbarui.');
      await loadOverview();
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const handleDeleteInquiry = (id: number) => {
    setConfirmDelete({
      label: `Hapus permintaan penawaran #MKK-${String(id).padStart(4, '0')}?`,
      onConfirm: async () => {
        const res = await fetch(`/api/admin/inquiries/${id}`, {
          method: 'DELETE',
          headers: authHeaders(),
        });
        if (!res.ok) throw new Error('Gagal menghapus penawaran.');
        notify('ok', 'Penawaran dihapus.');
        await loadOverview();
      },
    });
  };

  const handleUpdateVisitor = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingVisitor) return;
    try {
      const res = await fetch(`/api/admin/visitors/${editingVisitor.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          follow_up_status: editingVisitor.follow_up_status,
          notes: editingVisitor.notes || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status kunjungan.');
      setEditingVisitor(null);
      notify('ok', 'Status tindak lanjut pengunjung diperbarui.');
      await loadOverview();
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const handleDeleteVisitor = (id: number) => {
    setConfirmDelete({
      label: 'Hapus catatan kunjungan ini?',
      onConfirm: async () => {
        const res = await fetch(`/api/admin/visitors/${id}`, {
          method: 'DELETE',
          headers: authHeaders(),
        });
        if (!res.ok) throw new Error('Gagal menghapus catatan kunjungan.');
        notify('ok', 'Catatan kunjungan dihapus.');
        await loadOverview();
      },
    });
  };

  const downloadVisitorsCsv = (rows: VisitorSessionItem[]) => {
    const header = [
      'Jam Mulai',
      'Jam Keluar',
      'Durasi (Detik)',
      'Nama Pengunjung',
      'Email',
      'Telepon/WA',
      'Sumber',
      'Minat / Estimasi',
      'Halaman Dilihat',
      'Perangkat',
      'Asal Rujukan',
      'Status Tindak Lanjut',
      'Catatan',
    ]
      .map(escapeCsvCell)
      .join(',');
    const lines = rows.map((v) =>
      [
        new Date(v.started_at).toLocaleString('id-ID'),
        new Date(v.ended_at).toLocaleString('id-ID'),
        String(v.duration_seconds),
        v.visitor_name || 'Pengunjung Anonim',
        v.visitor_email || '-',
        v.visitor_phone || '-',
        v.lead_source,
        v.interest_summary || '-',
        v.pages_viewed.join(' | '),
        v.device_type,
        v.referrer || 'Langsung',
        v.follow_up_status,
        v.notes || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = [header, ...lines].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kunjungan-prospek-mkk-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      const { id: _id, ...payload } = settings;
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan profil perusahaan.');
      setSettings(data);
      notify('ok', 'Profil perusahaan dan tampilan beranda berhasil diperbarui.');
      onDataChanged();
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const handleSaveEstimator = async (cfg: EstimatorConfig) => {
    try {
      const res = await fetch('/api/admin/estimator-config', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(cfg),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan tarif kalkulator.');
      setEstimatorConfig(data);
      notify('ok', 'Tarif kalkulator RAB publik berhasil diperbarui.');
      onDataChanged();
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const handleSaveTemplates = async (tpl: OfferTemplateConfig) => {
    try {
      const res = await fetch('/api/admin/offer-templates', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(tpl),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan template penawaran.');
      setOfferTemplates(data);
      notify('ok', 'Template penawaran Email & WhatsApp berhasil disimpan.');
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const handleSaveTrust = async (nextTrust: TrustSectionData) => {
    try {
      const res = await fetch('/api/admin/trust-data', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(nextTrust),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan data legalitas & klien.');
      setTrustData(data);
      notify('ok', 'Daftar legalitas & mitra klien berhasil diperbarui.');
      onDataChanged();
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const handleSaveWorkflowFaq = async (nextWf: WorkflowFaqData) => {
    try {
      const res = await fetch('/api/admin/workflow-faq', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(nextWf),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan alur kerja & FAQ.');
      setWorkflowFaq(data);
      notify('ok', 'Alur kontrak & FAQ konstruksi berhasil diperbarui.');
      onDataChanged();
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  // Loading state
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center p-6">
        <p className="text-sm text-[#C2D0DE]">Memuat panel admin...</p>
      </div>
    );
  }

  // First-run Setup or Login Screen
  if (!authStatus?.authenticated) {
    const isSetup = Boolean(authStatus?.needsSetup);
    return (
      <div className="min-h-screen hero-surface flex flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#C7D6E2] hover:text-white mb-6 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke situs utama</span>
          </button>

          <div className="bg-[#12343B] border border-[#1F535E] rounded-lg p-7 md:p-8 shadow-xl">
            <div className="inline-flex bg-white rounded-xl p-1.5 mb-5 shadow-md border border-[#D4DEE6]"><SafeImage src={settings?.logo_url || logoUrl || '/api/media/logo-matrix-karya-konstruksi.jpg'} alt={`Logo ${brandName || 'Matrix Karya Konstruksi'}`} className="h-20 w-20 object-contain rounded-lg" /></div>
            <h1 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">
              {isSetup ? 'Atur Password Admin Pertama' : 'Masuk ke Panel Admin'}
            </h1>
            <p className="mt-2 text-sm text-[#C2D0DE] leading-relaxed">
              {isSetup
                ? 'Buat password admin untuk mengelola portofolio proyek, layanan, artikel, permintaan penawaran, dan konfigurasi MySQL VPS.'
                : 'Masukkan password administrator untuk mengakses pengelolaan konten dinamis.'}
            </p>

            <form onSubmit={handleSetupOrLogin} className="mt-6 space-y-4">
              {!isSetup && (
                <div>
                  <label htmlFor="admin-username" className="block text-sm font-medium text-[#EEF3F8] mb-1.5">
                    Username Staf <span className="text-xs font-normal text-[#98ACC0]">(Opsional — kosongkan untuk Pimpinan)</span>
                  </label>
                  <input
                    id="admin-username"
                    type="text"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    placeholder="misal: sinta_mkt (atau kosongkan)"
                  />
                </div>
              )}

              <div>
                <label htmlFor="admin-pw" className="block text-sm font-medium text-[#EEF3F8] mb-1.5">
                  {isSetup ? 'Password Admin Baru' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    id="admin-pw"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={isSetup ? 6 : 1}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2 text-sm text-[#EEF3F8] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    placeholder={isSetup ? 'Minimal 6 karakter' : 'Masukkan password'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute inset-y-0 right-0 flex items-center justify-center w-11 text-[#98ACC0] hover:text-[#EEF3F8] focus:outline-none focus:text-[#F5B971] transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {isSetup && (
                <div>
                  <label htmlFor="admin-pw-confirm" className="block text-sm font-medium text-[#EEF3F8] mb-1.5">
                    Konfirmasi Password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-pw-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full min-h-[44px] pl-3.5 pr-11 py-2 text-sm text-[#EEF3F8] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      placeholder="Ulangi password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'}
                      title={showConfirmPassword ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'}
                      className="absolute inset-y-0 right-0 flex items-center justify-center w-11 text-[#98ACC0] hover:text-[#EEF3F8] focus:outline-none focus:text-[#F5B971] transition-colors cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {authError && (
                <p role="alert" className="text-sm font-medium text-red-400">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[44px] px-4 py-2.5 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {authSubmitting
                  ? 'Memproses...'
                  : isSetup
                  ? 'Simpan & Masuk ke Panel Admin'
                  : 'Masuk'}
              </button>
            </form>

            <p className="mt-5 text-xs text-[#98ACC0] leading-relaxed">
              {authStatus?.envPasscodeConfigured
                ? 'Autentikasi aktif menggunakan variabel server ADMIN_PASSCODE.'
                : 'Saat produksi di VPS, disarankan mengatur ADMIN_PASSCODE di file .env.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const activeRole: AdminRole = currentUser?.role || authStatus?.role || 'super_admin';
  const allNavItems: Array<{
    id: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
    roles: AdminRole[];
  }> = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard, roles: ['super_admin', 'marketing', 'editor'] },
    { id: 'projects', label: 'Proyek', icon: FolderKanban, roles: ['super_admin', 'editor'] },
    { id: 'services', label: 'Layanan', icon: Wrench, roles: ['super_admin', 'editor'] },
    { id: 'media', label: 'Galeri Foto', icon: Images, roles: ['super_admin', 'editor'] },
    { id: 'surveys', label: 'Jadwal Survei', icon: CalendarDays, roles: ['super_admin', 'marketing'] },
    { id: 'inquiries', label: 'Penawaran Masuk', icon: Inbox, roles: ['super_admin', 'marketing'] },
    { id: 'visitors', label: 'Kunjungan & Prospek', icon: Users, roles: ['super_admin', 'marketing'] },
    { id: 'articles', label: 'Artikel', icon: FileText, roles: ['super_admin', 'editor'] },
    { id: 'trust_faq', label: 'Legalitas & FAQ', icon: ShieldCheck, roles: ['super_admin', 'editor'] },
    { id: 'commercial', label: 'Tarif RAB & Template', icon: Calculator, roles: ['super_admin', 'marketing'] },
    { id: 'settings', label: 'Profil Perusahaan', icon: Settings, roles: ['super_admin'] },
    { id: 'users', label: 'Akun Staf & Log', icon: Users, roles: ['super_admin'] },
    { id: 'mysql', label: 'MySQL & SMTP', icon: Database, roles: ['super_admin'] },
  ];
  const navItems = allNavItems.filter((item) => item.roles.includes(activeRole));
  const canOpenTab = (tab: AdminTab) => navItems.some((item) => item.id === tab);

  const newInquiriesCount = inquiries.filter((i) => i.status === 'Baru').length;
  const pendingSurveysCount = surveyBookings.filter((s) => s.status === 'Menunggu Konfirmasi').length;
  const visitorLeadCount = visitorSessions.filter((v) => Boolean(v.visitor_email)).length;

  return (
    <div className="min-h-screen bg-[#000000] text-[#EEF3F8] flex flex-col">
      {/* Top Bar — white header */}
      <header className="sticky top-0 z-30 h-14 bg-[#FCFDFE] border-b border-[#D4DEE6] px-4 md:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 md:gap-4 min-w-0">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-md text-[#0E2233] border border-[#C6D3DF] hover:bg-[#EEF2F5] shrink-0 cursor-pointer"
            aria-label={mobileSidebarOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileSidebarOpen}
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-white bg-orange-600 hover:bg-orange-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Lihat Situs</span>
          </button>
          <span className="text-[#CBD6E0]" aria-hidden="true">/</span>
          <SafeImage
            src={settings?.logo_url || logoUrl || '/api/media/logo-matrix-karya-konstruksi.jpg'}
            alt={`Logo ${settings?.brand_name || brandName || 'Matrix Karya Konstruksi'}`}
            className="h-9 w-9 rounded-md object-contain bg-white border border-[#D4DEE6] shrink-0 hidden sm:block"
          />
          <h1 className="text-sm md:text-base font-semibold text-[#0E2233] truncate">
            Panel Admin CMS
          </h1>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {currentUser && (
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#0E2233] bg-[#E8EEF3] border border-[#CBD6E0] rounded-md px-2.5 py-1">
              <span>{currentUser.displayName}</span>
              <span className="text-[#556B7E]">· {ROLE_LABELS_SHORT[currentUser.role]}</span>
            </span>
          )}
          <span className="hidden lg:inline text-xs text-[#556B7E]">
            {dbInfo
              ? dbInfo.connected
                ? `MySQL VPS aktif (${dbInfo.database})`
                : dbInfo.configured
                ? `MySQL VPS belum terhubung (${dbInfo.database})`
                : 'Mode preview lokal (MySQL belum diatur)'
              : 'Memeriksa status database'}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col md:flex-row max-w-[1440px] w-full mx-auto relative">
        {/* Mobile drawer backdrop */}
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-xs md:hidden"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Sidebar / Mobile Drawer */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 md:static md:z-auto w-64 md:w-60 shrink-0 bg-slate-950 text-slate-100 border-r border-slate-800/90 flex flex-col overflow-hidden transition-transform duration-200 ease-out ${
            mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
          }`}
        >
          {/* Soft radial top glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-radial-[at_50%_0%] from-amber-950/20 via-slate-950 to-slate-950"
          />
          {/* 1px top accent line (transparent -> amber-500/60 -> transparent) */}
          <div
            aria-hidden="true"
            className="relative z-10 h-px w-full bg-gradient-to-r from-transparent via-amber-500/60 to-transparent shrink-0"
          />

          <div className="relative z-10 flex items-center justify-between px-4 py-3 border-b border-slate-800/90 md:hidden">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              Menu Admin
            </span>
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-300 hover:text-white hover:bg-slate-900 cursor-pointer"
              aria-label="Tutup menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav
            className="relative z-10 flex flex-col flex-1 overflow-y-auto p-3.5 md:p-4 gap-1"
            aria-label="Menu admin"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileSidebarOpen(false);
                  }}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      : 'text-slate-100/85 hover:bg-slate-900 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-amber-400' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'surveys' && pendingSurveysCount > 0 && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        active ? 'text-amber-300' : 'text-amber-400'
                      }`}
                    >
                      {pendingSurveysCount}
                    </span>
                  )}
                  {item.id === 'inquiries' && newInquiriesCount > 0 && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        active ? 'text-amber-300' : 'text-amber-400'
                      }`}
                    >
                      {newInquiriesCount}
                    </span>
                  )}
                  {item.id === 'visitors' && visitorLeadCount > 0 && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        active ? 'text-amber-300' : 'text-emerald-400'
                      }`}
                    >
                      {visitorLeadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 p-5 md:p-8 min-w-0">
          {banner && (
            <div
              role="status"
              className={`mb-6 px-4 py-3 rounded-md border text-sm flex items-center justify-between gap-4 ${
                banner.type === 'ok'
                  ? 'bg-emerald-950/50 border-emerald-800/70 text-emerald-200'
                  : 'bg-red-950/50 border-red-800/70 text-red-200'
              }`}
            >
              <span>{banner.text}</span>
              <button
                type="button"
                onClick={() => setBanner(null)}
                className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Tutup notifikasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loadingData && !settings ? (
            <p className="text-sm text-[#C2D0DE]">Memuat data...</p>
          ) : (
            <>
              {/* OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-8">
                  <div>
                    <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">Ringkasan</h2>
                    <p className="mt-1 text-sm text-[#C2D0DE]">
                      Ikhtisar konten dinamis dan permintaan penawaran terbaru.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <button
                      type="button"
                      onClick={() => canOpenTab('projects') && setActiveTab('projects')}
                      className="text-left bg-gradient-to-br from-blue-600 via-indigo-700 to-blue-900 border border-blue-400/30 shadow-lg shadow-blue-700/20 hover:brightness-110 rounded-xl p-5 transition-all cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-blue-100">Total Proyek</p>
                          <p className="mt-2 text-3xl font-bold font-mono text-white tabular-nums">
                            {projects.length}
                          </p>
                          <p className="mt-1.5 text-xs text-blue-100/90">Portofolio &amp; studi kasus</p>
                        </div>
                        <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                          <FolderKanban className="w-5 h-5 text-white" aria-hidden="true" />
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => canOpenTab('inquiries') && setActiveTab('inquiries')}
                      className="text-left bg-gradient-to-br from-amber-500 via-amber-600 to-orange-700 border border-amber-400/30 shadow-lg shadow-amber-600/20 hover:brightness-110 rounded-xl p-5 transition-all cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-amber-100">Penawaran Baru</p>
                          <p className="mt-2 text-3xl font-bold font-mono text-white tabular-nums">
                            {newInquiriesCount}
                          </p>
                          <p className="mt-1.5 text-xs text-amber-100/90">Menunggu tindak lanjut</p>
                        </div>
                        <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                          <Inbox className="w-5 h-5 text-white" aria-hidden="true" />
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => canOpenTab('services') && setActiveTab('services')}
                      className="text-left bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 border border-emerald-500/30 shadow-lg shadow-emerald-700/20 hover:brightness-110 rounded-xl p-5 transition-all cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-emerald-100">Layanan Aktif</p>
                          <p className="mt-2 text-3xl font-bold font-mono text-white tabular-nums">
                            {services.filter((s) => s.is_active).length}
                          </p>
                          <p className="mt-1.5 text-xs text-emerald-100/90">Kategori pekerjaan tersedia</p>
                        </div>
                        <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                          <Wrench className="w-5 h-5 text-white" aria-hidden="true" />
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => canOpenTab('articles') && setActiveTab('articles')}
                      className="text-left bg-gradient-to-br from-purple-600 via-purple-700 to-pink-800 border border-purple-400/30 shadow-lg shadow-purple-700/20 hover:brightness-110 rounded-xl p-5 transition-all cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-purple-100">Artikel Terbit</p>
                          <p className="mt-2 text-3xl font-bold font-mono text-white tabular-nums">
                            {articles.filter((a) => a.is_published).length}
                          </p>
                          <p className="mt-1.5 text-xs text-purple-100/90">Publikasi &amp; wawasan teknik</p>
                        </div>
                        <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-white" aria-hidden="true" />
                        </div>
                      </div>
                    </button>
                  </div>

                  {analytics && <AnalyticsOverviewWidgets analytics={analytics} />}

                  <div className="bg-[#12343B] border border-[#1F535E] rounded-lg overflow-hidden">
                    <div className="px-6 py-4 border-b border-[#1F535E] flex items-center justify-between">
                      <h3 className="text-base font-semibold text-[#EEF3F8]">Permintaan Penawaran Terbaru</h3>
                      {canOpenTab('inquiries') && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('inquiries')}
                          className="text-xs font-medium text-[#F5B971] hover:underline cursor-pointer"
                        >
                          Lihat semua
                        </button>
                      )}
                    </div>
                    {inquiries.length === 0 ? (
                      <p className="p-6 text-sm text-[#98ACC0]">Belum ada permintaan penawaran masuk.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-[#000000] text-xs text-[#C2D0DE] border-b border-[#1F535E]">
                            <tr>
                              <th className="py-3 px-6 font-medium">Pemohon</th>
                              <th className="py-3 px-4 font-medium">Layanan</th>
                              <th className="py-3 px-4 font-medium">Lokasi</th>
                              <th className="py-3 px-4 font-medium">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#1F535E]">
                            {inquiries.slice(0, 5).map((inq) => (
                              <tr key={inq.id} className="hover:bg-[#17434D]">
                                <td className="py-3.5 px-6">
                                  <div className="font-medium text-[#EEF3F8]">{inq.full_name}</div>
                                  <div className="text-xs text-[#98ACC0]">{inq.company_name || inq.email}</div>
                                </td>
                                <td className="py-3.5 px-4 text-[#C7D6E2]">{inq.service_type}</td>
                                <td className="py-3.5 px-4 text-[#C7D6E2]">{inq.project_location}</td>
                                <td className="py-3.5 px-4 text-xs font-medium text-[#EEF3F8]">{inq.status}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* PROJECTS CRUD */}
              {activeTab === 'projects' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">Portofolio Proyek</h2>
                      <p className="mt-1 text-sm text-[#C2D0DE]">Tambah, ubah progres, atau hapus data proyek.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingProject({
                          title: '',
                          category: 'Komersial',
                          location: '',
                          year: new Date().getFullYear(),
                          area_m2: 1000,
                          client_name: '',
                          budget_label: '',
                          duration_months: 10,
                          status: 'Berjalan',
                          progress_pct: 25,
                          summary: '',
                          scope_notes: '',
                          image_url: IMAGE_PRESETS[0].url,
                          before_image_url: '',
                          progress_gallery: [],
                          is_featured: false,
                        })
                      }
                      className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Tambah Proyek</span>
                    </button>
                  </div>

                  <div className="bg-[#12343B] border border-[#1F535E] rounded-lg overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-[#000000] text-xs text-[#C2D0DE] border-b border-[#1F535E]">
                        <tr>
                          <th className="py-3 px-5 font-medium">Proyek</th>
                          <th className="py-3 px-4 font-medium">Kategori</th>
                          <th className="py-3 px-4 font-medium">Tahun</th>
                          <th className="py-3 px-4 font-medium">Luas</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-5 font-medium text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1F535E]">
                        {projects.map((p) => (
                          <tr key={p.id} className="hover:bg-[#17434D]">
                            <td className="py-3.5 px-5">
                              <div className="font-medium text-[#EEF3F8]">{p.title}</div>
                              <div className="text-xs text-[#98ACC0]">{p.location}</div>
                            </td>
                            <td className="py-3.5 px-4 text-[#C7D6E2]">{p.category}</td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-[#C7D6E2]">{p.year}</td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-[#C7D6E2]">
                              {p.area_m2.toLocaleString('id-ID')} m²
                            </td>
                            <td className="py-3.5 px-4 text-[#C7D6E2] font-mono text-xs tabular-nums">
                              {p.status} · {p.progress_pct}%
                            </td>
                            <td className="py-3.5 px-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingProject({ ...p })}
                                  className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors cursor-pointer"
                                  aria-label={`Koreksi ${p.title}`}
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Koreksi</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProject(p.id, p.title)}
                                  className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-md transition-colors cursor-pointer"
                                  aria-label={`Hapus ${p.title}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Hapus</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SERVICES CRUD */}
              {activeTab === 'services' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">Layanan Konstruksi</h2>
                      <p className="mt-1 text-sm text-[#C2D0DE]">Kelola daftar kapabilitas yang tampil di halaman utama.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingService({
                          code: String(services.length + 1).padStart(2, '0'),
                          title: '',
                          short_desc: '',
                          full_desc: '',
                          deliverablesText: '',
                          image_url: IMAGE_PRESETS[1].url,
                          sort_order: services.length + 1,
                          is_active: true,
                        })
                      }
                      className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Tambah Layanan</span>
                    </button>
                  </div>

                  <div className="bg-[#12343B] border border-[#1F535E] rounded-lg divide-y divide-[#1F535E]">
                    {services.map((s) => (
                      <div key={s.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="max-w-2xl">
                          <p className="text-xs font-mono text-[#98ACC0]">
                            {s.code} · Urutan {s.sort_order} · {s.is_active ? 'Aktif' : 'Nonaktif'}
                          </p>
                          <h3 className="text-base font-semibold text-[#EEF3F8] mt-0.5">{s.title}</h3>
                          <p className="text-sm text-[#C2D0DE] mt-1">{s.short_desc}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingService({
                                ...s,
                                deliverablesText: s.deliverables.join('\n'),
                              })
                            }
                            className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors cursor-pointer"
                            aria-label={`Koreksi ${s.title}`}
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Koreksi</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteService(s.id, s.title)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-md transition-colors cursor-pointer"
                            aria-label={`Hapus ${s.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* GALERI FOTO (MySQL Media Storage) */}
              {activeTab === 'media' && (
                <MediaGalleryTab
                  gallery={uploadedGallery}
                  token={token}
                  settings={settings}
                  services={services}
                  projects={projects}
                  dbConnected={Boolean(dbInfo?.connected)}
                  dbConfigured={Boolean(dbInfo?.configured)}
                  dbMessage={dbInfo?.message}
                  loading={galleryLoading}
                  errorMessage={galleryError}
                  onRefresh={() => refreshGallery()}
                  onOpenMysqlSettings={
                    activeRole === 'super_admin' ? () => setActiveTab('mysql') : undefined
                  }
                  onUploaded={handleMediaUploaded}
                  onRequestDelete={handleDeleteMedia}
                  notify={notify}
                />
              )}

              {/* INQUIRIES */}
              {activeTab === 'inquiries' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">Penawaran Masuk</h2>
                      <p className="mt-1 text-sm text-[#C2D0DE]">
                        Tindak lanjuti permintaan survei dan penawaran dari calon klien.
                      </p>
                    </div>
                  </div>

                  {mailerInfo && (
                    <div
                      className={`rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        mailerInfo.configured
                          ? 'bg-emerald-950/35 border-emerald-700/60 text-emerald-100'
                          : 'bg-[#12343B] border-[#1F535E] text-[#C2D0DE]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 text-xs md:text-sm">
                        <Mail className="w-4 h-4 mt-0.5 text-[#F5B971] shrink-0" aria-hidden="true" />
                        <span>
                          {mailerInfo.configured
                            ? `Notifikasi email otomatis aktif ke ${settings?.email || 'email perusahaan'} (${mailerInfo.host}:${mailerInfo.port}).`
                            : `Notifikasi otomatis ke ${settings?.email || 'email perusahaan'} belum aktif karena SMTP (.env) belum diisi. Anda tetap dapat mengirim manual lewat tombol Kirim ke Email di tiap item.`}
                        </span>
                      </div>
                      {!mailerInfo.configured && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('mysql')}
                          className="text-xs font-semibold text-[#F5B971] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Pengaturan SMTP →
                        </button>
                      )}
                    </div>
                  )}

                  <div className="bg-[#12343B] border border-[#1F535E] rounded-lg divide-y divide-[#1F535E]">
                    {inquiries.length === 0 ? (
                      <p className="p-6 text-sm text-[#98ACC0]">Belum ada permintaan penawaran masuk.</p>
                    ) : (
                      inquiries.map((inq) => {
                        const refCode = `#MKK-${String(inq.id).padStart(4, '0')}`;
                        const mailSubject = `Penawaran ${refCode} - ${inq.service_type} (${inq.full_name})`;
                        const mailBody = [
                          `Permintaan Penawaran ${refCode}`,
                          `Nama: ${inq.full_name}`,
                          inq.company_name ? `Perusahaan: ${inq.company_name}` : null,
                          `Email: ${inq.email}`,
                          `Telepon/WA: ${inq.phone}`,
                          `Layanan: ${inq.service_type}`,
                          `Lokasi: ${inq.project_location}`,
                          inq.area_m2 ? `Luas: ${inq.area_m2.toLocaleString('id-ID')} m²` : null,
                          inq.estimated_budget ? `Estimasi: ${inq.estimated_budget}` : null,
                          ``,
                          `Pesan:`,
                          inq.message,
                        ]
                          .filter((l): l is string => l !== null)
                          .join('\n');

                        return (
                          <div key={inq.id} className="p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                            <div className="space-y-1.5 max-w-2xl">
                              <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#98ACC0]">
                                <span className="font-mono tabular-nums">{refCode}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-[#F5B971]">{inq.status}</span>
                                <span aria-hidden="true">·</span>
                                <span>{new Date(inq.created_at).toLocaleDateString('id-ID')}</span>
                              </div>
                              <h3 className="text-base font-semibold text-[#EEF3F8]">
                                {inq.full_name}
                                {inq.company_name ? ` — ${inq.company_name}` : ''}
                              </h3>
                              <p className="text-xs text-[#C2D0DE] font-mono tabular-nums">
                                {inq.phone} · {inq.email}
                              </p>
                              <p className="text-sm text-[#C7D6E2] pt-1">
                                <strong>{inq.service_type}</strong> di {inq.project_location}
                                {inq.area_m2 ? ` · ${inq.area_m2.toLocaleString('id-ID')} m²` : ''}
                                {inq.estimated_budget ? ` · Estimasi: ${inq.estimated_budget}` : ''}
                              </p>
                              <p className="text-sm text-[#C2D0DE] leading-relaxed">{inq.message}</p>
                              {inq.internal_notes && (
                                <p className="text-xs text-[#98ACC0] pt-1">
                                  Catatan internal: {inq.internal_notes}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {offerTemplates && (
                                <a
                                  href={`https://wa.me/${inq.phone.replace(/[^0-9]/g, '').replace(/^0/, '62')}?text=${encodeURIComponent(
                                    applyOfferTemplate(offerTemplates.whatsappBody, {
                                      nama: inq.full_name,
                                      layanan: inq.service_type,
                                      estimasi: inq.estimated_budget || 'Estimasi awal proyek Anda',
                                      brand: settings?.brand_name || 'PT Matrix Karya Konstruksi',
                                      telepon: settings?.phone || '0877-2177-0079',
                                    })
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-600 rounded-md transition-colors"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>WA Klien</span>
                                </a>
                              )}
                              {mailerInfo?.configured ? (
                                <button
                                  type="button"
                                  disabled={resendingInquiryId === inq.id}
                                  onClick={() => handleResendInquiryEmail(inq.id)}
                                  className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                                >
                                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{resendingInquiryId === inq.id ? 'Mengirim...' : 'Kirim ke Email'}</span>
                                </button>
                              ) : (
                                <a
                                  href={`mailto:${encodeURIComponent(settings?.email || 'mds.solution91@gmail.com')}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`}
                                  className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-md transition-colors"
                                >
                                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Kirim ke Email</span>
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => setEditingInquiry({ ...inq })}
                                className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors cursor-pointer"
                                aria-label={`Ubah status penawaran ${refCode}`}
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Ubah Status</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteInquiry(inq.id)}
                                className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-md transition-colors cursor-pointer"
                                aria-label={`Hapus penawaran ${refCode}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* VISITOR SESSIONS & PROSPECTS */}
              {activeTab === 'visitors' && (() => {
                const todayKey = new Date().toISOString().slice(0, 10);
                const todayCount = visitorSessions.filter((v) =>
                  v.started_at.slice(0, 10) === todayKey
                ).length;
                const avgDuration = visitorSessions.length > 0
                  ? Math.round(
                      visitorSessions.reduce((acc, cur) => acc + cur.duration_seconds, 0) /
                        visitorSessions.length
                    )
                  : 0;
                const q = visitorSearch.trim().toLowerCase();
                const filteredVisitors = visitorSessions.filter((v) => {
                  if (visitorFilter === 'leads' && !v.visitor_email) return false;
                  if (visitorFilter === 'anonymous' && v.visitor_email) return false;
                  if (!q) return true;
                  return (
                    v.visitor_name.toLowerCase().includes(q) ||
                    v.visitor_email.toLowerCase().includes(q) ||
                    v.visitor_phone.toLowerCase().includes(q) ||
                    v.interest_summary.toLowerCase().includes(q) ||
                    v.pages_viewed.some((p) => p.toLowerCase().includes(q))
                  );
                });

                return (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">
                          Kunjungan &amp; Prospek Pengunjung
                        </h2>
                        <p className="mt-1 text-sm text-[#C2D0DE]">
                          Rekaman jam masuk, jam keluar, halaman yang dilihat, serta email pengunjung dari estimasi RAB dan formulir penawaran.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => loadOverview()}
                          disabled={loadingData}
                          className="inline-flex items-center gap-2 min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-[#EEF3F8] bg-[#12343B] border border-[#26606C] rounded-md hover:bg-[#17434D] cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} aria-hidden="true" />
                          <span>Muat Ulang</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadVisitorsCsv(filteredVisitors)}
                          disabled={filteredVisitors.length === 0}
                          className="inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 text-xs font-medium text-white bg-[#B45309] hover:bg-[#C9620D] disabled:opacity-50 rounded-md cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Unduh CSV</span>
                        </button>
                      </div>
                    </div>

                    {dbInfo?.mode === 'mysql' && !visitorMysqlReady && (
                      <div className="rounded-lg border border-amber-500/40 bg-amber-950/35 p-4 text-xs md:text-sm text-amber-100">
                        Tabel <span className="font-mono font-semibold">visitor_sessions</span> belum tersedia di MySQL VPS Anda (sementara disimpan di memori server). Impor pembaruan skema SQL dari tab <button type="button" onClick={() => setActiveTab('mysql')} className="underline font-semibold cursor-pointer">MySQL &amp; SMTP</button> agar riwayat kunjungan tersimpan permanen di database.
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <button
                        type="button"
                        onClick={() => setVisitorFilter('all')}
                        className="text-left bg-gradient-to-br from-blue-600 via-indigo-700 to-blue-900 border border-blue-400/30 shadow-lg shadow-blue-700/20 hover:brightness-110 rounded-xl p-5 transition-all cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-medium text-blue-100">Total Kunjungan Tercatat</p>
                            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-white">
                              {visitorSessions.length}
                            </p>
                            <p className="mt-1.5 text-xs text-blue-100/90">Seluruh sesi pengunjung</p>
                          </div>
                          <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                            <Users className="w-5 h-5 text-white" aria-hidden="true" />
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setVisitorFilter('leads')}
                        className="text-left bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 border border-emerald-500/30 shadow-lg shadow-emerald-700/20 hover:brightness-110 rounded-xl p-5 transition-all cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-medium text-emerald-100">Prospek Punya Kontak</p>
                            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-white">
                              {visitorLeadCount}
                            </p>
                            <p className="mt-1.5 text-xs text-emerald-100/90">Email atau WA tersedia</p>
                          </div>
                          <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                            <UserCheck className="w-5 h-5 text-white" aria-hidden="true" />
                          </div>
                        </div>
                      </button>

                      <div className="bg-gradient-to-br from-amber-500 via-amber-600 to-orange-700 border border-amber-400/30 shadow-lg shadow-amber-600/20 rounded-xl p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-medium text-amber-100">Rata-rata Durasi Sesi</p>
                            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-white">
                              {formatDurationId(avgDuration)}
                            </p>
                            <p className="mt-1.5 text-xs text-amber-100/90">Lama interaksi di situs</p>
                          </div>
                          <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                            <Clock className="w-5 h-5 text-white" aria-hidden="true" />
                          </div>
                        </div>
                      </div>

                      <div className="bg-gradient-to-br from-purple-600 via-purple-700 to-pink-800 border border-purple-400/30 shadow-lg shadow-purple-700/20 rounded-xl p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-medium text-purple-100">Kunjungan Hari Ini</p>
                            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-white">
                              {todayCount}
                            </p>
                            <p className="mt-1.5 text-xs text-purple-100/90">Aktivitas pengunjung hari ini</p>
                          </div>
                          <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                            <CalendarClock className="w-5 h-5 text-white" aria-hidden="true" />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-1 p-1 bg-[#12343B] border border-[#1F535E] rounded-md self-start">
                        <button
                          type="button"
                          onClick={() => setVisitorFilter('all')}
                          className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                            visitorFilter === 'all' ? 'bg-[#B45309] text-white' : 'text-[#C2D0DE] hover:text-white'
                          }`}
                        >
                          Semua ({visitorSessions.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setVisitorFilter('leads')}
                          className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                            visitorFilter === 'leads' ? 'bg-[#B45309] text-white' : 'text-[#C2D0DE] hover:text-white'
                          }`}
                        >
                          Punya Email / WA ({visitorLeadCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => setVisitorFilter('anonymous')}
                          className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                            visitorFilter === 'anonymous' ? 'bg-[#B45309] text-white' : 'text-[#C2D0DE] hover:text-white'
                          }`}
                        >
                          Anonim ({visitorSessions.length - visitorLeadCount})
                        </button>
                      </div>

                      <div className="relative w-full sm:w-72">
                        <Search className="w-4 h-4 text-[#7C93AA] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                        <input
                          type="search"
                          value={visitorSearch}
                          onChange={(e) => setVisitorSearch(e.target.value)}
                          placeholder="Cari nama, email, atau halaman..."
                          className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-sm bg-[#12343B] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                    </div>

                    <div className="bg-[#12343B] border border-[#1F535E] rounded-lg overflow-x-auto">
                      {filteredVisitors.length === 0 ? (
                        <div className="p-8 text-center">
                          <p className="text-sm text-[#C2D0DE]">
                            {visitorSessions.length === 0
                              ? 'Belum ada sesi kunjungan yang tercatat. Kunjungan baru otomatis tercatat saat halaman situs utama dibuka.'
                              : 'Tidak ada catatan kunjungan yang cocok dengan filter atau pencarian.'}
                          </p>
                        </div>
                      ) : (
                        <table className="w-full text-sm text-left">
                          <thead className="bg-[#000000] text-xs text-[#C2D0DE] border-b border-[#1F535E]">
                            <tr>
                              <th className="py-3 px-5 font-medium">Waktu Masuk &amp; Keluar</th>
                              <th className="py-3 px-4 font-medium">Durasi</th>
                              <th className="py-3 px-4 font-medium">Pengunjung &amp; Kontak</th>
                              <th className="py-3 px-4 font-medium">Halaman Dilihat &amp; Minat</th>
                              <th className="py-3 px-4 font-medium">Status</th>
                              <th className="py-3 px-5 font-medium text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#1F535E]">
                            {filteredVisitors.map((v) => {
                              const startDate = new Date(v.started_at);
                              const endDate = new Date(v.ended_at);
                              const dateLabel = startDate.toLocaleDateString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              });
                              const timeStart = startDate.toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                              });
                              const timeEnd = endDate.toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                              });
                              const hasContact = Boolean(v.visitor_email);

                              return (
                                <tr key={v.id} className="hover:bg-[#17434D] align-top">
                                  <td className="py-3.5 px-5 whitespace-nowrap">
                                    <div className="text-xs font-medium text-[#EEF3F8]">{dateLabel}</div>
                                    <div className="text-xs font-mono tabular-nums text-[#C7D6E2] mt-0.5">
                                      {timeStart} — {timeEnd}
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap font-mono text-xs tabular-nums text-[#F5B971]">
                                    {formatDurationId(v.duration_seconds)}
                                  </td>
                                  <td className="py-3.5 px-4 min-w-[200px]">
                                    <div className="font-medium text-[#EEF3F8]">
                                      {v.visitor_name || (hasContact ? v.visitor_email : 'Pengunjung Anonim')}
                                    </div>
                                    {hasContact ? (
                                      <div className="text-xs font-mono text-[#C7D6E2] mt-0.5 break-all">
                                        {v.visitor_email}
                                        {v.visitor_phone ? ` · ${v.visitor_phone}` : ''}
                                      </div>
                                    ) : (
                                      <div className="text-xs text-[#98ACC0] mt-0.5">
                                        Belum mengisi kontak
                                      </div>
                                    )}
                                    <div className="text-xs text-[#98ACC0] mt-1">
                                      {v.device_type} · {v.referrer || 'Langsung'}
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-4 max-w-sm">
                                    <div className="text-xs text-[#C7D6E2] leading-relaxed">
                                      {v.pages_viewed.length > 0 ? v.pages_viewed.join(' · ') : 'Beranda'}
                                    </div>
                                    {v.interest_summary && (
                                      <p className="mt-1 text-xs font-medium text-[#F5B971] leading-snug">
                                        {v.lead_source}: {v.interest_summary}
                                      </p>
                                    )}
                                    {v.notes && (
                                      <p className="mt-1 text-xs text-[#98ACC0]">Catatan: {v.notes}</p>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-[#EEF3F8]">
                                    {hasContact ? v.follow_up_status : 'Anonim'}
                                  </td>
                                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center justify-end gap-2">
                                      {hasContact && (() => {
                                        const tplVars = {
                                          nama: v.visitor_name || 'Bapak/Ibu',
                                          layanan: v.lead_source || 'Konstruksi',
                                          estimasi: v.interest_summary || 'Konsultasi proyek Anda',
                                          brand: settings?.brand_name || 'PT Matrix Karya Konstruksi',
                                          telepon: settings?.phone || '0877-2177-0079',
                                        };
                                        const subjectText = offerTemplates
                                          ? applyOfferTemplate(offerTemplates.emailSubject, tplVars)
                                          : `Penawaran Konstruksi — ${tplVars.brand}`;
                                        const bodyText = offerTemplates
                                          ? applyOfferTemplate(offerTemplates.emailBody, tplVars)
                                          : `Halo ${tplVars.nama},\n\nTerima kasih telah mengunjungi ${tplVars.brand} (${tplVars.estimasi}). Tim kami siap membantu konsultasi dan penyusunan RAB resmi.`;
                                        const waBodyText = offerTemplates
                                          ? applyOfferTemplate(offerTemplates.whatsappBody, tplVars)
                                          : bodyText;

                                        return (
                                          <>
                                            <a
                                              href={`mailto:${encodeURIComponent(v.visitor_email)}?subject=${encodeURIComponent(subjectText)}&body=${encodeURIComponent(bodyText)}`}
                                              className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-md transition-colors"
                                            >
                                              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                              <span>Tawarkan</span>
                                            </a>
                                            {v.visitor_phone && (
                                              <a
                                                href={`https://wa.me/${v.visitor_phone.replace(/[^0-9]/g, '').replace(/^0/, '62')}?text=${encodeURIComponent(waBodyText)}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-600 rounded-md transition-colors"
                                              >
                                                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                                                <span>WA</span>
                                              </a>
                                            )}
                                          </>
                                        );
                                      })()}
                                      <button
                                        type="button"
                                        onClick={() => setEditingVisitor({ ...v })}
                                        className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors cursor-pointer"
                                      >
                                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Koreksi</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteVisitor(v.id)}
                                        className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-md transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Hapus</span>
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* ARTICLES CRUD */}
              {activeTab === 'articles' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">Artikel &amp; Laporan</h2>
                      <p className="mt-1 text-sm text-[#C2D0DE]">Publikasikan pembaruan proyek dan catatan teknis.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingArticle({
                          title: '',
                          category: 'Berita Proyek',
                          excerpt: '',
                          body: '',
                          read_minutes: 4,
                          author_name: 'Tim Redaksi',
                          published_at: new Date().toISOString().slice(0, 10),
                          is_published: true,
                        })
                      }
                      className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Tulis Artikel</span>
                    </button>
                  </div>

                  <div className="bg-[#12343B] border border-[#1F535E] rounded-lg divide-y divide-[#1F535E]">
                    {articles.map((a) => (
                      <div key={a.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="max-w-2xl">
                          <p className="text-xs text-[#98ACC0]">
                            {a.category} · {a.published_at} · {a.is_published ? 'Terbit' : 'Draf'}
                          </p>
                          <h3 className="text-base font-semibold text-[#EEF3F8] mt-0.5">{a.title}</h3>
                          <p className="text-sm text-[#C2D0DE] mt-1">{a.excerpt}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingArticle({ ...a })}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors cursor-pointer"
                            aria-label={`Koreksi ${a.title}`}
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Koreksi</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteArticle(a.id, a.title)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-md transition-colors cursor-pointer"
                            aria-label={`Hapus ${a.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* COMPANY SETTINGS */}
              {activeTab === 'settings' && settings && (
                <form onSubmit={handleSaveSettings} className="space-y-6 max-w-3xl">
                  <div>
                    <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">Profil Perusahaan</h2>
                    <p className="mt-1 text-sm text-[#C2D0DE]">
                      Ubah headline beranda, angka pencapaian, dan informasi kontak secara dinamis.
                    </p>
                  </div>

                  <div className="bg-[#12343B] border border-[#1F535E] rounded-lg p-6 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-[#EEF3F8] mb-1">Nama Merek</label>
                        <input
                          type="text"
                          required
                          value={settings.brand_name}
                          onChange={(e) => setSettings({ ...settings, brand_name: e.target.value })}
                          className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[#EEF3F8] mb-1">Nama Badan Hukum</label>
                        <input
                          type="text"
                          required
                          value={settings.legal_name}
                          onChange={(e) => setSettings({ ...settings, legal_name: e.target.value })}
                          className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#EEF3F8] mb-1">Keterangan Sertifikasi (Hero)</label>
                      <input
                        type="text"
                        value={settings.hero_badge}
                        onChange={(e) => setSettings({ ...settings, hero_badge: e.target.value })}
                        className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#EEF3F8] mb-1">Headline Utama</label>
                      <input
                        type="text"
                        required
                        value={settings.hero_headline}
                        onChange={(e) => setSettings({ ...settings, hero_headline: e.target.value })}
                        className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#EEF3F8] mb-1">Subheadline</label>
                      <textarea
                        rows={3}
                        required
                        value={settings.hero_subheadline}
                        onChange={(e) => setSettings({ ...settings, hero_subheadline: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                    </div>

                    <ImageUploadField
                      label="Logo Perusahaan"
                      value={settings.logo_url}
                      onChange={(url) => setSettings({ ...settings, logo_url: url })}
                      token={token}
                      presets={IMAGE_PRESETS}
                      uploadedGallery={uploadedGallery}
                      onUploaded={handleMediaUploaded}
                    />

                    <ImageUploadField
                      label="Foto Latar Utama (Hero)"
                      value={settings.hero_image_url}
                      onChange={(url) => setSettings({ ...settings, hero_image_url: url })}
                      token={token}
                      presets={IMAGE_PRESETS}
                      uploadedGallery={uploadedGallery}
                      onUploaded={handleMediaUploaded}
                    />

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                      <div>
                        <label className="block text-xs font-medium text-[#C7D6E2] mb-1">KPI 1 Nilai</label>
                        <input
                          type="text"
                          value={settings.kpi_projects}
                          onChange={(e) => setSettings({ ...settings, kpi_projects: e.target.value })}
                          className="w-full px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#C7D6E2] mb-1">KPI 2 Nilai</label>
                        <input
                          type="text"
                          value={settings.kpi_years}
                          onChange={(e) => setSettings({ ...settings, kpi_years: e.target.value })}
                          className="w-full px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#C7D6E2] mb-1">KPI 3 Nilai</label>
                        <input
                          type="text"
                          value={settings.kpi_ontime}
                          onChange={(e) => setSettings({ ...settings, kpi_ontime: e.target.value })}
                          className="w-full px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#C7D6E2] mb-1">KPI 4 Nilai</label>
                        <input
                          type="text"
                          value={settings.kpi_cert}
                          onChange={(e) => setSettings({ ...settings, kpi_cert: e.target.value })}
                          className="w-full px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div>
                        <label className="block text-sm font-medium text-[#EEF3F8] mb-1">Telepon</label>
                        <input
                          type="text"
                          value={settings.phone}
                          onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                          className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[#EEF3F8] mb-1">Email</label>
                        <input
                          type="email"
                          required
                          value={settings.email}
                          onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                          className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                        <p className="mt-1.5 text-xs text-[#98ACC0]">
                          Digunakan sebagai tujuan notifikasi penawaran masuk.{' '}
                          <button
                            type="button"
                            onClick={() => setActiveTab('mysql')}
                            className="text-[#F5B971] hover:underline font-medium cursor-pointer"
                          >
                            Atur SMTP_HOST, SMTP_PORT &amp; SMTP_SECURE →
                          </button>
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#EEF3F8] mb-1">Alamat Kantor</label>
                      <input
                        type="text"
                        value={settings.address}
                        onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                        className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#EEF3F8] mb-1">Ringkasan Tentang Perusahaan</label>
                      <textarea
                        rows={3}
                        required
                        value={settings.about_summary}
                        onChange={(e) => setSettings({ ...settings, about_summary: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="submit"
                        className="min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] cursor-pointer"
                      >
                        Simpan Perubahan
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* SURVEY BOOKINGS TAB */}
              {activeTab === 'surveys' && (
                <AdminSurveysTab
                  surveys={surveyBookings}
                  whatsapp={settings?.whatsapp || settings?.phone || ''}
                  onRefresh={loadOverview}
                  authHeaders={authHeaders}
                  notify={notify}
                />
              )}

              {/* COMMERCIAL: ESTIMATOR RATES & QUICK OFFER TEMPLATES */}
              {activeTab === 'commercial' && estimatorConfig && offerTemplates && (
                <AdminCommercialTab
                  canEditRates={activeRole === 'super_admin'}
                  estimatorConfig={estimatorConfig}
                  offerTemplates={offerTemplates}
                  onSaveEstimator={handleSaveEstimator}
                  onSaveTemplates={handleSaveTemplates}
                />
              )}

              {/* TRUST, CLIENTS & WORKFLOW/FAQ */}
              {activeTab === 'trust_faq' && trustData && workflowFaq && (
                <AdminTrustFaqTab
                  trustData={trustData}
                  workflowFaq={workflowFaq}
                  onSaveTrust={handleSaveTrust}
                  onSaveWorkflowFaq={handleSaveWorkflowFaq}
                />
              )}

              {/* MULTI-ACCOUNT STAFF & AUDIT LOG */}
              {activeTab === 'users' && activeRole === 'super_admin' && (
                <AdminUsersTab
                  users={adminUsers}
                  auditLogs={auditLogs}
                  onRefresh={loadOverview}
                  authHeaders={authHeaders}
                  notify={notify}
                />
              )}

              {/* MYSQL VPS SETUP TAB */}
              {activeTab === 'mysql' && (
                <div className="space-y-6 max-w-4xl">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">Koneksi MySQL VPS</h2>
                      <p className="mt-1 text-sm text-[#C2D0DE]">
                        Status koneksi server dan file SQL siap impor untuk deployment di VPS Anda.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleTestDb}
                      disabled={checkingDb}
                      className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-sm font-medium text-[#EEF3F8] bg-[#12343B] border border-[#26606C] rounded-md hover:bg-[#17434D] cursor-pointer"
                    >
                      <RefreshCw className={`w-4 h-4 ${checkingDb ? 'animate-spin' : ''}`} aria-hidden="true" />
                      <span>Uji Koneksi</span>
                    </button>
                  </div>

                  {dbInfo && (
                    <div className="bg-[#12343B] border border-[#1F535E] rounded-lg p-6 space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-xs text-[#98ACC0]">Mode Aktif</p>
                          <p className="mt-0.5 font-semibold text-[#EEF3F8]">
                            {dbInfo.mode === 'mysql' ? 'MySQL VPS' : 'Preview Lokal'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#98ACC0]">Status</p>
                          <p className={`mt-0.5 font-semibold ${dbInfo.connected ? 'text-emerald-400' : 'text-[#F5B971]'}`}>
                            {dbInfo.connected ? 'Terhubung' : 'Belum terhubung'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#98ACC0]">Nama Database</p>
                          <p className="mt-0.5 font-mono text-[#EEF3F8]">{dbInfo.database}</p>
                        </div>
                        <div>
                          <p className="text-xs text-[#98ACC0]">Latensi</p>
                          <p className="mt-0.5 font-mono tabular-nums text-[#EEF3F8]">
                            {dbInfo.latencyMs !== null ? `${dbInfo.latencyMs} ms` : '-'}
                          </p>
                        </div>
                      </div>
                      <p className="pt-3 border-t border-[#1F535E] text-sm text-[#C2D0DE] leading-relaxed">
                        {dbInfo.message}
                      </p>
                    </div>
                  )}

                  {mailerInfo && (
                    <div className="bg-[#12343B] border border-[#1F535E] rounded-lg p-6 space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <h3 className="text-base font-semibold text-[#EEF3F8]">
                            Pengaturan &amp; Notifikasi Email Otomatis (SMTP)
                          </h3>
                          <p className="text-xs text-[#98ACC0] mt-0.5">
                            Tujuan pengiriman penawaran masuk:{' '}
                            <span className="font-mono text-[#EEF3F8]">{settings?.email || 'mds.solution91@gmail.com'}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleTestEmail}
                          disabled={testingEmail}
                          className="inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{testingEmail ? 'Mengirim Uji...' : 'Uji Kirim Email'}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 p-4 rounded-md bg-[#000000] border border-[#1F535E] text-sm">
                        <div>
                          <p className="text-xs text-[#98ACC0]">Status SMTP</p>
                          <p className={`mt-0.5 font-semibold ${mailerInfo.configured ? 'text-emerald-400' : 'text-[#F5B971]'}`}>
                            {mailerInfo.configured ? 'Aktif' : 'Belum aktif (.env)'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#98ACC0]">SMTP_HOST</p>
                          <p className="mt-0.5 font-mono text-[#EEF3F8] break-all">
                            {mailerInfo.host || '-'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#98ACC0]">SMTP_PORT</p>
                          <p className="mt-0.5 font-mono tabular-nums text-[#EEF3F8]">
                            {mailerInfo.port || '-'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#98ACC0]">SMTP_SECURE</p>
                          <p className="mt-0.5 font-mono text-[#EEF3F8]">
                            {mailerInfo.secure ? 'true (SSL/TLS)' : 'false (STARTTLS)'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#98ACC0]">Pengirim (From)</p>
                          <p className="mt-0.5 font-mono text-[#EEF3F8] truncate">
                            {mailerInfo.from || '-'}
                          </p>
                        </div>
                      </div>

                      <form onSubmit={handleSaveSmtpConfig} className="space-y-4 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label htmlFor="smtp-host-input" className="block text-xs font-medium text-[#C7D6E2] mb-1">
                              SMTP_HOST
                            </label>
                            <input
                              id="smtp-host-input"
                              type="text"
                              required
                              value={smtpHost}
                              onChange={(e) => setSmtpHost(e.target.value)}
                              placeholder="smtp.gmail.com"
                              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                            />
                          </div>
                          <div>
                            <label htmlFor="smtp-port-input" className="block text-xs font-medium text-[#C7D6E2] mb-1">
                              SMTP_PORT
                            </label>
                            <input
                              id="smtp-port-input"
                              type="number"
                              min={1}
                              max={65535}
                              required
                              value={smtpPort}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSmtpPort(val);
                                if (val === '465') setSmtpSecure(true);
                                if (val === '587') setSmtpSecure(false);
                              }}
                              placeholder="465"
                              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                            />
                          </div>
                          <div>
                            <label htmlFor="smtp-secure-input" className="block text-xs font-medium text-[#C7D6E2] mb-1">
                              SMTP_SECURE
                            </label>
                            <select
                              id="smtp-secure-input"
                              value={smtpSecure ? 'true' : 'false'}
                              onChange={(e) => setSmtpSecure(e.target.value === 'true')}
                              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                            >
                              <option value="true">true — SSL/TLS (Port 465)</option>
                              <option value="false">false — STARTTLS (Port 587)</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-xs text-[#98ACC0]">
                            Kredensial akun (<span className="font-mono text-[#C7D6E2]">SMTP_USER</span> &amp;{' '}
                            <span className="font-mono text-[#C7D6E2]">SMTP_PASS</span>) tetap disimpan aman di file{' '}
                            <span className="font-mono text-[#C7D6E2]">.env</span> server.
                          </p>
                          <button
                            type="submit"
                            disabled={savingSmtp}
                            className="inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 text-xs font-medium text-white bg-[#B45309] hover:bg-[#C9620D] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                          >
                            <span>{savingSmtp ? 'Menyimpan...' : 'Simpan Pengaturan SMTP'}</span>
                          </button>
                        </div>
                      </form>

                      <p className="pt-3 border-t border-[#1F535E] text-sm text-[#C2D0DE] leading-relaxed">
                        {mailerInfo.message}
                      </p>
                    </div>
                  )}

                  <div className="bg-[#12343B] border border-[#1F535E] rounded-lg p-6">
                    <div className="flex items-center justify-between gap-4 mb-3">
                      <h3 className="text-base font-semibold text-[#EEF3F8]">Contoh Konfigurasi .env di VPS</h3>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(ENV_SAMPLE);
                          setCopiedEnv(true);
                          window.setTimeout(() => setCopiedEnv(false), 2000);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C7D6E2] hover:text-[#EEF3F8] cursor-pointer"
                      >
                        {copiedEnv ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedEnv ? 'Disalin' : 'Salin'}</span>
                      </button>
                    </div>
                    <pre className="p-4 rounded-md bg-[#000000] border border-[#1F535E] text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                      {ENV_SAMPLE}
                    </pre>
                  </div>

                  <div className="bg-[#12343B] border border-[#1F535E] rounded-lg p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
                      <div>
                        <h3 className="text-base font-semibold text-[#EEF3F8]">Skema Tabel (database/mysql_schema.sql)</h3>
                        <p className="text-xs text-[#98ACC0] mt-0.5">
                          13 tabel relasional InnoDB UTF-8 siap diimpor ke MySQL 8.0+ / MariaDB.
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (!schemaSql) return;
                            navigator.clipboard?.writeText(schemaSql);
                            setCopiedSql(true);
                            window.setTimeout(() => setCopiedSql(false), 2000);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C7D6E2] hover:text-[#EEF3F8] cursor-pointer"
                        >
                          {copiedSql ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedSql ? 'Disalin' : 'Salin SQL'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={downloadSchemaSql}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Unduh .sql</span>
                        </button>
                      </div>
                    </div>
                    <pre className="p-4 rounded-md bg-[#000000] text-slate-100 text-xs font-mono overflow-x-auto max-h-80 leading-relaxed">
                      {schemaSql || 'Memuat skema SQL...'}
                    </pre>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Modal: Edit/Add Project */}
      {editingProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 p-4"
          onClick={() => setEditingProject(null)}
        >
          <form
            onSubmit={handleSaveProject}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#12343B] rounded-lg border border-[#1F535E] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#EEF3F8]">
                {editingProject.id ? 'Edit Proyek' : 'Tambah Proyek Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#98ACC0] hover:text-[#EEF3F8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Judul Proyek</label>
                <input
                  type="text"
                  required
                  value={editingProject.title || ''}
                  onChange={(e) => setEditingProject({ ...editingProject, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Kategori</label>
                <select
                  value={editingProject.category || 'Komersial'}
                  onChange={(e) =>
                    setEditingProject({ ...editingProject, category: e.target.value as ProjectCategory })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                >
                  <option value="Komersial">Komersial</option>
                  <option value="Industri">Industri</option>
                  <option value="Hunian">Hunian</option>
                  <option value="Infrastruktur">Infrastruktur</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Lokasi</label>
                <input
                  type="text"
                  required
                  value={editingProject.location || ''}
                  onChange={(e) => setEditingProject({ ...editingProject, location: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Tahun</label>
                <input
                  type="number"
                  required
                  value={editingProject.year || 2026}
                  onChange={(e) => setEditingProject({ ...editingProject, year: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Luas (m²)</label>
                <input
                  type="number"
                  value={editingProject.area_m2 ?? 0}
                  onChange={(e) => setEditingProject({ ...editingProject, area_m2: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Pemberi Tugas / Klien</label>
                <input
                  type="text"
                  value={editingProject.client_name || ''}
                  onChange={(e) => setEditingProject({ ...editingProject, client_name: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Nilai Kontrak</label>
                <input
                  type="text"
                  placeholder="Contoh: Rp 45 Miliar"
                  value={editingProject.budget_label || ''}
                  onChange={(e) => setEditingProject({ ...editingProject, budget_label: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Status</label>
                <select
                  value={editingProject.status || 'Berjalan'}
                  onChange={(e) =>
                    setEditingProject({ ...editingProject, status: e.target.value as ProjectStatus })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                >
                  <option value="Selesai">Selesai</option>
                  <option value="Berjalan">Berjalan</option>
                  <option value="Perencanaan">Perencanaan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Progres (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={editingProject.progress_pct ?? 100}
                  onChange={(e) =>
                    setEditingProject({ ...editingProject, progress_pct: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Durasi (bulan)</label>
                <input
                  type="number"
                  min={1}
                  value={editingProject.duration_months ?? 12}
                  onChange={(e) =>
                    setEditingProject({ ...editingProject, duration_months: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div className="sm:col-span-2">
                <ImageUploadField
                  label="Foto Proyek Utama (Sesudah / Saat Ini)"
                  value={editingProject.image_url || IMAGE_PRESETS[0].url}
                  onChange={(url) => setEditingProject({ ...editingProject, image_url: url })}
                  token={token}
                  presets={IMAGE_PRESETS}
                  uploadedGallery={uploadedGallery}
                  onUploaded={handleMediaUploaded}
                />
              </div>
              <div className="sm:col-span-2">
                <ImageUploadField
                  label="Foto Kondisi Awal (Before — Opsional untuk Slider Before-After)"
                  allowEmpty
                  value={editingProject.before_image_url || ''}
                  onChange={(url) => setEditingProject({ ...editingProject, before_image_url: url })}
                  token={token}
                  presets={IMAGE_PRESETS}
                  uploadedGallery={uploadedGallery}
                  onUploaded={handleMediaUploaded}
                />
              </div>
            </div>

            {/* Dokumentasi Progres Tahap Konstruksi */}
            <div className="bg-[#0A1E22] border border-[#1F535E] rounded-md p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#EEF3F8]">
                  Galeri Dokumentasi Tahap Konstruksi ({(editingProject.progress_gallery || []).length}/8)
                </span>
                <button
                  type="button"
                  disabled={(editingProject.progress_gallery || []).length >= 8}
                  onClick={() => {
                    const current: ProjectProgressPhoto[] = editingProject.progress_gallery || [];
                    setEditingProject({
                      ...editingProject,
                      progress_gallery: [
                        ...current,
                        {
                          stage: `Tahap ${current.length + 1}`,
                          caption: '',
                          image_url: IMAGE_PRESETS[0].url,
                        },
                      ],
                    });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Foto Progres
                </button>
              </div>

              {(editingProject.progress_gallery || []).map((item, idx) => (
                <div key={idx} className="bg-[#000000] border border-[#26606C] rounded p-3 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.stage}
                      onChange={(e) => {
                        const next = [...(editingProject.progress_gallery || [])];
                        next[idx] = { ...item, stage: e.target.value };
                        setEditingProject({ ...editingProject, progress_gallery: next });
                      }}
                      placeholder="Nama tahap (misal: Pondasi)"
                      className="w-40 px-2.5 py-1.5 text-xs font-medium bg-[#12343B] text-white border border-[#26606C] rounded"
                    />
                    <input
                      type="text"
                      value={item.caption}
                      onChange={(e) => {
                        const next = [...(editingProject.progress_gallery || [])];
                        next[idx] = { ...item, caption: e.target.value };
                        setEditingProject({ ...editingProject, progress_gallery: next });
                      }}
                      placeholder="Keterangan singkat tahap..."
                      className="flex-1 px-2.5 py-1.5 text-xs bg-[#12343B] text-white border border-[#26606C] rounded"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = (editingProject.progress_gallery || []).filter((_, i) => i !== idx);
                        setEditingProject({ ...editingProject, progress_gallery: next });
                      }}
                      className="p-1.5 bg-red-600 hover:bg-red-500 text-white rounded cursor-pointer"
                      aria-label="Hapus foto progres"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <ImageUploadField
                    label={`Foto ${item.stage || `Tahap ${idx + 1}`}`}
                    value={item.image_url}
                    onChange={(url) => {
                      const next = [...(editingProject.progress_gallery || [])];
                      next[idx] = { ...item, image_url: url };
                      setEditingProject({ ...editingProject, progress_gallery: next });
                    }}
                    token={token}
                    presets={IMAGE_PRESETS}
                    uploadedGallery={uploadedGallery}
                    onUploaded={handleMediaUploaded}
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Ringkasan</label>
              <textarea
                rows={2}
                required
                value={editingProject.summary || ''}
                onChange={(e) => setEditingProject({ ...editingProject, summary: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Catatan Lingkup Pekerjaan</label>
              <textarea
                rows={2}
                value={editingProject.scope_notes || ''}
                onChange={(e) => setEditingProject({ ...editingProject, scope_notes: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-[#C7D6E2] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editingProject.is_featured)}
                onChange={(e) => setEditingProject({ ...editingProject, is_featured: e.target.checked })}
                className="rounded border-[#26606C]"
              />
              <span>Tampilkan sebagai proyek unggulan di urutan atas</span>
            </label>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-[#C7D6E2] border border-[#26606C] rounded-md cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] cursor-pointer"
              >
                Simpan Proyek
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Edit/Add Service */}
      {editingService && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 p-4"
          onClick={() => setEditingService(null)}
        >
          <form
            onSubmit={handleSaveService}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#12343B] rounded-lg border border-[#1F535E] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#EEF3F8]">
                {editingService.id ? 'Edit Layanan' : 'Tambah Layanan'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#98ACC0] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Kode</label>
                <input
                  type="text"
                  required
                  value={editingService.code || ''}
                  onChange={(e) => setEditingService({ ...editingService, code: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Nama Layanan</label>
                <input
                  type="text"
                  required
                  value={editingService.title || ''}
                  onChange={(e) => setEditingService({ ...editingService, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Deskripsi Singkat</label>
              <textarea
                rows={2}
                required
                value={editingService.short_desc || ''}
                onChange={(e) => setEditingService({ ...editingService, short_desc: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Deskripsi Lengkap</label>
              <textarea
                rows={3}
                required
                value={editingService.full_desc || ''}
                onChange={(e) => setEditingService({ ...editingService, full_desc: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">
                Cakupan Pekerjaan (satu baris per item)
              </label>
              <textarea
                rows={4}
                value={editingService.deliverablesText || ''}
                onChange={(e) =>
                  setEditingService({ ...editingService, deliverablesText: e.target.value })
                }
                className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4">
              <ImageUploadField
                label="Foto Layanan"
                value={editingService.image_url || IMAGE_PRESETS[1].url}
                onChange={(url) => setEditingService({ ...editingService, image_url: url })}
                token={token}
                presets={IMAGE_PRESETS}
                uploadedGallery={uploadedGallery}
                onUploaded={handleMediaUploaded}
              />
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Urutan Tampil</label>
                <input
                  type="number"
                  value={editingService.sort_order ?? 1}
                  onChange={(e) =>
                    setEditingService({ ...editingService, sort_order: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-[#C7D6E2] cursor-pointer">
              <input
                type="checkbox"
                checked={editingService.is_active !== false}
                onChange={(e) => setEditingService({ ...editingService, is_active: e.target.checked })}
              />
              <span>Tampilkan di situs publik</span>
            </label>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-[#C7D6E2] border border-[#26606C] rounded-md cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] cursor-pointer"
              >
                Simpan Layanan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Edit/Add Article */}
      {editingArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 p-4"
          onClick={() => setEditingArticle(null)}
        >
          <form
            onSubmit={handleSaveArticle}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#12343B] rounded-lg border border-[#1F535E] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#EEF3F8]">
                {editingArticle.id ? 'Edit Artikel' : 'Tulis Artikel Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingArticle(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#98ACC0] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Judul</label>
              <input
                type="text"
                required
                value={editingArticle.title || ''}
                onChange={(e) => setEditingArticle({ ...editingArticle, title: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Kategori</label>
                <input
                  type="text"
                  required
                  value={editingArticle.category || ''}
                  onChange={(e) => setEditingArticle({ ...editingArticle, category: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Penulis</label>
                <input
                  type="text"
                  required
                  value={editingArticle.author_name || ''}
                  onChange={(e) => setEditingArticle({ ...editingArticle, author_name: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Tanggal Terbit</label>
                <input
                  type="date"
                  required
                  value={editingArticle.published_at || ''}
                  onChange={(e) => setEditingArticle({ ...editingArticle, published_at: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Ringkasan</label>
              <textarea
                rows={2}
                required
                value={editingArticle.excerpt || ''}
                onChange={(e) => setEditingArticle({ ...editingArticle, excerpt: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Isi Artikel</label>
              <textarea
                rows={6}
                required
                value={editingArticle.body || ''}
                onChange={(e) => setEditingArticle({ ...editingArticle, body: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <label className="inline-flex items-center gap-2 text-sm text-[#C7D6E2] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingArticle.is_published !== false}
                  onChange={(e) =>
                    setEditingArticle({ ...editingArticle, is_published: e.target.checked })
                  }
                />
                <span>Terbitkan ke halaman publik</span>
              </label>
              <div className="flex items-center gap-2 text-xs text-[#C2D0DE]">
                <span>Durasi baca:</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={editingArticle.read_minutes ?? 4}
                  onChange={(e) =>
                    setEditingArticle({ ...editingArticle, read_minutes: Number(e.target.value) })
                  }
                  className="w-16 px-2 py-1 bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706] font-mono"
                />
                <span>mnt</span>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingArticle(null)}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-[#C7D6E2] border border-[#26606C] rounded-md cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] cursor-pointer"
              >
                Simpan Artikel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Update Inquiry Status */}
      {editingInquiry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 p-4"
          onClick={() => setEditingInquiry(null)}
        >
          <form
            onSubmit={handleUpdateInquiry}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#12343B] rounded-lg border border-[#1F535E] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#EEF3F8]">
                Tindak Lanjut #MKK-{String(editingInquiry.id).padStart(4, '0')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingInquiry(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#98ACC0] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Status Penawaran</label>
              <select
                value={editingInquiry.status}
                onChange={(e) =>
                  setEditingInquiry({ ...editingInquiry, status: e.target.value as InquiryStatus })
                }
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              >
                {INQUIRY_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Catatan Internal Tim</label>
              <textarea
                rows={4}
                value={editingInquiry.internal_notes || ''}
                onChange={(e) =>
                  setEditingInquiry({ ...editingInquiry, internal_notes: e.target.value })
                }
                placeholder="Catat hasil survei, jadwal rapat, atau status dokumen RAB."
                className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingInquiry(null)}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-[#C7D6E2] border border-[#26606C] rounded-md cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] cursor-pointer"
              >
                Simpan Status
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Update Visitor Follow-Up */}
      {editingVisitor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 p-4"
          onClick={() => setEditingVisitor(null)}
        >
          <form
            onSubmit={handleUpdateVisitor}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#12343B] rounded-lg border border-[#1F535E] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#EEF3F8]">
                Tindak Lanjut Kunjungan
              </h3>
              <button
                type="button"
                onClick={() => setEditingVisitor(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#98ACC0] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editingVisitor.visitor_email && (
              <p className="text-xs text-[#C7D6E2] font-mono">
                {editingVisitor.visitor_name} · {editingVisitor.visitor_email}
              </p>
            )}

            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Status Tindak Lanjut</label>
              <select
                value={editingVisitor.follow_up_status}
                onChange={(e) =>
                  setEditingVisitor({
                    ...editingVisitor,
                    follow_up_status: e.target.value as VisitorFollowUpStatus,
                  })
                }
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              >
                {VISITOR_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Catatan Evaluasi / Penawaran</label>
              <textarea
                rows={4}
                value={editingVisitor.notes || ''}
                onChange={(e) => setEditingVisitor({ ...editingVisitor, notes: e.target.value })}
                placeholder="Catat hasil kontak, jenis penawaran yang dikirim, atau minat proyek."
                className="w-full px-3 py-2 text-sm bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingVisitor(null)}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-[#C7D6E2] border border-[#26606C] rounded-md cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Confirm Delete */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 p-4"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#12343B] rounded-lg border border-[#1F535E] p-6 shadow-xl"
          >
            <h3 className="text-base font-semibold text-[#EEF3F8]">Konfirmasi Hapus</h3>
            <p className="mt-2 text-sm text-[#C2D0DE]">{confirmDelete.label}</p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[38px] px-4 py-1.5 text-sm font-medium text-[#C7D6E2] border border-[#26606C] rounded-md cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmDelete.onConfirm;
                  setConfirmDelete(null);
                  try {
                    await action();
                  } catch (err) {
                    notify('err', (err as Error).message);
                  }
                }}
                className="min-h-[38px] px-4 py-1.5 text-sm font-medium text-white bg-red-700 rounded-md hover:bg-red-800 cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
