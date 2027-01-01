import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'secondary' | 'subtle' | 'footer' | 'heroDark';
  label?: string;
}

export function PWAInstallButton({
  variant = 'secondary',
  label = 'Pasang Aplikasi',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const buttonClass =
    variant === 'heroDark'
      ? 'inline-flex items-center gap-2 min-h-[46px] px-5 py-3 text-sm font-medium text-[#EEF3F8] bg-[#12343B] border border-[#26606C] rounded-md hover:bg-[#17434D] hover:border-[#348594] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : variant === 'footer'
      ? 'inline-flex items-center gap-2 text-sm text-[#C2D0DE] hover:text-[#F5B971] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : variant === 'subtle'
      ? 'inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-[#EEF3F8] hover:text-[#F5B971] border border-[#1F535E] rounded-md hover:bg-[#12343B] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#EEF3F8] bg-[#12343B] border border-[#26606C] rounded-md hover:border-[#348594] hover:bg-[#17434D] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{isIOS ? 'Pasang di iOS' : label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-lg bg-[#12343B] border border-[#1F535E] p-6 shadow-2xl shadow-black/70 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="pwa-guide-title" className="text-lg font-semibold text-[#EEF3F8]">
                  {isIOS ? 'Pasang di iPhone atau iPad' : 'Pasang Aplikasi di Perangkat Anda'}
                </h3>
                <p className="mt-1 text-sm text-[#C2D0DE]">
                  Akses portofolio proyek, kalkulator estimasi, dan panel admin lebih cepat langsung dari layar utama.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md text-[#98ACC0] hover:bg-[#17434D] hover:text-[#EEF3F8] cursor-pointer"
                aria-label="Tutup panduan"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-[#C2D0DE] leading-relaxed">
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#F5B971] pt-0.5 tabular-nums">01.</span>
                  <span>
                    Ketuk ikon <strong className="font-semibold text-[#EEF3F8]">Bagikan</strong>{' '}
                    <Share className="inline w-4 h-4 -mt-0.5 text-[#C2D0DE]" aria-hidden="true" /> pada bilah browser Safari.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#F5B971] pt-0.5 tabular-nums">02.</span>
                  <span>
                    Gulir ke bawah lalu pilih <strong className="font-semibold text-[#EEF3F8]">Tambah ke Layar Utama</strong>.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#F5B971] pt-0.5 tabular-nums">03.</span>
                  <span>
                    Ketuk <strong className="font-semibold text-[#EEF3F8]">Tambah</strong> untuk menyelesaikan pemasangan.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-[#C2D0DE] leading-relaxed">
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#F5B971] pt-0.5 tabular-nums">01.</span>
                  <span>Buka menu browser (ikon titik tiga di pojok kanan atas pada Chrome atau Edge).</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#F5B971] pt-0.5 tabular-nums">02.</span>
                  <span>
                    Pilih <strong className="font-semibold text-[#EEF3F8]">Instal aplikasi</strong> atau{' '}
                    <strong className="font-semibold text-[#EEF3F8]">Tambahkan ke layar utama</strong>.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#F5B971] pt-0.5 tabular-nums">03.</span>
                  <span>Aplikasi dapat dibuka dalam tampilan penuh dan tetap menampilkan data yang sudah di-cache saat offline.</span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full py-2.5 px-4 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] transition-colors cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
