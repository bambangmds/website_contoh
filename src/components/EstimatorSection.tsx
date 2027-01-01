import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Download, Mail, MessageSquare } from 'lucide-react';
import type { EstimatorConfig } from '../types';
import { getSafeReferrer, getVisitorSessionKey, recordVisitedPage } from '../utils/visitorTracker';

interface EstimatorSectionProps {
  whatsapp?: string;
  estimatorConfig?: EstimatorConfig;
  onUseEstimate: (payload: {
    serviceType: string;
    areaM2: number;
    estimatedBudget: string;
  }) => void;
}

const DEFAULT_BUILDING_TYPES = [
  { id: 'komersial', label: 'Gedung Komersial', service: 'Konstruksi Gedung Komersial', baseMin: 5800000, baseMax: 7400000 },
  { id: 'industri', label: 'Gudang / Industri', service: 'Fasilitas Industri & Gudang', baseMin: 3400000, baseMax: 4600000 },
  { id: 'renovasi', label: 'Renovasi & Interior', service: 'Renovasi & Interior Kantor', baseMin: 2800000, baseMax: 4200000 },
  { id: 'hunian', label: 'Hunian Modern', service: 'Konstruksi Gedung Komersial', baseMin: 5200000, baseMax: 7200000 },
];

const DEFAULT_SPEC_TIERS = [
  { id: 'standar', label: 'Standar', multiplier: 1.0, desc: 'Material SNI fungsional dan efisien.' },
  { id: 'menengah', label: 'Menengah', multiplier: 1.25, desc: 'Finishing arsitektur rapi dengan utilitas modern.' },
  { id: 'premium', label: 'Premium', multiplier: 1.55, desc: 'Spesifikasi fasad, akustik, dan MEP kelas atas.' },
];

function formatRupiahCompact(value: number): string {
  if (value >= 1_000_000_000) {
    const num = value / 1_000_000_000;
    return `Rp ${num.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} Miliar`;
  }
  const jt = value / 1_000_000;
  return `Rp ${jt.toLocaleString('id-ID', { maximumFractionDigits: 0 })} Juta`;
}

