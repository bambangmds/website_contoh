import { useEffect, useState } from 'react';
import { ArrowRight, Check, Layers, X } from 'lucide-react';
import type { ArticleItem, ProjectItem, ServiceItem } from '../types';
import { SafeImage } from './SafeImage';

export function ProjectDetailModal({
  project,
  onClose,
  onRequestSimilar,
}: {
  project: ProjectItem | null;
  onClose: () => void;
  onRequestSimilar: (category: string) => void;
}) {
  const [comparePct, setComparePct] = useState(50);
  const [showCompare, setShowCompare] = useState(false);

  useEffect(() => {
    setComparePct(50);
    setShowCompare(false);
  }, [project?.id]);

  if (!project) return null;

  const hasBefore = Boolean(project.before_image_url && project.before_image_url.trim());
  const progressGallery = project.progress_gallery || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-lg bg-[#12343B] border border-[#1F535E] shadow-2xl shadow-black/60"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[16/9] bg-[#0A1E22] select-none overflow-hidden">
          {showCompare && hasBefore ? (
            <>
              <SafeImage
                src={project.image_url}
                alt={`${project.title} - Sesudah`}
                className="w-full h-full object-cover object-top"
              />
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - comparePct}% 0 0)` }}
              >
                <SafeImage
                  src={project.before_image_url!}
                  alt={`${project.title} - Sebelum`}
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#F5B971] shadow-lg pointer-events-none"
                style={{ left: `${comparePct}%` }}
              />
              <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-sm bg-black/75 text-[11px] font-medium text-[#EEF3F8]">
                Sebelum
              </span>
              <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-sm bg-[#B45309]/90 text-[11px] font-medium text-white">
                Sesudah
              </span>
            </>
          ) : (
            <SafeImage
              src={project.image_url}
              alt={project.title}
              className="w-full h-full object-cover object-top"
            />
          )}

          {hasBefore && (
            <button
              type="button"
              onClick={() => setShowCompare((prev) => !prev)}
              className="absolute top-4 left-4 inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-md bg-[#000000]/85 text-xs font-medium text-[#F5B971] border border-[#26606C] hover:bg-[#17434D] cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showCompare ? 'Lihat Foto Utama' : 'Bandingkan Before–After'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail proyek"
            className="absolute top-4 right-4 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md bg-[#000000]/90 text-[#EEF3F8] border border-[#26606C] hover:bg-[#17434D] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {showCompare && hasBefore && (
          <div className="px-6 py-3 bg-[#0A1E22] border-b border-[#1F535E] flex items-center gap-3">
            <span className="text-xs text-[#98ACC0] whitespace-nowrap">Geser Before–After:</span>
            <input
              type="range"
              min={5}
              max={95}
              value={comparePct}
              onChange={(e) => setComparePct(Number(e.target.value))}
              className="w-full accent-[#D97706] cursor-pointer"
              aria-label="Geser perbandingan sebelum dan sesudah"
            />
            <span className="text-xs font-mono text-[#F5B971] tabular-nums w-10 text-right">
              {comparePct}%
            </span>
          </div>
        )}

        <div className="p-6 md:p-8">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#98ACC0]">
            <span>{project.category}</span>
            <span aria-hidden="true">·</span>
            <span>{project.location}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{project.year}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#F5B971]">{project.status}</span>
          </div>

          <h3 className="mt-2 text-2xl md:text-3xl font-semibold text-[#EEF3F8] tracking-tight">
            {project.title}
          </h3>
          <p className="mt-4 text-base text-[#C2D0DE] leading-relaxed">{project.summary}</p>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-6 py-5 border-y border-[#1F535E]">
            <div>
              <p className="text-xs text-[#98ACC0]">Luas Bangunan</p>
              <p className="mt-1 text-sm font-semibold text-[#EEF3F8] font-mono tabular-nums">
                {project.area_m2.toLocaleString('id-ID')} m²
              </p>
            </div>
            <div>
              <p className="text-xs text-[#98ACC0]">Nilai Kontrak</p>
              <p className="mt-1 text-sm font-semibold text-[#EEF3F8] font-mono tabular-nums">
                {project.budget_label || '-'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#98ACC0]">Durasi</p>
              <p className="mt-1 text-sm font-semibold text-[#EEF3F8] font-mono tabular-nums">
                {project.duration_months} Bulan
              </p>
            </div>
            <div>
              <p className="text-xs text-[#98ACC0]">Pemberi Tugas</p>
              <p className="mt-1 text-sm font-semibold text-[#EEF3F8]">{project.client_name || '-'}</p>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-[#C2D0DE]">Progres Pelaksanaan</span>
              <span className="font-mono font-semibold text-[#F5B971] tabular-nums">
                {project.progress_pct}%
              </span>
            </div>
            <div className="h-2 w-full bg-[#000000] rounded-sm overflow-hidden">
              <div
                className="h-full bg-[#D97706] transition-all"
                style={{ width: `${Math.min(100, Math.max(0, project.progress_pct))}%` }}
              />
            </div>
          </div>

          {project.scope_notes && (
            <div className="mt-6">
              <h4 className="text-sm font-semibold text-[#EEF3F8]">Lingkup &amp; Catatan Lapangan</h4>
              <p className="mt-2 text-sm text-[#C2D0DE] leading-relaxed">{project.scope_notes}</p>
            </div>
          )}

          {progressGallery.length > 0 && (
            <div className="mt-6 pt-6 border-t border-[#1F535E]">
              <h4 className="text-sm font-semibold text-[#EEF3F8] mb-3">
                Dokumentasi Tahap Konstruksi
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {progressGallery.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-md border border-[#1F535E] bg-[#0A1E22] overflow-hidden"
                  >
                    <div className="aspect-[16/10] bg-black">
                      <SafeImage
                        src={item.image_url}
                        alt={item.stage}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="p-2.5">
                      <p className="text-xs font-semibold text-[#F5B971]">{item.stage}</p>
                      {item.caption && (
                        <p className="text-[11px] text-[#C2D0DE] mt-0.5 leading-snug">
                          {item.caption}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#C2D0DE] border border-[#26606C] rounded-md hover:bg-[#17434D] hover:text-[#EEF3F8] transition-colors cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestSimilar(project.category);
              }}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] transition-colors cursor-pointer"
            >
              <span>Diskusikan Proyek Serupa</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ServiceDetailModal({
  service,
  onClose,
  onSelectService,
}: {
  service: ServiceItem | null;
  onClose: () => void;
  onSelectService: (title: string) => void;
}) {
  if (!service) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg bg-[#12343B] border border-[#1F535E] shadow-2xl shadow-black/60"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[4/3] max-h-[460px] w-full bg-[#0A1E22] flex items-center justify-center overflow-hidden">
          <SafeImage src={service.image_url} alt={service.title} className="w-full h-full object-contain" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail layanan"
            className="absolute top-4 right-4 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md bg-[#000000]/90 text-[#EEF3F8] border border-[#26606C] hover:bg-[#17434D] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 md:p-8">
          <p className="text-xs font-mono text-[#F5B971]">Layanan {service.code}</p>
          <h3 className="mt-1 text-2xl font-semibold text-[#EEF3F8] tracking-tight">{service.title}</h3>
          <p className="mt-3 text-base text-[#C2D0DE] leading-relaxed">{service.full_desc}</p>

          {service.deliverables.length > 0 && (
            <div className="mt-6 pt-5 border-t border-[#1F535E]">
              <h4 className="text-sm font-semibold text-[#EEF3F8] mb-3">Cakupan Pekerjaan Utama</h4>
              <ul className="space-y-2">
                {service.deliverables.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#C2D0DE]">
                    <Check className="w-4 h-4 text-[#F5B971] mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-8 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#C2D0DE] border border-[#26606C] rounded-md hover:bg-[#17434D] hover:text-[#EEF3F8] transition-colors cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectService(service.title);
              }}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] transition-colors cursor-pointer"
            >
              <span>Minta Penawaran</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ArticleReaderModal({
  article,
  onClose,
}: {
  article: ArticleItem | null;
  onClose: () => void;
}) {
  if (!article) return null;

  const formattedDate = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${article.published_at}T00:00:00`));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-lg bg-[#12343B] border border-[#1F535E] p-6 md:p-8 shadow-2xl shadow-black/60"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#98ACC0]">
            <span>{article.category}</span>
            <span aria-hidden="true">·</span>
            <span>{formattedDate}</span>
            <span aria-hidden="true">·</span>
            <span>{article.read_minutes} menit baca</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup artikel"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md text-[#98ACC0] hover:bg-[#17434D] hover:text-[#EEF3F8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h3 className="mt-3 text-2xl md:text-3xl font-semibold text-[#EEF3F8] tracking-tight leading-snug">
          {article.title}
        </h3>
        <p className="mt-2 text-sm text-[#98ACC0]">Oleh {article.author_name}</p>

        <div className="mt-6 pt-6 border-t border-[#1F535E] space-y-4 text-base text-[#C7D6E2] leading-relaxed">
          {article.body.split('\n\n').map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        <div className="mt-8 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] transition-colors cursor-pointer"
          >
            Selesai Membaca
          </button>
        </div>
      </div>
    </div>
  );
}
