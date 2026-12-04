import { useEffect, useState } from 'react';
import { Camera } from 'lucide-react';
import { isSafeImageSource } from '../utils/imageMedia';

interface EditorialImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
}

export function EditorialImage({
  src,
  alt,
  className = '',
  aspectClassName = 'aspect-[3/4]',
}: EditorialImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const safeSrc = isSafeImageSource(src) ? src.trim() : '';

  if (!safeSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-3 bg-[#EFECE4] border border-[#141413]/10 p-6 text-center ${aspectClassName} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Camera className="h-6 w-6 text-[#8C5E3C]" aria-hidden="true" />
        <p className="font-editorial text-lg text-[#141413]">{alt}</p>
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`block w-full object-cover ${className}`}
    />
  );
}
