import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Database,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CompanySettings, MediaFileItem, ProjectItem, ServiceItem } from '../../types';
import { SafeImage } from '../SafeImage';
import { compressImageToDataUrl } from './ImageUploadField';

interface MediaGalleryTabProps {
  gallery: MediaFileItem[];
  token: string | null;
  settings: CompanySettings | null;
  services: ServiceItem[];
  projects: ProjectItem[];
  dbConnected: boolean;
  dbConfigured: boolean;
  dbMessage?: string;
  loading?: boolean;
  errorMessage?: string | null;
  onRefresh?: () => void;
  onOpenMysqlSettings?: () => void;
  onUploaded: (item: MediaFileItem) => void;
  onRequestDelete: (item: MediaFileItem, usedIn: string[]) => void;
  notify: (type: 'ok' | 'err', text: string) => void;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function formatDateShort(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function MediaGalleryTab({
  gallery,
  token,
  settings,
  services,
  projects,
  dbConnected,
  dbConfigured,
  dbMessage,
  loading = false,
  errorMessage = null,
  onRefresh,
  onOpenMysqlSettings,
  onUploaded,
  onRequestDelete,
  notify,
}: MediaGalleryTabProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const getUsageLabels = (url: string): string[] => {
    const used: string[] = [];
    if (settings?.hero_image_url === url) {
      used.push('Banner Utama');
    }
    if (settings?.logo_url === url) {
      used.push('Logo Perusahaan');
    }
    for (const s of services) {
      if (s.image_url === url) used.push(`Layanan: ${s.title}`);
    }
    for (const p of projects) {
      if (p.image_url === url || p.before_image_url === url) {
        used.push(`Proyek: ${p.title}`);
      } else if (p.progress_gallery?.some((g) => g.image_url === url)) {
        used.push(`Progres: ${p.title}`);
      }
    }
    return used;
  };

  const handleFilesSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploading(true);
    let successCount = 0;
    try {
      for (const file of files) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          notify('err', `Format "${file.name}" tidak didukung. Gunakan JPG, PNG, atau WebP.`);
          continue;
        }
        const dataUrl = await compressImageToDataUrl(file);
        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ filename: file.name, dataUrl }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Gagal mengunggah ${file.name}.`);
        }
        onUploaded({
          url: data.url,
          name: data.name || String(data.url).split('/').pop() || data.url,
          originalName: data.originalName || file.name,
          mimeType: data.mimeType,
          sizeBytes: data.sizeBytes,
          createdAt: data.createdAt,
          source: data.source,
        });
        successCount += 1;
      }
      if (successCount > 0) {
        notify(
          'ok',
          `${successCount} foto berhasil disimpan${dbConfigured ? ' ke database MySQL VPS' : ' (mode preview lokal)'}.`
        );
      }
    } catch (err) {
      notify('err', (err as Error).message || 'Gagal mengunggah foto.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleCopy = (url: string) => {
    navigator.clipboard?.writeText(url);
    setCopiedUrl(url);
    window.setTimeout(() => {
      setCopiedUrl((prev) => (prev === url ? null : prev));
    }, 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#EEF3F8] tracking-tight">Galeri Foto</h2>
          <p className="mt-1 text-sm text-[#C2D0DE]">
            Unggah, lihat, salin URL, dan hapus foto yang tersimpan di database MySQL VPS untuk dipakai pada Banner, Layanan, atau Proyek.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onRefresh && (
            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-sm font-medium text-[#EEF3F8] bg-[#12343B] border border-[#26606C] hover:bg-[#17434D] disabled:opacity-60 rounded-md cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{loading ? 'Memuat...' : 'Muat Ulang'}</span>
            </button>
          )}
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFilesSelected}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-[#B45309] hover:bg-[#C9620D] disabled:opacity-60 rounded-md cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{uploading ? 'Menyimpan...' : 'Upload Foto Baru'}</span>
          </button>
        </div>
      </div>

      <div
        className={`rounded-lg border p-4 flex flex-wrap items-start justify-between gap-3 text-xs md:text-sm ${
          dbConnected
            ? 'bg-emerald-950/35 border-emerald-700/60 text-emerald-100'
            : 'bg-amber-950/35 border-amber-600/60 text-amber-100'
        }`}
      >
        <div className="flex items-start gap-3 flex-1 min-w-[240px]">
          <Database className="w-4 h-4 shrink-0 mt-0.5 text-[#F5B971]" aria-hidden="true" />
          <div className="space-y-1 leading-relaxed">
            {dbConnected ? (
              <p>
                Penyimpanan aktif di database MySQL VPS (tabel <span className="font-mono">media_files</span>). Total{' '}
                <strong>{gallery.length}</strong> foto tersedia langsung dari MySQL VPS.
              </p>
            ) : dbConfigured ? (
              <>
                <p className="font-semibold text-[#FDE68A]">
                  Koneksi MySQL VPS belum terhubung dari server ini.
                </p>
                <p className="text-amber-100/90">
                  {dbMessage ||
                    'Pastikan host, port 3306, firewall VPS (izinkan koneksi eksternal / Vercel), dan kredensial MySQL aktif.'}
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold text-[#FDE68A]">
                  Server ini masih berjalan di Mode Preview Lokal (belum terhubung ke MySQL VPS).
                </p>
                <p className="text-amber-100/90">
                  Jika Anda melihat ini di <strong>Vercel</strong>, file <span className="font-mono">.env</span> tidak ikut terunggah ke GitHub. Tambahkan{' '}
                  <span className="font-mono">DB_HOST</span>, <span className="font-mono">DB_PORT</span>,{' '}
                  <span className="font-mono">DB_USER</span>, <span className="font-mono">DB_PASSWORD</span>,{' '}
                  <span className="font-mono">DB_NAME</span>, dan <span className="font-mono">SESSION_SECRET</span> di{' '}
                  <strong>Vercel Dashboard → Settings → Environment Variables</strong> lalu lakukan <strong>Redeploy</strong>.
                </p>
              </>
            )}
          </div>
        </div>
        {!dbConnected && onOpenMysqlSettings && (
          <button
            type="button"
            onClick={onOpenMysqlSettings}
            className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-[#0E2233] bg-[#F5B971] hover:bg-[#F7C78C] rounded-md whitespace-nowrap cursor-pointer"
          >
            <span>Cek Pengaturan MySQL</span>
          </button>
        )}
      </div>

      {errorMessage && (
        <div className="rounded-lg border border-red-600/70 bg-red-950/40 p-4 flex flex-wrap items-center justify-between gap-3 text-xs md:text-sm text-red-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 min-h-[32px] px-3 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-md cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Coba Lagi</span>
            </button>
          )}
        </div>
      )}

      {loading && gallery.length === 0 ? (
        <div className="bg-[#12343B] border border-[#1F535E] rounded-lg p-12 text-center">
          <Loader2 className="w-9 h-9 text-[#F5B971] mx-auto mb-3 animate-spin" aria-hidden="true" />
          <p className="text-sm text-[#C2D0DE]">Memuat daftar foto dari database MySQL VPS...</p>
        </div>
      ) : gallery.length === 0 ? (
        <div className="bg-[#12343B] border border-[#1F535E] rounded-lg p-12 text-center">
          <ImagePlus className="w-10 h-10 text-[#64748B] mx-auto mb-3" aria-hidden="true" />
          <h3 className="text-base font-semibold text-[#EEF3F8]">
            {dbConnected
              ? 'Belum ada foto di tabel media_files'
              : 'Galeri foto MySQL belum termuat'}
          </h3>
          <p className="mt-1.5 text-sm text-[#C2D0DE] max-w-lg mx-auto">
            {dbConnected
              ? 'Klik tombol Upload Foto Baru di atas untuk menyimpan foto JPG, PNG, atau WebP langsung ke database MySQL VPS.'
              : 'Setelah variabel koneksi MySQL VPS diatur di Environment Variables dan server terhubung, seluruh foto dari tabel media_files akan otomatis tampil di sini.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {gallery.map((item) => {
            const usedIn = getUsageLabels(item.url);
            return (
              <div
                key={item.url}
                className="bg-[#12343B] border border-[#1F535E] rounded-lg overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#0A1E22] border-b border-[#1F535E] overflow-hidden flex items-center justify-center">
                  <SafeImage
                    src={item.url}
                    alt={item.originalName || item.name}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p
                      className="text-sm font-semibold text-[#EEF3F8] truncate"
                      title={item.originalName || item.name}
                    >
                      {item.originalName || item.name}
                    </p>
                    <p className="mt-1 text-xs font-mono text-[#98ACC0]">
                      {formatBytes(item.sizeBytes)} · {formatDateShort(item.createdAt)}
                    </p>
                    {usedIn.length > 0 ? (
                      <p className="mt-2 text-xs text-emerald-300 leading-snug">
                        Dipakai: {usedIn.slice(0, 2).join(', ')}
                        {usedIn.length > 2 ? ` (+${usedIn.length - 2})` : ''}
                      </p>
                    ) : (
                      <p className="mt-2 text-xs text-[#98ACC0]">Belum dipakai di konten</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#1F535E]">
                    <button
                      type="button"
                      onClick={() => handleCopy(item.url)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors cursor-pointer"
                    >
                      {copiedUrl === item.url ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>URL Disalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Salin URL</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDelete(item, usedIn)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-md transition-colors cursor-pointer"
                      aria-label={`Hapus foto ${item.originalName || item.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
