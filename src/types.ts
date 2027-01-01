export type ProjectCategory = 'Komersial' | 'Industri' | 'Hunian' | 'Infrastruktur';
export type ProjectStatus = 'Selesai' | 'Berjalan' | 'Perencanaan';
export type InquiryStatus = 'Baru' | 'Disurvei' | 'Penawaran Dikirim' | 'Disetujui' | 'Arsip';
export type SurveyBookingStatus = 'Menunggu Konfirmasi' | 'Terjadwal' | 'Selesai' | 'Dibatalkan';
export type AdminRole = 'super_admin' | 'marketing' | 'editor';

export interface CompanySettings {
  id: number;
  brand_name: string;
  legal_name: string;
  hero_badge: string;
  hero_headline: string;
  hero_subheadline: string;
  hero_image_url: string;
  logo_url: string;
  kpi_projects: string;
  kpi_projects_label: string;
  kpi_years: string;
  kpi_years_label: string;
  kpi_ontime: string;
  kpi_ontime_label: string;
  kpi_cert: string;
  kpi_cert_label: string;
  about_summary: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  office_hours: string;
}

export interface ServiceItem {
  id: number;
  code: string;
  title: string;
  short_desc: string;
  full_desc: string;
  deliverables: string[];
  image_url: string;
  sort_order: number;
  is_active: boolean;
}

export interface ProjectProgressPhoto {
  stage: string;
  caption: string;
  image_url: string;
}

export interface ProjectItem {
  id: number;
  slug: string;
  title: string;
  category: ProjectCategory;
  location: string;
  year: number;
  area_m2: number;
  client_name: string;
  budget_label: string;
  duration_months: number;
  status: ProjectStatus;
  progress_pct: number;
  summary: string;
  scope_notes: string;
  image_url: string;
  before_image_url?: string;
  progress_gallery?: ProjectProgressPhoto[];
  is_featured: boolean;
}

export interface TestimonialItem {
  id: number;
  client_name: string;
  role_title: string;
  company_name: string;
  project_ref: string;
  quote: string;
  sort_order: number;
  is_active: boolean;
}

export interface ArticleItem {
  id: number;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  body: string;
  read_minutes: number;
  author_name: string;
  published_at: string;
  is_published: boolean;
}

export interface InquiryItem {
  id: number;
  full_name: string;
  company_name: string;
  email: string;
  phone: string;
  service_type: string;
  project_location: string;
  area_m2: number | null;
  estimated_budget: string;
  message: string;
  status: InquiryStatus;
  internal_notes: string;
  created_at: string;
}

export interface EstimatorBuildingConfig {
  id: string;
  label: string;
  service: string;
  baseMin: number;
  baseMax: number;
}

export interface EstimatorSpecConfig {
  id: string;
  label: string;
  multiplier: number;
  desc: string;
}

export interface EstimatorConfig {
  regionNote: string;
  buildingTypes: EstimatorBuildingConfig[];
  specTiers: EstimatorSpecConfig[];
}

export interface LegalCertItem {
  id: string;
  code: string;
  title: string;
  issuer: string;
  validity: string;
}

export interface ClientPartnerItem {
  id: string;
  name: string;
  sector: string;
}

export interface TrustSectionData {
  certifications: LegalCertItem[];
  clients: ClientPartnerItem[];
}

export interface WorkflowStepItem {
  step: string;
  title: string;
  desc: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface WorkflowFaqData {
  workflowSteps: WorkflowStepItem[];
  faqs: FaqItem[];
}

export interface OfferTemplateConfig {
  emailSubject: string;
  emailBody: string;
  whatsappBody: string;
}

export interface SurveyBookingItem {
  id: number;
  full_name: string;
  company_name: string;
  email: string;
  phone: string;
  service_type: string;
  project_location: string;
  survey_date: string;
  time_slot: string;
  notes: string;
  status: SurveyBookingStatus;
  internal_notes: string;
  created_at: string;
}

export interface AdminUserItem {
  id: number;
  username: string;
  display_name: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
}

export interface AdminAuditLogItem {
  id: number;
  actor_name: string;
  actor_role: string;
  action_label: string;
  target_info: string;
  created_at: string;
}

export interface AnalyticsOverview {
  dailyTrend: Array<{ date: string; label: string; visits: number; leads: number }>;
  topServices: Array<{ name: string; count: number }>;
  deviceBreakdown: Array<{ device: string; count: number }>;
  conversionRatePct: number;
}

export interface SiteDataBundle {
  settings: CompanySettings;
  services: ServiceItem[];
  projects: ProjectItem[];
  testimonials: TestimonialItem[];
  articles: ArticleItem[];
  estimatorConfig: EstimatorConfig;
  trustData: TrustSectionData;
  workflowFaq: WorkflowFaqData;
}

export interface AdminAuthStatus {
  authenticated: boolean;
  needsSetup: boolean;
  envPasscodeConfigured: boolean;
  storageMode: 'mysql' | 'preview';
  role: AdminRole | null;
  displayName: string;
  username: string;
}

export interface DbDiagnostics {
  mode: 'mysql' | 'preview';
  configured: boolean;
  connected: boolean;
  database: string;
  hostConfigured: boolean;
  latencyMs: number | null;
  message: string;
}

export interface MailerDiagnostics {
  configured: boolean;
  host: string;
  port: number;
  secure: boolean;
  userConfigured: boolean;
  from: string;
  message: string;
}

export type VisitorFollowUpStatus =
  | 'Belum Dihubungi'
  | 'Sudah Dihubungi'
  | 'Tertarik'
  | 'Selesai';

export type VisitorDeviceType = 'Desktop' | 'Mobile' | 'Tablet';

export interface VisitorSessionItem {
  id: number;
  session_key: string;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  pages_viewed: string[];
  device_type: VisitorDeviceType;
  referrer: string;
  visitor_name: string;
  visitor_email: string;
  visitor_phone: string;
  lead_source: string;
  interest_summary: string;
  marketing_consent: boolean;
  follow_up_status: VisitorFollowUpStatus;
  notes: string;
}

export interface MediaFileItem {
  url: string;
  name: string;
  originalName?: string;
  mimeType?: string;
  sizeBytes?: number;
  createdAt?: string;
  source?: 'mysql' | 'preview' | 'disk';
}

