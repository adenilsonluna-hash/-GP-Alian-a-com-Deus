/**
 * Strict URL sanitizers preventing javascript:, vbscript:, data:text/html,
 * and data:image/svg+xml injection in dynamic anchor href and image src attributes.
 */

const SAFE_IMAGE_DATA_PREFIX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=\s]+$/i;

export function sanitizeExternalHttpUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeImageSrc(rawSrc: unknown, fallback = '/logo-gp.jpg'): string {
  if (typeof rawSrc !== 'string') return fallback;
  const trimmed = rawSrc.trim();
  if (!trimmed) return fallback;

  // Relative same-origin asset path (e.g. /logo-gp.jpg), rejecting protocol-relative //evil.com
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  // Browser-generated object URLs (e.g. blob:https://...)
  if (trimmed.startsWith('blob:')) {
    return trimmed;
  }

  // Safe raster data URLs only (strictly excludes SVG and HTML)
  if (SAFE_IMAGE_DATA_PREFIX.test(trimmed)) {
    return trimmed;
  }

  // Safe external HTTPS/HTTP image URLs
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }

  return fallback;
}
