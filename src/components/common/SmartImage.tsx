import { handleImageError, resolveImageSrc } from '../../services/imageLoader';

interface SmartImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallback?: string;
  eager?: boolean;
}

export default function SmartImage({
  src,
  alt,
  className = '',
  fallback,
  eager = false,
}: SmartImageProps) {
  return (
    <img
      src={resolveImageSrc(src, fallback)}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding={eager ? 'sync' : 'async'}
      onError={(e) => handleImageError(e, fallback)}
      className={className}
    />
  );
}
