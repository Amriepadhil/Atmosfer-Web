import { memo, useEffect, useState } from 'react';
import { getInitials, getMonogramGradient, sanitizeImageUrl } from '../utils/yearbook';

interface SmartImageProps {
  src?: string;
  alt: string;
  fallbackLabel?: string;
  className?: string;
  imgClassName?: string;
  loading?: 'lazy' | 'eager';
  variant?: 'portrait' | 'landscape';
}

export const SmartImage = memo(function SmartImage({
  src,
  alt,
  fallbackLabel,
  className = '',
  imgClassName = 'h-full w-full object-cover',
  loading = 'lazy',
  variant = 'landscape',
}: SmartImageProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeImageUrl(src || '');

  useEffect(() => {
    setFailed(false);
  }, [safeSrc]);

  const showFallback = !safeSrc || failed;

  if (showFallback) {
    const label = fallbackLabel || alt || 'Atmosfer';
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden ${className}`}
        style={{ background: getMonogramGradient(label) }}
        aria-label={alt}
        role="img"
      >
        <span
          className={`font-serif-italic select-none tracking-tight text-white/85 ${
            variant === 'portrait' ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
          }`}
        >
          {variant === 'portrait' ? getInitials(label) : label.slice(0, 24)}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#181B26] ${className}`}>
      <img
        src={safeSrc}
        alt={alt}
        loading={loading}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={imgClassName}
      />
    </div>
  );
});
