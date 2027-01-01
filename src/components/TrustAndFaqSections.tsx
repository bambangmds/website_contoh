import { useState, type FormEvent } from 'react';
import {
  Award,
  Building,
  CheckCircle2,
  ChevronDown,
  FileDown,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { TrustSectionData, WorkflowFaqData } from '../types';
import { getVisitorSessionKey, recordVisitedPage } from '../utils/visitorTracker';

export function TrustSection({
  trustData,
  onOpenProfileModal,
}: {
  trustData: TrustSectionData;
  onOpenProfileModal: () => void;
}) {
  return (
    <section
      id="legalitas"
      className="py-20 md:py-24 border-t border-[#1F535E] bg-gradient-to-b from-[#061224] via-[#071A22] to-[#000000]"
    >
      <div className="max-w-7xl mx-auto px-5 md:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#F5B971] mb-2">
              Kepatuhan &amp; Kredibilitas Usaha
            </p>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#EEF3F8]">
              Legalitas resmi, sertifikasi mutu, dan mitra korporasi
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenProfileModal}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#B45309] hover:bg-[#C9620D] rounded-md transition-colors self-start lg:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileDown className="w-4 h-4" aria-hidden="true" />
            <span>Unduh Company Profile (PDF)</span>
          </button>
        </div>

        {/* Certifications & Legalities */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {trustData.certifications.map((cert) => (
            <div
              key={cert.id}
              className="rounded-lg border border-[#1F535E] bg-[#12343B] p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-mono font-semibold text-[#F5B971]">
                    {cert.code}
                  </span>
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-[#EEF3F8] leading-snug">
                  {cert.title}
                </h3>
              </div>
              <div className="mt-5 pt-4 border-t border-[#1F535E] text-xs space-y-1">
                <p className="text-[#C2D0DE]">{cert.issuer}</p>
                <p className="text-emerald-400 font-medium">{cert.validity}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Corporate Clients & Partners */}
        {trustData.clients.length > 0 && (
          <div className="mt-14 pt-12 border-t border-[#1F535E]">
            <div className="flex items-center gap-2 mb-6">
              <Award className="w-4 h-4 text-[#F5B971]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#EEF3F8] tracking-wide uppercase">
                Mitra &amp; Klien Korporasi Terpercaya
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {trustData.clients.map((client) => (
                <div
                  key={client.id}
                  className="flex items-center gap-3.5 rounded-lg border border-[#1F535E] bg-[#0A1E22] px-5 py-4"
                >
                  <div className="w-9 h-9 rounded-md bg-[#12343B] border border-[#26606C] flex items-center justify-center shrink-0">
                    <Building className="w-4 h-4 text-[#F5B971]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#EEF3F8] truncate">{client.name}</p>
                    <p className="text-xs text-[#98ACC0] truncate">{client.sector}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function WorkflowAndFaqSection({ workflowFaq }: { workflowFaq: WorkflowFaqData }) {
  const [openFaqId, setOpenFaqId] = useState<string>(workflowFaq.faqs[0]?.id || '');

  return (
    <section
      id="alur-faq"
      className="py-20 md:py-24 border-t border-[#1F535E] bg-[#000000]"
    >
      <div className="max-w-7xl mx-auto px-5 md:px-8 space-y-16">
        {/* 4-Step Contract Workflow */}
        <div>
          <div className="max-w-2xl mb-10">
            <p className="text-sm font-medium text-[#F5B971] mb-2">Standar Pelaksanaan</p>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#EEF3F8]">
              Alur kerja proyek yang terstruktur dari survei hingga garansi
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {workflowFaq.workflowSteps.map((step) => (
              <div
                key={step.step}
                className="rounded-lg border border-[#1F535E] bg-[#12343B] p-6 flex flex-col justify-between"
              >
                <div>
                  <span className="inline-block font-mono text-2xl font-bold text-[#F5B971] tabular-nums">
                    {step.step}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold text-[#EEF3F8] tracking-tight">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-sm text-[#C2D0DE] leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ Accordion */}
        {workflowFaq.faqs.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-10 border-t border-[#1F535E]">
            <div className="lg:col-span-4">
              <p className="text-sm font-medium text-[#F5B971] mb-2">Tanya Jawab Konstruksi</p>
              <h3 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#EEF3F8]">
                Pertanyaan umum sebelum memulai proyek
              </h3>
              <p className="mt-3 text-sm text-[#98ACC0] leading-relaxed">
                Penjelasan terbuka mengenai sistem termin pembayaran, pengurusan PBG, penyusunan RAB, dan masa pemeliharaan bangunan.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-[#1F535E] border border-[#1F535E] rounded-lg bg-[#12343B] overflow-hidden">
              {workflowFaq.faqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id}>
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? '' : faq.id)}
                      aria-expanded={isOpen}
                      className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#17434D] transition-colors cursor-pointer"
                    >
                      <span className="text-sm md:text-base font-semibold text-[#EEF3F8]">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#F5B971] shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-5 pt-1 text-sm text-[#C2D0DE] leading-relaxed bg-[#0E2B31]">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function CompanyProfileModal({
  open,
  brandName,
  onClose,
}: {
  open: boolean;
  brandName: string;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [consent, setConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  if (!open) return null;

  const triggerPdfDownload = () => {
    const a = document.createElement('a');
    a.href = '/api/company-profile.pdf';
    a.download = 'company-profile-mkk.pdf';
    a.click();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Mohon masukkan nama Anda.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Format email tidak valid.');
      return;
    }
    if (!consent) {
      setError('Centang persetujuan terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/company-profile/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitor_name: name.trim(),
          visitor_email: email.trim(),
          visitor_phone: phone.trim(),
          company_name: company.trim(),
          session_key: getVisitorSessionKey(),
          pages_viewed: recordVisitedPage('Company Profile PDF'),
          marketing_consent: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memproses unduhan PDF.');
      setDone(true);
      triggerPdfDownload();
    } catch (err) {
      setError((err as Error).message || 'Tidak dapat mengunduh PDF.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg bg-[#12343B] border border-[#1F535E] p-6 md:p-7 shadow-2xl shadow-black/70"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#F5B971]">Dokumen Resmi Perusahaan</p>
            <h3 className="mt-1 text-xl font-semibold text-[#EEF3F8]">
              Unduh Company Profile ({brandName})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal company profile"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md text-[#98ACC0] hover:bg-[#17434D] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-3 text-xs text-[#C2D0DE] leading-relaxed">
          Dokumen PDF berisi profil badan usaha, rincian legalitas SBU/ISO/PKP, daftar layanan konstruksi, portofolio proyek terpilih, dan kontak resmi tim estimator.
        </p>

        {done ? (
          <div className="mt-5 rounded-lg border border-emerald-500/40 bg-[#0A1E22] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[#EEF3F8]">
                  Unduhan Company Profile PDF dimulai
                </p>
                <p className="text-xs text-[#C2D0DE] mt-1">
                  Jika unduhan otomatis belum berjalan, klik tombol di bawah ini.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={triggerPdfDownload}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>Unduh Ulang PDF</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 text-xs font-medium text-[#C2D0DE] border border-[#26606C] rounded-md hover:bg-[#17434D] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#DCE6EE] mb-1">
                  Nama Lengkap <span className="text-[#F5B971]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama Anda"
                  className="w-full min-h-[40px] px-3 py-2 text-sm text-[#EEF3F8] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#DCE6EE] mb-1">
                  Perusahaan / Instansi
                </label>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="PT / CV / Pribadi"
                  className="w-full min-h-[40px] px-3 py-2 text-sm text-[#EEF3F8] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#DCE6EE] mb-1">
                  Email <span className="text-[#F5B971]">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.com"
                  className="w-full min-h-[40px] px-3 py-2 text-sm text-[#EEF3F8] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#DCE6EE] mb-1">
                  No. WhatsApp (Opsional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full min-h-[40px] px-3 py-2 text-sm font-mono text-[#EEF3F8] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs text-[#C2D0DE] cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-[#D97706]"
              />
              <span>
                Saya bersedia menerima informasi profil perusahaan dan penawaran relevan dari tim {brandName}.
              </span>
            </label>

            {error && <p className="text-xs font-medium text-red-400">{error}</p>}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={triggerPdfDownload}
                className="text-xs text-[#C2D0DE] hover:text-white underline underline-offset-4 cursor-pointer"
              >
                Unduh langsung tanpa mengisi formulir
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 text-sm font-medium text-white bg-[#B45309] hover:bg-[#C9620D] disabled:opacity-60 rounded-md cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>{submitting ? 'Memproses...' : 'Unduh Company Profile PDF'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
