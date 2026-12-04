import React, { useEffect, useState } from 'react';
import { MaterialIcon } from './MaterialIcon.tsx';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackIcon?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackIcon = 'storefront',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} bg-gradient-to-br from-light-surface-container to-light-surface-variant flex flex-col items-center justify-center gap-xs text-light-on-surface-variant p-md text-center`}
      >
        <MaterialIcon name={fallbackIcon} className="text-[28px] text-light-primary" />
        <span className="font-label text-label-sm text-light-on-surface-variant line-clamp-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
