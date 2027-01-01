import { useState } from 'react';
import { Building2 } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  autoContainPortrait?: boolean;
}

export function SafeImage({
  src,
  alt,
  className = '',
  autoContainPortrait = false,
}: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [portraitSrc, setPortraitSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#12343B] text-[#98ACC0] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Building2 className="w-8 h-8 text-[#526D87] mb-2" aria-hidden="true" />
        <span className="text-xs font-medium text-[#C2D0DE] max-w-[200px] leading-snug">{alt}</span>
      </div>
    );
  }

  const isPortrait = autoContainPortrait && portraitSrc === src;
  const resolvedClassName = isPortrait
    ? className.replace(/\bobject-cover\b/g, 'object-contain')
    : className;

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onLoad={(e) => {
        if (!autoContainPortrait) return;
        const img = e.currentTarget;
        if (img.naturalHeight > img.naturalWidth) {
          setPortraitSrc(src);
        } else if (portraitSrc === src) {
          setPortraitSrc(null);
        }
      }}
      onError={() => setFailedSrc(src)}
      className={resolvedClassName}
    />
  );
}

