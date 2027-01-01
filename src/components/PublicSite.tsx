import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  ClipboardList,
  FileDown,
  Home,
  ShieldCheck,
} from 'lucide-react';
import type { ArticleItem, ProjectCategory, ProjectItem, ServiceItem, SiteDataBundle } from '../types';
import { recordVisitedPage, sendVisitorTrack } from '../utils/visitorTracker';
import { ArticleReaderModal, ProjectDetailModal, ServiceDetailModal } from './DetailModals';
import { EstimatorSection } from './EstimatorSection';
import { InquiryForm } from './InquiryForm';
import { PWAInstallButton } from './PWAInstallButton';
import { SafeImage } from './SafeImage';
import { CompanyProfileModal, TrustSection, WorkflowAndFaqSection } from './TrustAndFaqSections';

interface PublicSiteProps {
  data: SiteDataBundle;
  onOpenAdmin: () => void;
}

const CATEGORIES: Array<'Semua' | ProjectCategory> = [
  'Semua',
  'Komersial',
  'Industri',
  'Hunian',
  'Infrastruktur',
];

function formatDateId(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function PublicSite({ data, onOpenAdmin }: PublicSiteProps) {
  const { settings, services, projects, testimonials, articles, estimatorConfig, trustData, workflowFaq } =
    data;
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | ProjectCategory>('Semua');
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [activeService, setActiveService] = useState<ServiceItem | null>(null);
  const [activeArticle, setActiveArticle] = useState<ArticleItem | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [inquiryPrefill, setInquiryPrefill] = useState<{
    serviceType?: string;
    areaM2?: number;
    estimatedBudget?: string;
    mode?: 'inquiry' | 'survey';
  } | null>(null);

  const filteredProjects = useMemo(() => {
    if (categoryFilter === 'Semua') return projects;
    return projects.filter((p) => p.category === categoryFilter);
  }, [categoryFilter, projects]);

  useEffect(() => {
    recordVisitedPage('Beranda');
    sendVisitorTrack(false);

    const sectionLabels: Array<[string, string]> = [
      ['beranda', 'Beranda'],
      ['layanan', 'Layanan'],
      ['portofolio', 'Portofolio'],
      ['legalitas', 'Legalitas & Klien'],
      ['estimasi', 'Estimasi Biaya'],
      ['alur-faq', 'Alur Kerja & FAQ'],
      ['artikel', 'Artikel'],
      ['penawaran', 'Penawaran'],
    ];

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          let changed = false;
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const pair = sectionLabels.find(([id]) => id === entry.target.id);
              if (pair) {
                recordVisitedPage(pair[1]);
                changed = true;
              }
            }
          }
          if (changed) {
            sendVisitorTrack(false);
          }
        },
        { threshold: 0.35 }
      );
      for (const [id] of sectionLabels) {
        const el = document.getElementById(id);
        if (el) observer.observe(el);
      }
    }

    const heartbeatTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        sendVisitorTrack(false);
      }
    }, 30_000);

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        sendVisitorTrack(true);
      }
    };
    const handlePageHide = () => {
      sendVisitorTrack(true);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearInterval(heartbeatTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      if (observer) observer.disconnect();
      sendVisitorTrack(true);
    };
  }, []);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleUseEstimate = (payload: {
    serviceType: string;
    areaM2: number;
    estimatedBudget: string;
  }) => {
    setInquiryPrefill(payload);
    scrollTo('penawaran');
  };

  const handleSelectServiceForQuote = (serviceTitle: string) => {
    setInquiryPrefill({ serviceType: serviceTitle });
    scrollTo('penawaran');
  };

  return (
    <div className="min-h-screen bg-[#000000] text-[#EEF3F8] pb-16 md:pb-0">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 — stays crisp white */}
      <header className="sticky top-0 z-40 h-14 md:h-16 bg-[#FCFDFE]/95 backdrop-blur-md border-b border-[#D4DEE6]">
        <div className="max-w-7xl mx-auto h-full px-5 md:px-8 flex items-center justify-between gap-8">
          <a
            href="#beranda"
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0"
            aria-label={settings.brand_name}
          >
            <SafeImage
              src={settings.logo_url}
              alt={`Logo ${settings.brand_name}`}
              className="h-11 w-11 md:h-12 md:w-12 rounded-md object-contain bg-white border border-[#D4DEE6] shadow-xs shrink-0"
            />
            <span
              className="hidden sm:inline text-base md:text-[17px] font-bold tracking-tight text-[#DC2626]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {settings.brand_name}
            </span>
          </a>

          <nav
            className="hidden md:flex items-center gap-2.5 lg:gap-3"
            aria-label="Navigasi utama"
          >
            <a
              href="#layanan"
              className="inline-flex items-center justify-center min-h-[38px] px-3.5 py-2 text-xs md:text-sm font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
            >
              Layanan
            </a>
            <a
              href="#portofolio"
              className="inline-flex items-center justify-center min-h-[38px] px-3.5 py-2 text-xs md:text-sm font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
            >
              Portofolio
            </a>
            <a
              href="#artikel"
              className="inline-flex items-center justify-center min-h-[38px] px-3.5 py-2 text-xs md:text-sm font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
            >
              Artikel
            </a>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center justify-center min-h-[38px] px-3.5 py-2 text-xs md:text-sm font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Panel Admin
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#penawaran"
              className="inline-flex items-center justify-center min-h-[38px] px-4 py-2 text-xs md:text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#9A4507] transition-colors whitespace-nowrap shrink-0"
            >
              Minta Penawaran
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Split on Black / Charcoal / Navy Surface */}
        <section id="beranda" className="hero-surface text-[#EEF3F8] border-b border-[#1F535E]">
          <div className="max-w-7xl mx-auto px-5 md:px-8 py-12 md:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                {settings.hero_badge && (
                  <p className="text-xs md:text-sm font-medium text-[#F5B971] mb-4 tracking-wide">
                    {settings.hero_badge}
                  </p>
                )}
                <h1
                  className="font-semibold tracking-tight text-[#EEF3F8] leading-[1.08]"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
                >
                  {settings.hero_headline}
                </h1>
                <p className="mt-5 text-base md:text-lg text-[#C2D0DE] leading-relaxed max-w-xl">
                  {settings.hero_subheadline}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => scrollTo('penawaran')}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Jadwalkan Konsultasi</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 text-sm font-medium text-[#EEF3F8] bg-[#12343B] border border-[#26606C] rounded-md hover:bg-[#17434D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileDown className="w-4 h-4 text-[#F5B971]" aria-hidden="true" />
                    <span>Company Profile PDF</span>
                  </button>
                  <PWAInstallButton variant="heroDark" label="Pasang Aplikasi" />
                </div>

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => scrollTo('portofolio')}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#C7D6E2] hover:text-[#F5B971] underline underline-offset-4 transition-colors cursor-pointer"
                  >
                    <span>Lihat portofolio proyek terpilih</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 flex">
                <div className="relative w-full aspect-[16/10] lg:aspect-auto lg:h-full min-h-[280px] rounded-lg overflow-hidden bg-[#12343B] border border-[#1F535E] shadow-2xl shadow-black/70">
                  <SafeImage
                    src={settings.hero_image_url}
                    alt={settings.legal_name}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 4-column quantified KPI strip directly below hero split */}
          <div className="border-t border-[#1F535E] bg-[#12343B]">
            <div className="max-w-7xl mx-auto px-5 md:px-8 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#1F535E]">
              <div className="py-6 pr-4 lg:px-6 lg:first:pl-0">
                <p className="text-2xl md:text-3xl font-semibold text-[#EEF3F8] font-mono tabular-nums tracking-tight">
                  {settings.kpi_projects}
                </p>
                <p className="mt-1 text-sm text-[#9CB3C6]">{settings.kpi_projects_label}</p>
              </div>
              <div className="py-6 pl-4 lg:px-6">
                <p className="text-2xl md:text-3xl font-semibold text-[#EEF3F8] font-mono tabular-nums tracking-tight">
                  {settings.kpi_years}
                </p>
                <p className="mt-1 text-sm text-[#9CB3C6]">{settings.kpi_years_label}</p>
              </div>
              <div className="py-6 pr-4 lg:px-6">
                <p className="text-2xl md:text-3xl font-semibold text-[#F5B971] font-mono tabular-nums tracking-tight">
                  {settings.kpi_ontime}
                </p>
                <p className="mt-1 text-sm text-[#9CB3C6]">{settings.kpi_ontime_label}</p>
              </div>
              <div className="py-6 pl-4 lg:px-6 lg:last:pr-0">
                <p className="text-2xl md:text-3xl font-semibold text-[#EEF3F8] font-mono tabular-nums tracking-tight">
                  {settings.kpi_cert}
                </p>
                <p className="mt-1 text-sm text-[#9CB3C6]">{settings.kpi_cert_label}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Core Services — Asymmetric Bento Grid on Black & Charcoal */}
        <section id="layanan" className="py-20 md:py-24 bg-[#000000]">
          <div className="max-w-7xl mx-auto px-5 md:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-[#F5B971] mb-2">Kapabilitas Utama</p>
                <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#EEF3F8]">
                  Layanan konstruksi dari perencanaan hingga serah terima
                </h2>
              </div>
              <p className="text-sm text-[#C2D0DE] max-w-sm leading-relaxed">
                {settings.about_summary}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {services.map((service) => (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => {
                    recordVisitedPage(`Layanan: ${service.title}`);
                    sendVisitorTrack(false);
                    setActiveService(service);
                  }}
                  className="group text-left bg-[#12343B] border border-[#1F535E] rounded-lg overflow-hidden hover:border-[#2E7583] hover:bg-[#17434D] transition-all flex flex-col cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#0A1E22] flex items-center justify-center">
                    <SafeImage
                      src={service.image_url}
                      alt={service.title}
                      autoContainPortrait
                      className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-xl font-semibold text-[#EEF3F8] tracking-tight">
                        <span className="font-mono text-[#F5B971] mr-2 tabular-nums">
                          {service.code}.
                        </span>
                        {service.title}
                      </h3>
                      <p className="mt-2.5 text-sm md:text-[15px] text-[#C2D0DE] leading-relaxed">
                        {service.short_desc}
                      </p>
                    </div>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#EEF3F8] group-hover:text-[#F5B971] transition-colors">
                      <span>Rincian lingkup kerja</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Portfolio Showcase — Deep Navy Band */}
        <section id="portofolio" className="py-20 md:py-24 border-t border-[#1F535E] bg-gradient-to-b from-[#000080]/45 via-[#030B1E] to-[#000000]">
          <div className="max-w-7xl mx-auto px-5 md:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
              <div>
                <p className="text-sm font-medium text-[#F5B971] mb-2">Portofolio Terpilih</p>
                <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#EEF3F8]">
                  Rekam jejak proyek di berbagai sektor
                </h2>
              </div>

              <div
                className="flex flex-wrap items-center gap-1 p-1 bg-[#12343B] border border-[#1F535E] rounded-md self-start lg:self-auto"
                role="tablist"
                aria-label="Filter kategori proyek"
              >
                {CATEGORIES.map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setCategoryFilter(cat)}
                      className={`min-h-[36px] px-3.5 py-1.5 text-xs md:text-sm font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#B45309] text-white'
                          : 'text-[#C2D0DE] hover:text-[#EEF3F8]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredProjects.length === 0 ? (
              <div className="py-16 text-center border border-[#1F535E] rounded-lg bg-[#12343B]">
                <p className="text-sm text-[#C2D0DE]">Belum ada proyek dalam kategori ini.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
                {filteredProjects.map((project) => (
                  <article
                    key={project.id}
                    onClick={() => {
                      recordVisitedPage(`Proyek: ${project.title}`);
                      sendVisitorTrack(false);
                      setActiveProject(project);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        recordVisitedPage(`Proyek: ${project.title}`);
                        sendVisitorTrack(false);
                        setActiveProject(project);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    className="group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] rounded-lg"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#12343B] border border-[#1F535E]">
                      <SafeImage
                        src={project.image_url}
                        alt={project.title}
                        autoContainPortrait
                        className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="mt-4">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#98ACC0]">
                        <span>{project.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{project.location}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{project.year}</span>
                      </div>
                      <h3 className="mt-1.5 text-lg font-semibold text-[#EEF3F8] group-hover:text-[#F5B971] transition-colors">
                        {project.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-[#C2D0DE] line-clamp-2 leading-relaxed">
                        {project.summary}
                      </p>
                      <div className="mt-3 pt-3 border-t border-[#1F535E] flex items-center justify-between text-xs font-mono text-[#EEF3F8] tabular-nums">
                        <span>{project.area_m2.toLocaleString('id-ID')} m²</span>
                        <span className="text-[#9CB3C6]">
                          {project.status}
                          {project.status === 'Berjalan' ? ` (${project.progress_pct}%)` : ''}
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Testimonials — Charcoal-Teal (#12343B) Band */}
        {testimonials.length > 0 && (
          <section className="py-20 bg-[#12343B] border-t border-[#1F535E]">
            <div className="max-w-7xl mx-auto px-5 md:px-8">
              <div className="max-w-xl mb-10">
                <p className="text-sm font-medium text-[#F5B971] mb-2">Kata Klien</p>
                <h2 className="text-3xl font-semibold tracking-tight text-[#EEF3F8]">
                  Evaluasi langsung dari pemilik proyek
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 divide-y md:divide-y-0 md:divide-x divide-[#1F535E]">
                {testimonials.map((t, idx) => (
                  <blockquote
                    key={t.id}
                    className={`${idx > 0 ? 'pt-8 md:pt-0 md:pl-8' : ''} flex flex-col justify-between`}
                  >
                    <p className="text-base text-[#DCE6EE] leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                    <footer className="mt-6">
                      <p className="text-sm font-semibold text-[#EEF3F8]">{t.client_name}</p>
                      <p className="text-xs text-[#C2D0DE] mt-0.5">
                        {t.role_title} · {t.company_name}
                      </p>
                      {t.project_ref && (
                        <p className="text-xs text-[#98ACC0] mt-1">Proyek: {t.project_ref}</p>
                      )}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Legalitas, Sertifikasi & Mitra Klien */}
        <TrustSection trustData={trustData} onOpenProfileModal={() => setProfileModalOpen(true)} />

        {/* Interactive Cost Estimator */}
        <EstimatorSection
          whatsapp={settings.whatsapp}
          estimatorConfig={estimatorConfig}
          onUseEstimate={handleUseEstimate}
        />

        {/* 4-Step Contract Workflow & FAQ */}
        <WorkflowAndFaqSection workflowFaq={workflowFaq} />

        {/* Articles / Project Updates */}
        {articles.length > 0 && (
          <section id="artikel" className="py-20 md:py-24 bg-gradient-to-b from-[#000080]/35 via-[#030B1E] to-[#000000] border-t border-[#1F535E]">
            <div className="max-w-7xl mx-auto px-5 md:px-8">
              <div className="max-w-2xl mb-10">
                <p className="text-sm font-medium text-[#F5B971] mb-2">Wawasan &amp; Laporan</p>
                <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#EEF3F8]">
                  Catatan teknis dan pembaruan lapangan
                </h2>
              </div>

              <div className="divide-y divide-[#1F535E] border border-[#1F535E] bg-[#12343B] rounded-lg overflow-hidden">
                {articles.map((article) => (
                  <button
                    key={article.id}
                    type="button"
                    onClick={() => {
                      recordVisitedPage(`Artikel: ${article.title}`);
                      sendVisitorTrack(false);
                      setActiveArticle(article);
                    }}
                    className="w-full text-left p-6 md:px-8 hover:bg-[#17434D] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="max-w-3xl">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#98ACC0]">
                        <span>{article.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateId(article.published_at)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{article.read_minutes} menit baca</span>
                      </div>
                      <h3 className="mt-1.5 text-lg md:text-xl font-semibold text-[#EEF3F8]">
                        {article.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-[#C2D0DE] leading-relaxed">
                        {article.excerpt}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#EEF3F8] whitespace-nowrap shrink-0">
                      <span>Baca</span>
                      <ArrowRight className="w-4 h-4 text-[#F5B971]" aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Lead Capture Form */}
        <InquiryForm settings={settings} services={services} prefill={inquiryPrefill} />
      </main>

      {/* Pure Black Footer */}
      <footer className="bg-[#000000] text-[#C2D0DE] border-t border-[#1F535E]">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-5">
              <div className="inline-flex items-center bg-white rounded-xl p-1.5 shadow-lg shadow-black/50 border border-[#D4DEE6]">
                <SafeImage
                  src={settings.logo_url}
                  alt={`Logo ${settings.brand_name}`}
                  className="h-24 w-24 object-contain rounded-lg shrink-0"
                />
              </div>
              <p
                className="mt-4 text-lg font-bold text-[#F05252] tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {settings.brand_name}
              </p>
              <p className="mt-1 text-sm text-[#98ACC0]">{settings.legal_name}</p>
              <p className="mt-4 text-sm text-[#98ACC0] leading-relaxed max-w-sm">
                {settings.address}
              </p>
              <div className="mt-5">
                <PWAInstallButton variant="footer" label="Pasang Aplikasi PWA" />
              </div>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-sm font-semibold text-[#EEF3F8] mb-4">Navigasi</h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <a href="#layanan" className="hover:text-[#F5B971] transition-colors">
                    Layanan
                  </a>
                </li>
                <li>
                  <a href="#portofolio" className="hover:text-[#F5B971] transition-colors">
                    Portofolio
                  </a>
                </li>
                <li>
                  <a href="#estimasi" className="hover:text-[#F5B971] transition-colors">
                    Estimasi Biaya
                  </a>
                </li>
                <li>
                  <a href="#artikel" className="hover:text-[#F5B971] transition-colors">
                    Artikel &amp; Laporan
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="hover:text-[#F5B971] transition-colors cursor-pointer"
                  >
                    Panel Admin CMS
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4">
              <h3 className="text-sm font-semibold text-[#EEF3F8] mb-4">Kontak</h3>
              <ul className="space-y-2.5 text-sm">
                <li className="font-mono tabular-nums text-[#EEF3F8]">{settings.phone}</li>
                <li>
                  <a href={`mailto:${settings.email}`} className="hover:text-[#F5B971] transition-colors">
                    {settings.email}
                  </a>
                </li>
                <li className="text-[#98ACC0]">{settings.office_hours}</li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-[#1F535E] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#98ACC0]">
            <p>© {new Date().getFullYear()} {settings.legal_name}. Seluruh hak cipta dilindungi.</p>
            <p>Jakarta · Jawa Barat · Jawa Timur · Bali</p>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#000000]/95 backdrop-blur-md border-t border-[#1F535E] grid grid-cols-5"
        aria-label="Navigasi seluler"
      >
        <button
          type="button"
          onClick={() => scrollTo('beranda')}
          className="flex flex-col items-center justify-center gap-0.5 text-[#9CB3C6] hover:text-[#F5B971] cursor-pointer"
        >
          <Home className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] font-medium">Beranda</span>
        </button>
        <button
          type="button"
          onClick={() => scrollTo('layanan')}
          className="flex flex-col items-center justify-center gap-0.5 text-[#9CB3C6] hover:text-[#F5B971] cursor-pointer"
        >
          <Briefcase className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] font-medium">Layanan</span>
        </button>
        <button
          type="button"
          onClick={() => scrollTo('portofolio')}
          className="flex flex-col items-center justify-center gap-0.5 text-[#9CB3C6] hover:text-[#F5B971] cursor-pointer"
        >
          <Building2 className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] font-medium">Proyek</span>
        </button>
        <button
          type="button"
          onClick={() => scrollTo('penawaran')}
          className="flex flex-col items-center justify-center gap-0.5 text-[#9CB3C6] hover:text-[#F5B971] cursor-pointer"
        >
          <ClipboardList className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] font-medium">Tawaran</span>
        </button>
        <button
          type="button"
          onClick={onOpenAdmin}
          className="flex flex-col items-center justify-center gap-0.5 text-[#9CB3C6] hover:text-[#F5B971] cursor-pointer"
        >
          <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] font-medium">Admin</span>
        </button>
      </nav>

      {/* Modals */}
      <ProjectDetailModal
        project={activeProject}
        onClose={() => setActiveProject(null)}
        onRequestSimilar={(cat) => {
          const match = services.find((s) => s.title.toLowerCase().includes(cat.toLowerCase()));
          handleSelectServiceForQuote(match?.title || services[0]?.title || cat);
        }}
      />
      <ServiceDetailModal
        service={activeService}
        onClose={() => setActiveService(null)}
        onSelectService={handleSelectServiceForQuote}
      />
      <ArticleReaderModal article={activeArticle} onClose={() => setActiveArticle(null)} />
      <CompanyProfileModal
        open={profileModalOpen}
        brandName={settings.brand_name}
        onClose={() => setProfileModalOpen(false)}
      />
    </div>
  );
}