export function EstimatorSection({ whatsapp, estimatorConfig, onUseEstimate }: EstimatorSectionProps) {
  const buildingTypes =
    estimatorConfig?.buildingTypes && estimatorConfig.buildingTypes.length > 0
      ? estimatorConfig.buildingTypes
      : DEFAULT_BUILDING_TYPES;
  const specTiers =
    estimatorConfig?.specTiers && estimatorConfig.specTiers.length > 0
      ? estimatorConfig.specTiers
      : DEFAULT_SPEC_TIERS;
  const regionNote =
    estimatorConfig?.regionNote ||
    'Angka bersifat indikatif (belum termasuk uji tanah, PBG, dan pajak), dihitung dari referensi harga satuan bangunan di wilayah Jabodetabek.';

  const [typeId, setTypeId] = useState<string>(buildingTypes[0]?.id || 'komersial');
  const [specId, setSpecId] = useState<string>(specTiers[1]?.id || specTiers[0]?.id || 'menengah');
  const [area, setArea] = useState<number>(800);

  const [showSaveForm, setShowSaveForm] = useState(false);
  const [visitorName, setVisitorName] = useState('');
  const [visitorEmail, setVisitorEmail] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [consentChecked, setConsentChecked] = useState(true);
  const [savingLead, setSavingLead] = useState(false);
  const [leadError, setLeadError] = useState('');
  const [leadSaved, setLeadSaved] = useState(false);

  const selectedType = buildingTypes.find((t) => t.id === typeId) ?? buildingTypes[0];
  const selectedSpec = specTiers.find((s) => s.id === specId) ?? specTiers[0];

  const estimate = useMemo(() => {
    const safeArea = Math.max(50, Math.min(50000, Number.isFinite(area) ? area : 50));
    const minTotal = safeArea * selectedType.baseMin * selectedSpec.multiplier;
    const maxTotal = safeArea * selectedType.baseMax * selectedSpec.multiplier;
    const minPerM2 = selectedType.baseMin * selectedSpec.multiplier;
    const maxPerM2 = selectedType.baseMax * selectedSpec.multiplier;
    const durationMonths = Math.max(
      3,
      Math.round(selectedType.id === 'renovasi' ? safeArea / 350 : safeArea / 450 + 3)
    );
    return {
      safeArea,
      minTotal,
      maxTotal,
      minPerM2,
      maxPerM2,
      durationMonths,
      label: `${formatRupiahCompact(minTotal)} - ${formatRupiahCompact(maxTotal)}`,
    };
  }, [area, selectedSpec, selectedType]);

  const buildSummaryText = () =>
    [
      'RINGKASAN ESTIMASI BIAYA KONSTRUKSI — PT MATRIX KARYA KONSTRUKSI',
      '================================================================',
      `Tanggal Simulasi : ${new Date().toLocaleDateString('id-ID')}`,
      `Jenis Bangunan   : ${selectedType.service}`,
      `Tingkat Material : ${selectedSpec.label} (${selectedSpec.desc})`,
      `Estimasi Luas    : ${estimate.safeArea.toLocaleString('id-ID')} m²`,
      `Kisaran Biaya    : ${estimate.label}`,
      `Biaya per m²     : ${formatRupiahCompact(estimate.minPerM2)} - ${formatRupiahCompact(estimate.maxPerM2)} / m²`,
      `Perkiraan Durasi : ±${estimate.durationMonths} bulan`,
      '',
      'Catatan: Angka bersifat indikatif (belum termasuk uji tanah, PBG, dan pajak).',
      'Hubungi kami untuk survei lokasi dan penyusunan RAB resmi.',
    ].join('\n');

  const downloadSummary = () => {
    const blob = new Blob([buildSummaryText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `estimasi-rab-mkk-${estimate.safeArea}m2.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveEstimateLead = async (e: FormEvent) => {
    e.preventDefault();
    setLeadError('');

    if (visitorName.trim().length < 2) {
      setLeadError('Mohon masukkan nama Anda.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(visitorEmail.trim())) {
      setLeadError('Format alamat email tidak valid.');
      return;
    }
    if (!consentChecked) {
      setLeadError('Mohon centang persetujuan agar tim kami dapat mengirimkan penawaran.');
      return;
    }

    setSavingLead(true);
    try {
      const pages = recordVisitedPage('Estimasi Biaya');
      const res = await fetch('/api/visitors/capture-estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_key: getVisitorSessionKey(),
          visitor_name: visitorName.trim(),
          visitor_email: visitorEmail.trim(),
          visitor_phone: visitorPhone.trim(),
          service_type: selectedType.service,
          spec_tier: selectedSpec.label,
          area_m2: estimate.safeArea,
          estimated_budget: estimate.label,
          duration_months: estimate.durationMonths,
          pages_viewed: pages,
          referrer: getSafeReferrer(),
          marketing_consent: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan rincian estimasi.');
      }
      setLeadSaved(true);
    } catch (err) {
      setLeadError((err as Error).message || 'Tidak dapat menghubungi server.');
    } finally {
      setSavingLead(false);
    }
  };

  return (
    <section id="estimasi" className="py-20 md:py-24 border-t border-[#1F535E] bg-[#000000]">
      <div className="max-w-7xl mx-auto px-5 md:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-[#F5B971] mb-2">Kalkulator Awal</p>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#EEF3F8]">
              Estimasi anggaran konstruksi secara cepat
            </h2>
            <p className="mt-4 text-base text-[#C2D0DE] leading-relaxed max-w-prose">
              Gunakan simulasi kasar ini sebagai acuan awal sebelum survei lokasi dan penyusunan RAB rinci oleh tim estimator kami.
            </p>
            <p className="mt-4 text-sm text-[#98ACC0] leading-relaxed">
              {regionNote}
            </p>
          </div>

          <div className="lg:col-span-7 border border-[#1F535E] rounded-lg overflow-hidden bg-[#12343B] shadow-xl shadow-black/50">
            <div className="p-6 md:p-8 space-y-6">
              <div>
                <span className="block text-sm font-medium text-[#EEF3F8] mb-2.5">
                  Jenis Bangunan
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {buildingTypes.map((item) => {
                    const active = item.id === selectedType.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setTypeId(item.id);
                          setLeadSaved(false);
                        }}
                        className={`min-h-[44px] px-3 py-2 text-sm font-medium rounded-md border transition-colors text-center whitespace-nowrap truncate cursor-pointer ${
                          active
                            ? 'bg-[#B45309] text-white border-[#B45309]'
                            : 'bg-[#0A1E22] text-[#C7D6E2] border-[#1F535E] hover:border-[#2E7583] hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-[#EEF3F8] mb-2.5">
                  Tingkat Spesifikasi Material
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {specTiers.map((tier) => {
                    const active = tier.id === selectedSpec.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => {
                          setSpecId(tier.id);
                          setLeadSaved(false);
                        }}
                        className={`px-4 py-3 text-left rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#17434D] border-[#D97706] ring-1 ring-[#D97706]'
                            : 'bg-[#0A1E22] border-[#1F535E] hover:border-[#2E7583]'
                        }`}
                      >
                        <div className="text-sm font-semibold text-[#EEF3F8]">{tier.label}</div>
                        <div className="text-xs text-[#9CB3C6] mt-1 leading-snug">{tier.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-4 mb-2">
                  <label htmlFor="estimator-area" className="text-sm font-medium text-[#EEF3F8]">
                    Estimasi Luas Bangunan (m²)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="estimator-area"
                      type="number"
                      min={50}
                      max={50000}
                      step={50}
                      value={area}
                      onChange={(e) => {
                        setArea(Number(e.target.value));
                        setLeadSaved(false);
                      }}
                      className="w-28 px-3 py-1.5 text-right font-mono text-sm font-medium text-[#EEF3F8] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706] tabular-nums"
                    />
                    <span className="text-sm text-[#9CB3C6]">m²</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={50}
                  max={10000}
                  step={50}
                  value={Math.min(area, 10000)}
                  onChange={(e) => {
                    setArea(Number(e.target.value));
                    setLeadSaved(false);
                  }}
                  className="w-full accent-[#D97706] cursor-pointer"
                  aria-label="Geser luas bangunan"
                />
                <div className="flex justify-between text-xs font-mono text-[#98ACC0] mt-1 tabular-nums">
                  <span>50 m²</span>
                  <span>2.500 m²</span>
                  <span>5.000 m²</span>
                  <span>10.000 m²</span>
                </div>
              </div>
            </div>

            <div className="px-6 py-6 md:px-8 bg-gradient-to-r from-[#000080] via-[#061844] to-[#12343B] border-t border-[#1F535E] text-white flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div>
                <p className="text-xs text-[#9CB3C6] mb-1">Kisaran Estimasi Biaya</p>
                <p className="text-2xl md:text-3xl font-semibold text-[#EEF3F8] font-mono tabular-nums tracking-tight">
                  {estimate.label}
                </p>
                <p className="text-xs text-[#98ACC0] mt-1.5 font-mono tabular-nums">
                  {formatRupiahCompact(estimate.minPerM2)} - {formatRupiahCompact(estimate.maxPerM2)} / m² · Estimasi durasi ±{estimate.durationMonths} bulan
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowSaveForm((prev) => !prev);
                    setLeadError('');
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-[#EEF3F8] bg-[#0A1E22]/80 border border-[#2E7583] rounded-md hover:bg-[#17434D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Mail className="w-4 h-4 text-[#F5B971]" aria-hidden="true" />
                  <span>{showSaveForm ? 'Tutup Simpan' : 'Simpan & Kirim Estimasi'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUseEstimate({
                      serviceType: selectedType.service,
                      areaM2: estimate.safeArea,
                      estimatedBudget: estimate.label,
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Gunakan Estimasi Ini</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {showSaveForm && (
              <div className="px-6 py-6 md:px-8 bg-[#0A1E22] border-t border-[#1F535E]">
                {leadSaved ? (
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#EEF3F8]">
                          Rincian estimasi RAB berhasil disimpan untuk {visitorName} ({visitorEmail})
                        </p>
                        <p className="text-xs text-[#C2D0DE] mt-1 leading-relaxed">
                          Tim estimator kami telah menerima salinan spesifikasi Anda untuk tindak lanjut penawaran resmi. Anda juga dapat mengunduh ringkasannya sekarang.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={downloadSummary}
                        className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>Unduh Ringkasan (.txt)</span>
                      </button>
                      {whatsapp && (
                        <a
                          href={`https://wa.me/${whatsapp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(buildSummaryText())}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-md transition-colors"
                        >
                          <MessageSquare className="w-4 h-4" aria-hidden="true" />
                          <span>Diskusi via WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSaveEstimateLead} className="space-y-4" noValidate>
                    <div>
                      <h3 className="text-sm font-semibold text-[#EEF3F8]">
                        Simpan Rincian Estimasi &amp; Dapatkan Penawaran Resmi
                      </h3>
                      <p className="text-xs text-[#9CB3C6] mt-0.5">
                        Masukkan kontak Anda agar kami dapat menyimpan simulasi ini dan mengirimkan rincian penawaran terbaik.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="est-lead-name" className="block text-xs font-medium text-[#DCE6EE] mb-1">
                          Nama Lengkap <span className="text-[#F5B971]">*</span>
                        </label>
                        <input
                          id="est-lead-name"
                          type="text"
                          required
                          value={visitorName}
                          onChange={(e) => setVisitorName(e.target.value)}
                          placeholder="Nama Anda"
                          className="w-full min-h-[40px] px-3 py-2 text-sm text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label htmlFor="est-lead-email" className="block text-xs font-medium text-[#DCE6EE] mb-1">
                          Email <span className="text-[#F5B971]">*</span>
                        </label>
                        <input
                          id="est-lead-email"
                          type="email"
                          required
                          value={visitorEmail}
                          onChange={(e) => setVisitorEmail(e.target.value)}
                          placeholder="email@perusahaan.com"
                          className="w-full min-h-[40px] px-3 py-2 text-sm text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label htmlFor="est-lead-phone" className="block text-xs font-medium text-[#DCE6EE] mb-1">
                          No. WhatsApp (Opsional)
                        </label>
                        <input
                          id="est-lead-phone"
                          type="tel"
                          value={visitorPhone}
                          onChange={(e) => setVisitorPhone(e.target.value)}
                          placeholder="08xxxxxxxxxx"
                          className="w-full min-h-[40px] px-3 py-2 text-sm font-mono text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 text-xs text-[#C2D0DE] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consentChecked}
                        onChange={(e) => setConsentChecked(e.target.checked)}
                        className="mt-0.5 accent-[#D97706]"
                      />
                      <span>
                        Saya bersedia dihubungi oleh tim PT Matrix Karya Konstruksi untuk penawaran resmi dan informasi layanan konstruksi yang relevan.
                      </span>
                    </label>

                    {leadError && (
                      <p role="alert" className="text-xs font-medium text-red-400">
                        {leadError}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={downloadSummary}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C7D6E2] hover:text-white underline underline-offset-4 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Unduh langsung tanpa menyimpan (.txt)</span>
                      </button>
                      <button
                        type="submit"
                        disabled={savingLead}
                        className="inline-flex items-center justify-center min-h-[40px] px-5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                      >
                        {savingLead ? 'Menyimpan...' : 'Simpan & Kirim ke Tim Estimator'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

