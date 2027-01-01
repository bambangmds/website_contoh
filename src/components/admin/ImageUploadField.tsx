import { useRef, useState, type ChangeEvent } from 'react';
import { ImagePlus, Loader2, Upload } from 'lucide-react';
import type { MediaFileItem } from '../../types';
import { SafeImage } from '../SafeImage';

export interface PresetImage {
  label: string;
  url: string;
}

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  token: string | null;
  presets: PresetImage[];
  uploadedGallery?: MediaFileItem[];
  onUploaded?: (item: MediaFileItem) => void;
  allowEmpty?: boolean;
}

export async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat diproses.'));
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        let dataUrl = canvas.toDataURL(outMime, 0.82);
        // Keep raw binary well under 1 MB MySQL max_allowed_packet (~1.15 MB base64 dataUrl)
        if (dataUrl.length > 1_150_000) {
          for (const quality of [0.8, 0.72, 0.62, 0.52]) {
            dataUrl = canvas.toDataURL('image/jpeg', quality);
            if (dataUrl.length <= 1_150_000) break;
          }
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ImageUploadField({
  label,
  value,
  onChange,
  token,
  presets,
  uploadedGallery = [],
  onUploaded,
  allowEmpty = false,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setUploadError('Gunakan file JPG, PNG, atau WebP.');
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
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
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah foto.');
      const item: MediaFileItem = {
        url: data.url,
        name: data.name || String(data.url).split('/').pop() || data.url,
        originalName: data.originalName || file.name,
        mimeType: data.mimeType,
        sizeBytes: data.sizeBytes,
        createdAt: data.createdAt,
        source: data.source,
      };
      onChange(item.url);
      if (onUploaded) onUploaded(item);
    } catch (err) {
      setUploadError((err as Error).message || 'Upload gagal.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-[#C7D6E2]">{label}</label>

      <div className="flex flex-col sm:flex-row gap-2">
        <select
          value={
            presets.some((p) => p.url === value) || uploadedGallery.some((g) => g.url === value)
              ? value
              : '__custom__'
          }
          onChange={(e) => {
            const v = e.target.value;
            if (v !== '__custom__') onChange(v);
          }}
          className="flex-1 min-h-[38px] px-3 py-1.5 text-xs bg-[#000000] text-[#EEF3F8] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
        >
          {allowEmpty && <option value="">(Tidak ditampilkan)</option>}
          <optgroup label="Foto Bawaan Proyek">
            {presets.map((p) => (
              <option key={p.url} value={p.url}>
                {p.label}
              </option>
            ))}
          </optgroup>
          {uploadedGallery.length > 0 && (
            <optgroup label="Foto Tersimpan (Database MySQL)">
              {uploadedGallery.map((g) => (
                <option key={g.url} value={g.url}>
                  {g.originalName || g.name}
                </option>
              ))}
            </optgroup>
          )}
          {!presets.some((p) => p.url === value) &&
            !uploadedGallery.some((g) => g.url === value) &&
            value && <option value="__custom__">URL / Upload Aktif</option>}
        </select>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{uploading ? 'Mengunggah...' : 'Upload Foto'}</span>
        </button>
      </div>

      <div className="flex items-center gap-3">
        <div className="w-16 h-12 rounded border border-[#26606C] bg-[#0A1E22] overflow-hidden shrink-0 flex items-center justify-center">
          {value ? (
            <SafeImage src={value} alt={label} className="w-full h-full object-contain" />
          ) : (
            <ImagePlus className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
          )}
        </div>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Atau tempel URL /api/media/... atau https://..."
          className="flex-1 min-h-[36px] px-3 py-1.5 text-xs font-mono bg-[#000000] text-[#EEF3F8] placeholder:text-[#7C93AA] border border-[#26606C] rounded-md focus:outline-none focus:ring-2 focus:ring-[#D97706]"
        />
      </div>

      {uploadError && <p className="text-xs font-medium text-red-400">{uploadError}</p>}
    </div>
  );
}

