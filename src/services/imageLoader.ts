export const DEFAULT_PLACEHOLDER = '/resources/icons/placeholder.svg';

export function resolveImageSrc(src: string | undefined, fallback = DEFAULT_PLACEHOLDER): string {
  if (!src || !src.trim()) return fallback;
  return src.trim();
}

export function handleImageError(
  event: React.SyntheticEvent<HTMLImageElement>,
  fallback = DEFAULT_PLACEHOLDER
): void {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === 'true') return;
  img.dataset.fallbackApplied = 'true';
  img.src = fallback;
}
