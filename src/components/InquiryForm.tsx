import { useEffect, useState, type FormEvent } from 'react';
import { CalendarDays, CheckCircle2, ClipboardList, Mail, MapPin, MessageSquare, Phone } from 'lucide-react';
import type { CompanySettings, ServiceItem } from '../types';
import { getVisitorSessionKey, recordVisitedPage } from '../utils/visitorTracker';

interface InquiryFormProps {
  settings: CompanySettings;
  services: ServiceItem[];
  prefill?: {
    serviceType?: string;
    areaM2?: number;
    estimatedBudget?: string;
    mode?: 'inquiry' | 'survey';
  } | null;
}

interface SubmittedInquiryState {
  kind: 'inquiry' | 'survey';
  id: number;
  emailSent: boolean;
  emailConfigured: boolean;
  recipientEmail: string;
  subjectText: string;
  summaryText: string;
}

function getTomorrowIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

const TIME_SLOTS = [
  '09:00 - 11:00 WIB',
  '13:00 - 15:00 WIB',
  '15:30 - 17:00 WIB',
];

export function InquiryForm({ settings, services, prefill }: InquiryFormProps) {
  const defaultService = services[0]?.title || 'Konstruksi Gedung Komersial';
  const [formMode, setFormMode] = useState<'inquiry' | 'survey'>('inquiry');

  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceType, setServiceType] = useState(defaultService);
  const [projectLocation, setProjectLocation] = useState('');
  const [areaM2, setAreaM2] = useState('');
  const [estimatedBudget, setEstimatedBudget] = useState('');
  const [message, setMessage] = useState('');

  const [surveyDate, setSurveyDate] = useState(getTomorrowIsoDate());
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [surveyNotes, setSurveyNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedInfo, setSubmittedInfo] = useState<SubmittedInquiryState | null>(null);

  useEffect(() => {
    if (prefill) {
      if (prefill.mode) setFormMode(prefill.mode);
      if (prefill.serviceType) setServiceType(prefill.serviceType);
      if (prefill.areaM2) setAreaM2(String(prefill.areaM2));
      if (prefill.estimatedBudget) setEstimatedBudget(prefill.estimatedBudget);
      setSubmittedInfo(null);
    }
  }, [prefill]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (fullName.trim().length < 2) {
      setErrorMsg('Mohon masukkan nama lengkap Anda.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Format alamat email tidak valid.');
      return;
    }
    if (phone.trim().length < 8) {
      setErrorMsg('Mohon masukkan nomor telepon atau WhatsApp yang aktif.');
      return;
    }
    if (projectLocation.trim().length < 2) {
      setErrorMsg('Mohon cantumkan kota atau alamat lokasi proyek.');
      return;
    }

    if (formMode === 'inquiry') {
      if (message.trim().length < 10) {
        setErrorMsg('Mohon jelaskan gambaran kebutuhan proyek minimal 10 karakter.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch('/api/inquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            full_name: fullName.trim(),
            company_name: companyName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            service_type: serviceType,
            project_location: projectLocation.trim(),
            area_m2: areaM2 ? Number(areaM2) : null,
            estimated_budget: estimatedBudget.trim(),
            message: message.trim(),
            session_key: getVisitorSessionKey(),
            pages_viewed: recordVisitedPage('Penawaran'),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Gagal mengirim permintaan penawaran.');
        }
        const createdId = Number(data.id) || 1;
        const refCode = `#MKK-${String(createdId).padStart(4, '0')}`;
        const recipientEmail = String(data.recipientEmail || settings.email);
        const subjectText = `Permintaan Penawaran ${refCode} - ${serviceType} (${fullName.trim()})`;
        const summaryText = [
          `Permintaan Penawaran ${refCode}`,
          `Nama: ${fullName.trim()}`,
          companyName.trim() ? `Perusahaan: ${companyName.trim()}` : null,
          `Email: ${email.trim()}`,
          `Telepon/WA: ${phone.trim()}`,
          `Layanan: ${serviceType}`,
          `Lokasi Proyek: ${projectLocation.trim()}`,
          areaM2 ? `Estimasi Luas: ${areaM2} m²` : null,
          estimatedBudget.trim() ? `Perkiraan Anggaran: ${estimatedBudget.trim()}` : null,
          ``,
          `Kebutuhan Proyek:`,
          message.trim(),
        ]
          .filter((line): line is string => line !== null)
          .join('\n');

        setSubmittedInfo({
          kind: 'inquiry',
          id: createdId,
          emailSent: Boolean(data.emailSent),
          emailConfigured: Boolean(data.emailConfigured),
          recipientEmail,
          subjectText,
          summaryText,
        });
        setFullName('');
        setCompanyName('');
        setEmail('');
        setPhone('');
        setProjectLocation('');
        setAreaM2('');
        setEstimatedBudget('');
        setMessage('');
      } catch (err) {
        setErrorMsg((err as Error).message || 'Tidak dapat terhubung ke server. Pastikan koneksi internet aktif.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Survey Booking Submission
    if (!surveyDate) {
      setErrorMsg('Mohon pilih tanggal rencana survei lokasi.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/surveys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          company_name: companyName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          service_type: serviceType,
          project_location: projectLocation.trim(),
          survey_date: surveyDate,
          time_slot: timeSlot,
          notes: surveyNotes.trim(),
          session_key: getVisitorSessionKey(),
          pages_viewed: recordVisitedPage('Jadwal Survei'),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengajukan jadwal survei.');
      }
      const createdId = Number(data.id) || 1;
      const refCode = `#SRV-${String(createdId).padStart(4, '0')}`;
      const recipientEmail = String(data.recipientEmail || settings.email);
      const subjectText = `Booking Survei Lokasi ${refCode} (${surveyDate} · ${timeSlot})`;
      const summaryText = [
        `Booking Survei Lokasi ${refCode}`,
        `Tanggal & Sesi: ${surveyDate} (${timeSlot})`,
        `Nama: ${fullName.trim()}`,
        companyName.trim() ? `Perusahaan: ${companyName.trim()}` : null,
        `Email: ${email.trim()}`,
        `Telepon/WA: ${phone.trim()}`,
        `Layanan: ${serviceType}`,
        `Alamat Survei: ${projectLocation.trim()}`,
        surveyNotes.trim() ? `Catatan Lahan: ${surveyNotes.trim()}` : null,
      ]
        .filter((line): line is string => line !== null)
        .join('\n');

      setSubmittedInfo({
        kind: 'survey',
        id: createdId,
        emailSent: Boolean(data.emailSent),
        emailConfigured: true,
        recipientEmail,
        subjectText,
        summaryText,
      });
      setFullName('');
      setCompanyName('');
      setEmail('');
      setPhone('');
      setProjectLocation('');
      setSurveyNotes('');
    } catch (err) {
      setErrorMsg((err as Error).message || 'Tidak dapat terhubung ke server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="penawaran" className="py-20 md:py-24 border-t border-[#1F535E] bg-[#000000]">
      <div className="max-w-7xl mx-auto px-5 md:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 rounded-lg bg-gradient-to-br from-[#000080] via-[#081C4A] to-[#12343B] border border-[#1F535E] text-[#EEF3F8] p-7 md:p-9 flex flex-col justify-between">
            <div>
              <p className="text-sm font-medium text-[#F5B971] mb-2">Konsultasi &amp; Survei</p>
              <h2 className="text-3xl font-semibold tracking-tight text-[#EEF3F8]">
                Jadwalkan survei lokasi atau minta penawaran resmi
              </h2>
              <p className="mt-4 text-sm md:text-base text-[#C2D0DE] leading-relaxed">
                Pilih kirim rincian kebutuhan RAB atau langsung tentukan tanggal kunjungan tim teknik ke lokasi proyek Anda.
              </p>
            </div>

            <div className="mt-10 pt-8 border-t border-white/15 space-y-5 text-sm text-[#C7D6E2]">
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#F5B971] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-medium text-[#EEF3F8] font-mono tabular-nums">{settings.phone}</p>
                  <p className="text-[#98ACC0] mt-0.5">{settings.office_hours}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#F5B971] mt-0.5 shrink-0" aria-hidden="true" />
                <a href={`mailto:${settings.email}`} className="text-[#EEF3F8] hover:text-[#F5B971] transition-colors">
                  {settings.email}
                </a>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#F5B971] mt-0.5 shrink-0" aria-hidden="true" />
                <p className="leading-relaxed text-[#C2D0DE]">{settings.address}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex">
            {submittedInfo !== null ? (
              <div className="w-full rounded-lg border border-[#1F535E] bg-[#12343B] p-8 md:p-10 flex flex-col justify-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mb-4" aria-hidden="true" />
                <h3 className="text-xl font-semibold text-[#EEF3F8]">
                  {submittedInfo.kind === 'survey'
                    ? 'Permintaan jadwal survei lokasi telah diterima'
                    : 'Permintaan penawaran Anda telah diterima'}
                </h3>
                <p className="mt-2 text-sm text-[#C2D0DE] leading-relaxed">
                  Nomor referensi pengajuan Anda adalah{' '}
                  <span className="font-mono font-semibold text-[#F5B971] tabular-nums">
                    {submittedInfo.kind === 'survey' ? '#SRV-' : '#MKK-'}
                    {String(submittedInfo.id).padStart(4, '0')}
                  </span>
                  .{' '}
                  {submittedInfo.emailSent
                    ? `Data telah tersimpan di sistem dan notifikasi email otomatis sudah dikirim ke ${submittedInfo.recipientEmail}. Silakan pilih salah satu opsi di bawah bila ingin mengirim salinan tambahan via Email atau langsung terhubung melalui WhatsApp.`
                    : `Data telah tersimpan di sistem kami. Silakan pilih salah satu opsi di bawah untuk mengirim salinan langsung melalui Email atau WhatsApp.`}
                </p>

                <div className="mt-5 flex flex-wrap gap-3">
                  <a
                    href={`mailto:${encodeURIComponent(submittedInfo.recipientEmail)}?subject=${encodeURIComponent(submittedInfo.subjectText)}&body=${encodeURIComponent(submittedInfo.summaryText)}`}
                    className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors"
                  >
                    <Mail className="w-4 h-4" aria-hidden="true" />
                    <span>Kirim Salinan via Email</span>
                  </a>
                  {settings.whatsapp && (
                    <a
                      href={`https://wa.me/${settings.whatsapp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(submittedInfo.summaryText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-md transition-colors"
                    >
                      <MessageSquare className="w-4 h-4" aria-hidden="true" />
                      <span>Teruskan via WhatsApp</span>
                    </a>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSubmittedInfo(null)}
                  className="mt-6 self-start min-h-[44px] px-5 py-2.5 text-sm font-medium text-[#EEF3F8] bg-[#000000] border border-[#26606C] rounded-md hover:bg-[#17434D] transition-colors cursor-pointer"
                >
                  Kirim Permintaan Lain
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="w-full rounded-lg border border-[#1F535E] bg-[#12343B] p-6 md:p-8 space-y-5 shadow-xl shadow-black/50"
                noValidate
              >
                {/* Mode Tabs */}
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#0A1E22] border border-[#1F535E] rounded-md">
                  <button
                    type="button"
                    onClick={() => {
                      setFormMode('inquiry');
                      setErrorMsg('');
                    }}
                    className={`inline-flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 text-xs sm:text-sm font-medium rounded-sm transition-colors cursor-pointer ${
                      formMode === 'inquiry'
                        ? 'bg-[#B45309] text-white'
                        : 'text-[#C2D0DE] hover:text-white'
                    }`}
                  >
                    <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Minta Penawaran / RAB</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormMode('survey');
                      setErrorMsg('');
                    }}
                    className={`inline-flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 text-xs sm:text-sm font-medium rounded-sm transition-colors cursor-pointer ${
                      formMode === 'survey'
                        ? 'bg-[#B45309] text-white'
                        : 'text-[#C2D0DE] hover:text-white'
                    }`}
                  >
                    <CalendarDays className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Jadwalkan Survei Lokasi</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="inq-name" className="block text-sm font-medium text-[#DCE6EE] mb-1.5">
                      Nama Lengkap <span className="text-[#F5B971]">*</span>
                    </label>
                    <input
                      id="inq-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]"
                    />
                  </div>
                  <div>
                    <label htmlFor="inq-company" className="block text-sm font-medium text-[#DCE6EE] mb-1.5">
                      Perusahaan / Instansi
                    </label>
                    <input
                      id="inq-company"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Contoh: PT Maju Bersama"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="inq-email" className="block text-sm font-medium text-[#DCE6EE] mb-1.5">
                      Email <span className="text-[#F5B971]">*</span>
                    </label>
                    <input
                      id="inq-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@perusahaan.co.id"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]"
                    />
                  </div>
                  <div>
                    <label htmlFor="inq-phone" className="block text-sm font-medium text-[#DCE6EE] mb-1.5">
                      No. Telepon / WhatsApp <span className="text-[#F5B971]">*</span>
                    </label>
                    <input
                      id="inq-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706] tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="inq-service" className="block text-sm font-medium text-[#DCE6EE] mb-1.5">
                      Jenis Layanan <span className="text-[#F5B971]">*</span>
                    </label>
                    <select
                      id="inq-service"
                      value={serviceType}
                      onChange={(e) => setServiceType(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-[#EEF3F8] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]"
                    >
                      {services.map((s) => (
                        <option key={s.id} value={s.title}>
                          {s.title}
                        </option>
                      ))}
                      <option value="Konsultasi Lainnya">Konsultasi Lainnya</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="inq-location" className="block text-sm font-medium text-[#DCE6EE] mb-1.5">
                      {formMode === 'survey' ? 'Alamat Lengkap Lokasi Survei' : 'Lokasi Proyek'}{' '}
                      <span className="text-[#F5B971]">*</span>
                    </label>
                    <input
                      id="inq-location"
                      type="text"
                      required
                      value={projectLocation}
                      onChange={(e) => setProjectLocation(e.target.value)}
                      placeholder="Contoh: Kawasan Jababeka, Cikarang"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]"
                    />
                  </div>
                </div>

                {formMode === 'inquiry' ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="inq-area" className="block text-sm font-medium text-[#DCE6EE] mb-1.5">
                          Estimasi Luas (m²)
                        </label>
                        <input
                          id="inq-area"
                          type="number"
                          min={1}
                          value={areaM2}
                          onChange={(e) => setAreaM2(e.target.value)}
                          placeholder="Contoh: 1200"
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706] tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="inq-budget" className="block text-sm font-medium text-[#DCE6EE] mb-1.5">
                          Perkiraan Anggaran
                        </label>
                        <input
                          id="inq-budget"
                          type="text"
                          value={estimatedBudget}
                          onChange={(e) => setEstimatedBudget(e.target.value)}
                          placeholder="Opsional, misal Rp 5 Miliar"
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="inq-message" className="block text-sm font-medium text-[#DCE6EE] mb-1.5">
                        Ringkasan Kebutuhan Proyek <span className="text-[#F5B971]">*</span>
                      </label>
                      <textarea
                        id="inq-message"
                        rows={4}
                        required
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Ceritakan target jadwal, status lahan atau gambar kerja, dan spesifikasi khusus bila ada."
                        className="w-full px-3.5 py-2.5 text-sm text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706] leading-relaxed"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="srv-date" className="block text-sm font-medium text-[#DCE6EE] mb-1.5">
                          Pilih Tanggal Survei <span className="text-[#F5B971]">*</span>
                        </label>
                        <input
                          id="srv-date"
                          type="date"
                          required
                          min={getTomorrowIsoDate()}
                          value={surveyDate}
                          onChange={(e) => setSurveyDate(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono text-[#EEF3F8] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label htmlFor="srv-slot" className="block text-sm font-medium text-[#DCE6EE] mb-1.5">
                          Sesi Waktu Kunjungan <span className="text-[#F5B971]">*</span>
                        </label>
                        <select
                          id="srv-slot"
                          value={timeSlot}
                          onChange={(e) => setTimeSlot(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm text-[#EEF3F8] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="srv-notes" className="block text-sm font-medium text-[#DCE6EE] mb-1.5">
                        Catatan Kondisi Lahan &amp; Akses (Opsional)
                      </label>
                      <textarea
                        id="srv-notes"
                        rows={3}
                        value={surveyNotes}
                        onChange={(e) => setSurveyNotes(e.target.value)}
                        placeholder="Misalnya: lahan kosong siap ukur, butuh peninjauan renovasi gedung aktif, atau kontak PIC lapangan."
                        className="w-full px-3.5 py-2.5 text-sm text-[#EEF3F8] placeholder:text-[#7C93AA] bg-[#000000] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706] leading-relaxed"
                      />
                    </div>
                  </>
                )}

                {errorMsg && (
                  <p role="alert" className="text-sm font-medium text-red-400">
                    {errorMsg}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                  <p className="text-xs text-[#98ACC0]">
                    {formMode === 'survey'
                      ? 'Gratis biaya survei untuk wilayah Jabodetabek.'
                      : 'Seluruh informasi proyek dijaga kerahasiaannya.'}
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {submitting
                      ? 'Mengirim...'
                      : formMode === 'survey'
                      ? 'Ajukan Jadwal Survei'
                      : 'Kirim Permintaan Penawaran'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
