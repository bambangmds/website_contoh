import { useState, type FormEvent } from 'react';
import { CalendarDays, Check, Eye, EyeOff, Mail, MessageSquare, Pencil, Plus, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import type {
  AdminAuditLogItem,
  AdminRole,
  AdminUserItem,
  EstimatorConfig,
  OfferTemplateConfig,
  SurveyBookingItem,
  SurveyBookingStatus,
  TrustSectionData,
  WorkflowFaqData,
} from '../../types';

// 1. Survey Bookings Tab
export function AdminSurveysTab({
  surveys,
  whatsapp,
  onRefresh,
  authHeaders,
  notify,
}: {
  surveys: SurveyBookingItem[];
  whatsapp: string;
  onRefresh: () => Promise<void>;
  authHeaders: () => Record<string, string>;
  notify: (type: 'ok' | 'err', text: string) => void;
}) {
  const [editing, setEditing] = useState<SurveyBookingItem | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSaveStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/surveys/${editing.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          status: editing.status,
          internal_notes: editing.internal_notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status survei.');
      setEditing(null);
      notify('ok', 'Status jadwal survei berhasil diperbarui.');
      await onRefresh();
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    try {
      const res = await fetch(`/api/admin/surveys/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Gagal menghapus jadwal survei.');
      notify('ok', `Jadwal survei ${name} dihapus.`);
      await onRefresh();
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const pendingCount = surveys.filter((s) => s.status === 'Menunggu Konfirmasi').length;
  const scheduledCount = surveys.filter((s) => s.status === 'Terjadwal').length;
  const doneCount = surveys.filter((s) => s.status === 'Selesai').length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">Jadwal Survei Lokasi</h2>
        <p className="mt-1 text-sm text-[#C2D0DE]">
          Kelola permintaan tanggal dan sesi kunjungan tim teknik ke lokasi calon proyek.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-amber-500 via-amber-600 to-orange-700 border border-amber-400/30 rounded-xl p-5">
          <p className="text-xs font-medium text-amber-100">Menunggu Konfirmasi</p>
          <p className="mt-2 text-3xl font-bold font-mono text-white tabular-nums">{pendingCount}</p>
        </div>
        <div className="bg-gradient-to-br from-blue-600 via-indigo-700 to-blue-900 border border-blue-400/30 rounded-xl p-5">
          <p className="text-xs font-medium text-blue-100">Terjadwal</p>
          <p className="mt-2 text-3xl font-bold font-mono text-white tabular-nums">{scheduledCount}</p>
        </div>
        <div className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 border border-emerald-500/30 rounded-xl p-5">
          <p className="text-xs font-medium text-emerald-100">Selesai Disurvei</p>
          <p className="mt-2 text-3xl font-bold font-mono text-white tabular-nums">{doneCount}</p>
        </div>
      </div>

      <div className="bg-[#12343B] border border-[#1F535E] rounded-lg divide-y divide-[#1F535E]">
        {surveys.length === 0 ? (
          <div className="p-8 text-center">
            <CalendarDays className="w-8 h-8 text-[#98ACC0] mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm text-[#C2D0DE]">Belum ada permintaan jadwal survei lokasi.</p>
          </div>
        ) : (
          surveys.map((s) => {
            const waText = `Halo Bapak/Ibu ${s.full_name}, kami mengonfirmasi pengajuan survei lokasi untuk layanan *${s.service_type}* di ${s.project_location} pada tanggal *${s.survey_date}* (${s.time_slot}).`;
            return (
              <div key={s.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#98ACC0]">
                    <span className="font-mono font-semibold text-[#F5B971]">
                      #SRV-{String(s.id).padStart(4, '0')}
                    </span>
                    <span>·</span>
                    <span className="font-mono text-white">{s.survey_date}</span>
                    <span>·</span>
                    <span>{s.time_slot}</span>
                    <span>·</span>
                    <span className="font-semibold text-emerald-400">{s.status}</span>
                  </div>
                  <h3 className="text-base font-semibold text-[#EEF3F8]">
                    {s.full_name}
                    {s.company_name ? ` — ${s.company_name}` : ''}
                  </h3>
                  <p className="text-xs font-mono text-[#C2D0DE]">
                    {s.phone} · {s.email}
                  </p>
                  <p className="text-sm text-[#DCE6EE]">
                    <strong>{s.service_type}</strong> — {s.project_location}
                  </p>
                  {s.notes && <p className="text-xs text-[#98ACC0]">Catatan lahan: {s.notes}</p>}
                  {s.internal_notes && (
                    <p className="text-xs text-[#F5B971]">Catatan tim: {s.internal_notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={`mailto:${encodeURIComponent(s.email)}?subject=${encodeURIComponent(`Konfirmasi Jadwal Survei ${s.survey_date}`)}&body=${encodeURIComponent(waText)}`}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-md"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email</span>
                  </a>
                  {whatsapp && (
                    <a
                      href={`https://wa.me/${s.phone.replace(/[^0-9]/g, '').replace(/^0/, '62')}?text=${encodeURIComponent(waText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-600 rounded-md"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>WA</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditing({ ...s })}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Koreksi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(s.id, s.full_name)}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={handleSaveStatus}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#12343B] border border-[#1F535E] rounded-lg p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-[#EEF3F8]">
              Status Survei — {editing.full_name}
            </h3>
            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Status</label>
              <select
                value={editing.status}
                onChange={(e) =>
                  setEditing({ ...editing, status: e.target.value as SurveyBookingStatus })
                }
                className="w-full min-h-[40px] px-3 py-2 text-sm bg-black text-white border border-[#26606C] rounded-md"
              >
                <option value="Menunggu Konfirmasi">Menunggu Konfirmasi</option>
                <option value="Terjadwal">Terjadwal</option>
                <option value="Selesai">Selesai</option>
                <option value="Dibatalkan">Dibatalkan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#C7D6E2] mb-1">
                Catatan Tim Teknik
              </label>
              <textarea
                rows={3}
                value={editing.internal_notes}
                onChange={(e) => setEditing({ ...editing, internal_notes: e.target.value })}
                placeholder="Nama surveyor yang ditugaskan / hasil tinjauan awal..."
                className="w-full px-3 py-2 text-sm bg-black text-white border border-[#26606C] rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[38px] px-4 py-1.5 text-xs font-medium text-[#C2D0DE] border border-[#26606C] rounded-md cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[38px] px-4 py-1.5 text-xs font-medium text-white bg-[#B45309] hover:bg-[#C9620D] rounded-md cursor-pointer"
              >
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// 2. Estimator Rates & Quick Offer Templates Tab
export function AdminCommercialTab({
  canEditRates,
  estimatorConfig,
  offerTemplates,
  onSaveEstimator,
  onSaveTemplates,
}: {
  canEditRates: boolean;
  estimatorConfig: EstimatorConfig;
  offerTemplates: OfferTemplateConfig;
  onSaveEstimator: (cfg: EstimatorConfig) => Promise<void>;
  onSaveTemplates: (tpl: OfferTemplateConfig) => Promise<void>;
}) {
  const [rates, setRates] = useState<EstimatorConfig>(estimatorConfig);
  const [tpl, setTpl] = useState<OfferTemplateConfig>(offerTemplates);
  const [savingRates, setSavingRates] = useState(false);
  const [savingTpl, setSavingTpl] = useState(false);

  const handleRatesSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingRates(true);
    try {
      await onSaveEstimator(rates);
    } finally {
      setSavingRates(false);
    }
  };

  const handleTplSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingTpl(true);
    try {
      await onSaveTemplates(tpl);
    } finally {
      setSavingTpl(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">
          Tarif Kalkulator RAB &amp; Template Penawaran
        </h2>
        <p className="mt-1 text-sm text-[#C2D0DE]">
          Sesuaikan harga satuan per m² kalkulator estimasi publik dan format pesan penawaran cepat.
        </p>
      </div>

      {canEditRates && (
        <form
          onSubmit={handleRatesSubmit}
          className="bg-[#12343B] border border-[#1F535E] rounded-lg p-6 space-y-5"
        >
          <h3 className="text-base font-semibold text-[#EEF3F8]">
            1. Harga Satuan Kalkulator Estimasi Biaya
          </h3>

          <div className="space-y-3">
            {rates.buildingTypes.map((bt, idx) => (
              <div
                key={bt.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-[#0A1E22] border border-[#1F535E] rounded-md p-3.5 items-end"
              >
                <div className="sm:col-span-4">
                  <label className="block text-[11px] text-[#98ACC0] mb-1">Label Bangunan</label>
                  <input
                    type="text"
                    value={bt.label}
                    onChange={(e) => {
                      const next = [...rates.buildingTypes];
                      next[idx] = { ...bt, label: e.target.value };
                      setRates({ ...rates, buildingTypes: next });
                    }}
                    className="w-full px-3 py-1.5 text-xs bg-black text-white border border-[#26606C] rounded-md"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] text-[#98ACC0] mb-1">Tarif Min / m² (Rp)</label>
                  <input
                    type="number"
                    min={100000}
                    step={50000}
                    value={bt.baseMin}
                    onChange={(e) => {
                      const next = [...rates.buildingTypes];
                      next[idx] = { ...bt, baseMin: Number(e.target.value) };
                      setRates({ ...rates, buildingTypes: next });
                    }}
                    className="w-full px-3 py-1.5 text-xs font-mono bg-black text-white border border-[#26606C] rounded-md"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] text-[#98ACC0] mb-1">Tarif Maks / m² (Rp)</label>
                  <input
                    type="number"
                    min={100000}
                    step={50000}
                    value={bt.baseMax}
                    onChange={(e) => {
                      const next = [...rates.buildingTypes];
                      next[idx] = { ...bt, baseMax: Number(e.target.value) };
                      setRates({ ...rates, buildingTypes: next });
                    }}
                    className="w-full px-3 py-1.5 text-xs font-mono bg-black text-white border border-[#26606C] rounded-md"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {rates.specTiers.map((tier, idx) => (
              <div
                key={tier.id}
                className="bg-[#0A1E22] border border-[#1F535E] rounded-md p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F5B971]">{tier.label}</span>
                  <input
                    type="number"
                    step={0.05}
                    min={0.5}
                    max={5}
                    value={tier.multiplier}
                    onChange={(e) => {
                      const next = [...rates.specTiers];
                      next[idx] = { ...tier, multiplier: Number(e.target.value) };
                      setRates({ ...rates, specTiers: next });
                    }}
                    className="w-20 px-2 py-1 text-xs font-mono text-right bg-black text-white border border-[#26606C] rounded"
                    aria-label={`Pengali ${tier.label}`}
                  />
                </div>
                <input
                  type="text"
                  value={tier.desc}
                  onChange={(e) => {
                    const next = [...rates.specTiers];
                    next[idx] = { ...tier, desc: e.target.value };
                    setRates({ ...rates, specTiers: next });
                  }}
                  className="w-full px-2.5 py-1.5 text-xs bg-black text-white border border-[#26606C] rounded"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C7D6E2] mb-1">
              Catatan Acuan Wilayah di Situs Publik
            </label>
            <input
              type="text"
              value={rates.regionNote}
              onChange={(e) => setRates({ ...rates, regionNote: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-black text-white border border-[#26606C] rounded-md"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingRates}
              className="min-h-[40px] px-5 py-2 text-xs font-medium text-white bg-[#B45309] hover:bg-[#C9620D] rounded-md cursor-pointer"
            >
              {savingRates ? 'Menyimpan...' : 'Simpan Tarif Kalkulator'}
            </button>
          </div>
        </form>
      )}

      {/* Offer Templates */}
      <form
        onSubmit={handleTplSubmit}
        className="bg-[#12343B] border border-[#1F535E] rounded-lg p-6 space-y-4"
      >
        <div>
          <h3 className="text-base font-semibold text-[#EEF3F8]">
            2. Template Penawaran Cepat (Email &amp; WhatsApp)
          </h3>
          <p className="text-xs text-[#98ACC0] mt-0.5">
            Variabel otomatis yang tersedia:{' '}
            <span className="font-mono text-[#F5B971]">
              {'{{nama}} {{layanan}} {{estimasi}} {{brand}} {{telepon}}'}
            </span>
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Subjek Email Penawaran</label>
          <input
            type="text"
            value={tpl.emailSubject}
            onChange={(e) => setTpl({ ...tpl, emailSubject: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-black text-white border border-[#26606C] rounded-md"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Isi Email Penawaran</label>
          <textarea
            rows={5}
            value={tpl.emailBody}
            onChange={(e) => setTpl({ ...tpl, emailBody: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-black text-white border border-[#26606C] rounded-md leading-relaxed"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#C7D6E2] mb-1">Template Pesan WhatsApp</label>
          <textarea
            rows={3}
            value={tpl.whatsappBody}
            onChange={(e) => setTpl({ ...tpl, whatsappBody: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-black text-white border border-[#26606C] rounded-md leading-relaxed"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingTpl}
            className="min-h-[40px] px-5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
          >
            {savingTpl ? 'Menyimpan...' : 'Simpan Template Penawaran'}
          </button>
        </div>
      </form>
    </div>
  );
}

// 3. Legalitas, Klien & Alur/FAQ Editor Tab
export function AdminTrustFaqTab({
  trustData,
  workflowFaq,
  onSaveTrust,
  onSaveWorkflowFaq,
}: {
  trustData: TrustSectionData;
  workflowFaq: WorkflowFaqData;
  onSaveTrust: (data: TrustSectionData) => Promise<void>;
  onSaveWorkflowFaq: (data: WorkflowFaqData) => Promise<void>;
}) {
  const [trust, setTrust] = useState<TrustSectionData>(trustData);
  const [wf, setWf] = useState<WorkflowFaqData>(workflowFaq);
  const [savingTrust, setSavingTrust] = useState(false);
  const [savingWf, setSavingWf] = useState(false);

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">
          Legalitas, Klien &amp; FAQ Konstruksi
        </h2>
        <p className="mt-1 text-sm text-[#C2D0DE]">
          Kelola daftar sertifikasi badan usaha, mitra korporasi, alur kerja 4 tahap, dan tanya jawab publik.
        </p>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSavingTrust(true);
          try {
            await onSaveTrust(trust);
          } finally {
            setSavingTrust(false);
          }
        }}
        className="bg-[#12343B] border border-[#1F535E] rounded-lg p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#EEF3F8]">Sertifikasi &amp; Legalitas Resmi</h3>
          <button
            type="button"
            onClick={() =>
              setTrust({
                ...trust,
                certifications: [
                  ...trust.certifications,
                  {
                    id: `cert-${Date.now()}`,
                    code: 'SERTIFIKAT',
                    title: 'Nama Sertifikasi Baru',
                    issuer: 'Lembaga Penerbit',
                    validity: 'Aktif',
                  },
                ],
              })
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah
          </button>
        </div>

        <div className="space-y-3">
          {trust.certifications.map((cert, idx) => (
            <div key={cert.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-[#0A1E22] p-3 rounded-md border border-[#1F535E]">
              <input
                type="text"
                value={cert.code}
                onChange={(e) => {
                  const next = [...trust.certifications];
                  next[idx] = { ...cert, code: e.target.value };
                  setTrust({ ...trust, certifications: next });
                }}
                placeholder="Kode (SBU / ISO)"
                className="sm:col-span-3 px-2.5 py-1.5 text-xs font-mono bg-black text-white border border-[#26606C] rounded"
              />
              <input
                type="text"
                value={cert.title}
                onChange={(e) => {
                  const next = [...trust.certifications];
                  next[idx] = { ...cert, title: e.target.value };
                  setTrust({ ...trust, certifications: next });
                }}
                placeholder="Nama Sertifikat"
                className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-black text-white border border-[#26606C] rounded"
              />
              <input
                type="text"
                value={cert.issuer}
                onChange={(e) => {
                  const next = [...trust.certifications];
                  next[idx] = { ...cert, issuer: e.target.value };
                  setTrust({ ...trust, certifications: next });
                }}
                placeholder="Penerbit"
                className="sm:col-span-2 px-2.5 py-1.5 text-xs bg-black text-white border border-[#26606C] rounded"
              />
              <input
                type="text"
                value={cert.validity}
                onChange={(e) => {
                  const next = [...trust.certifications];
                  next[idx] = { ...cert, validity: e.target.value };
                  setTrust({ ...trust, certifications: next });
                }}
                placeholder="Status"
                className="sm:col-span-2 px-2.5 py-1.5 text-xs bg-black text-white border border-[#26606C] rounded"
              />
              <button
                type="button"
                onClick={() =>
                  setTrust({
                    ...trust,
                    certifications: trust.certifications.filter((_, i) => i !== idx),
                  })
                }
                className="sm:col-span-1 inline-flex items-center justify-center px-2 py-1.5 text-xs bg-red-600 hover:bg-red-500 text-white rounded cursor-pointer"
                aria-label="Hapus sertifikat"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-[#1F535E] flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#EEF3F8]">Klien &amp; Mitra Korporasi</h3>
          <button
            type="button"
            onClick={() =>
              setTrust({
                ...trust,
                clients: [
                  ...trust.clients,
                  { id: `cl-${Date.now()}`, name: 'PT Mitra Baru', sector: 'Komersial / Industri' },
                ],
              })
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Klien
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {trust.clients.map((cl, idx) => (
            <div key={cl.id} className="flex items-center gap-2 bg-[#0A1E22] p-2.5 rounded-md border border-[#1F535E]">
              <input
                type="text"
                value={cl.name}
                onChange={(e) => {
                  const next = [...trust.clients];
                  next[idx] = { ...cl, name: e.target.value };
                  setTrust({ ...trust, clients: next });
                }}
                placeholder="Nama Perusahaan"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-black text-white border border-[#26606C] rounded"
              />
              <input
                type="text"
                value={cl.sector}
                onChange={(e) => {
                  const next = [...trust.clients];
                  next[idx] = { ...cl, sector: e.target.value };
                  setTrust({ ...trust, clients: next });
                }}
                placeholder="Sektor"
                className="w-32 px-2.5 py-1.5 text-xs bg-black text-white border border-[#26606C] rounded"
              />
              <button
                type="button"
                onClick={() =>
                  setTrust({ ...trust, clients: trust.clients.filter((_, i) => i !== idx) })
                }
                className="p-1.5 bg-red-600 hover:bg-red-500 text-white rounded cursor-pointer"
                aria-label="Hapus klien"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingTrust}
            className="min-h-[40px] px-5 py-2 text-xs font-medium text-white bg-[#B45309] hover:bg-[#C9620D] rounded-md cursor-pointer"
          >
            {savingTrust ? 'Menyimpan...' : 'Simpan Legalitas & Klien'}
          </button>
        </div>
      </form>

      {/* FAQ Editor */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSavingWf(true);
          try {
            await onSaveWorkflowFaq(wf);
          } finally {
            setSavingWf(false);
          }
        }}
        className="bg-[#12343B] border border-[#1F535E] rounded-lg p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#EEF3F8]">Daftar Pertanyaan Umum (FAQ)</h3>
          <button
            type="button"
            onClick={() =>
              setWf({
                ...wf,
                faqs: [
                  ...wf.faqs,
                  {
                    id: `faq-${Date.now()}`,
                    question: 'Pertanyaan baru...',
                    answer: 'Jawaban rinci mengenai prosedur kerja atau kontrak...',
                  },
                ],
              })
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah FAQ
          </button>
        </div>

        <div className="space-y-3">
          {wf.faqs.map((f, idx) => (
            <div key={f.id} className="bg-[#0A1E22] p-3.5 rounded-md border border-[#1F535E] space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={f.question}
                  onChange={(e) => {
                    const next = [...wf.faqs];
                    next[idx] = { ...f, question: e.target.value };
                    setWf({ ...wf, faqs: next });
                  }}
                  className="flex-1 px-3 py-1.5 text-xs font-semibold bg-black text-white border border-[#26606C] rounded"
                />
                <button
                  type="button"
                  onClick={() => setWf({ ...wf, faqs: wf.faqs.filter((_, i) => i !== idx) })}
                  className="px-2.5 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded cursor-pointer"
                  aria-label="Hapus FAQ"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <textarea
                rows={2}
                value={f.answer}
                onChange={(e) => {
                  const next = [...wf.faqs];
                  next[idx] = { ...f, answer: e.target.value };
                  setWf({ ...wf, faqs: next });
                }}
                className="w-full px-3 py-1.5 text-xs bg-black text-[#DCE6EE] border border-[#26606C] rounded"
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingWf}
            className="min-h-[40px] px-5 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-md cursor-pointer"
          >
            {savingWf ? 'Menyimpan...' : 'Simpan FAQ & Alur Kerja'}
          </button>
        </div>
      </form>
    </div>
  );
}

// 4. Multi-Account Staff RBAC & Audit Logs Tab (super_admin ONLY)
const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Pimpinan (Akses Penuh)',
  marketing: 'Tim Marketing (Prospek, Survei & Penawaran)',
  editor: 'Admin Konten (Proyek, Layanan, Artikel & Legalitas)',
};

export function AdminUsersTab({
  users,
  auditLogs,
  onRefresh,
  authHeaders,
  notify,
}: {
  users: AdminUserItem[];
  auditLogs: AdminAuditLogItem[];
  onRefresh: () => Promise<void>;
  authHeaders: () => Record<string, string>;
  notify: (type: 'ok' | 'err', text: string) => void;
}) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<AdminRole>('marketing');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [creating, setCreating] = useState(false);

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          username: username.trim(),
          display_name: displayName.trim(),
          role,
          password,
          is_active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menambah akun staf.');
      setUsername('');
      setDisplayName('');
      setPassword('');
      setShowPassword(false);
      notify('ok', `Akun staf @${data.username} berhasil ditambahkan.`);
      await onRefresh();
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (user: AdminUserItem) => {
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          display_name: user.display_name,
          role: user.role,
          is_active: !user.is_active,
        }),
      });
      if (!res.ok) throw new Error('Gagal mengubah status akun.');
      notify('ok', `Status akun @${user.username} diperbarui.`);
      await onRefresh();
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  const handleDeleteUser = async (id: number, uname: string) => {
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Gagal menghapus akun staf.');
      notify('ok', `Akun staf @${uname} dihapus.`);
      await onRefresh();
    } catch (err) {
      notify('err', (err as Error).message);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">
          Multi-Akun Staf &amp; Log Aktivitas
        </h2>
        <p className="mt-1 text-sm text-[#C2D0DE]">
          Tambahkan akun terpisah untuk tim Marketing atau Admin Konten agar tidak perlu membagikan master passcode pimpinan.
        </p>
      </div>

      {/* Add Staff Form */}
      <form
        onSubmit={handleCreateUser}
        className="bg-[#12343B] border border-[#1F535E] rounded-lg p-6 space-y-4"
      >
        <h3 className="text-base font-semibold text-[#EEF3F8] flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#F5B971]" aria-hidden="true" />
          <span>Tambah Akun Staf Baru</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-[#C7D6E2] mb-1">Username Login</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="misal: sinta_mkt"
              className="w-full min-h-[38px] px-3 py-1.5 text-xs font-mono bg-black text-white border border-[#26606C] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7D6E2] mb-1">Nama Tampilan</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="misal: Sinta (Marketing)"
              className="w-full min-h-[38px] px-3 py-1.5 text-xs bg-black text-white border border-[#26606C] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7D6E2] mb-1">Peran / Hak Akses</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AdminRole)}
              className="w-full min-h-[38px] px-3 py-1.5 text-xs bg-black text-white border border-[#26606C] rounded-md"
            >
              <option value="marketing">Marketing (Prospek &amp; Survei)</option>
              <option value="editor">Editor Konten (Proyek &amp; Artikel)</option>
              <option value="super_admin">Pimpinan (Akses Penuh)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#C7D6E2] mb-1">Password Awal (min. 8)</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full min-h-[38px] pl-3 pr-10 py-1.5 text-xs bg-black text-white border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute inset-y-0 right-0 flex items-center justify-center w-9 text-[#98ACC0] hover:text-white focus:outline-none focus:text-[#F5B971] transition-colors cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={creating}
            className="min-h-[38px] px-5 py-2 text-xs font-medium text-white bg-[#B45309] hover:bg-[#C9620D] rounded-md cursor-pointer"
          >
            {creating ? 'Menyimpan...' : 'Buat Akun Staf'}
          </button>
        </div>
      </form>

      {/* Staff List */}
      <div className="bg-[#12343B] border border-[#1F535E] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1F535E] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#F5B971]" />
          <h3 className="text-base font-semibold text-[#EEF3F8]">Daftar Akun Staf ({users.length})</h3>
        </div>
        {users.length === 0 ? (
          <p className="p-6 text-sm text-[#98ACC0]">
            Belum ada akun staf tambahan. Saat ini hanya Master Passcode Pimpinan yang aktif.
          </p>
        ) : (
          <div className="divide-y divide-[#1F535E]">
            {users.map((u) => (
              <div key={u.id} className="p-4 px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#EEF3F8]">{u.display_name}</span>
                    <span className="text-xs font-mono text-[#F5B971]">@{u.username}</span>
                    <span
                      className={`text-[11px] font-medium ${
                        u.is_active ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      · {u.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <p className="text-xs text-[#C2D0DE] mt-0.5">{ROLE_LABELS[u.role]}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(u)}
                    className={`inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white rounded-md cursor-pointer ${
                      u.is_active ? 'bg-amber-600 hover:bg-amber-500' : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{u.is_active ? 'Nonaktifkan' : 'Aktifkan'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteUser(u.id, u.username)}
                    className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Log */}
      <div className="bg-[#12343B] border border-[#1F535E] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1F535E]">
          <h3 className="text-base font-semibold text-[#EEF3F8]">Catatan Aktivitas Admin Terbaru</h3>
        </div>
        {auditLogs.length === 0 ? (
          <p className="p-6 text-sm text-[#98ACC0]">Belum ada aktivitas tercatat.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-black text-[#C2D0DE] border-b border-[#1F535E]">
                <tr>
                  <th className="py-2.5 px-5 font-medium">Waktu</th>
                  <th className="py-2.5 px-4 font-medium">Pengguna</th>
                  <th className="py-2.5 px-4 font-medium">Aktivitas</th>
                  <th className="py-2.5 px-5 font-medium">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F535E]">
                {auditLogs.slice(0, 30).map((log) => (
                  <tr key={log.id} className="hover:bg-[#17434D]">
                    <td className="py-2.5 px-5 font-mono text-[#98ACC0] whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-4 text-[#EEF3F8] font-medium whitespace-nowrap">
                      {log.actor_name}
                    </td>
                    <td className="py-2.5 px-4 text-[#F5B971] whitespace-nowrap">
                      {log.action_label}
                    </td>
                    <td className="py-2.5 px-5 text-[#C2D0DE]">{log.target_info || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
