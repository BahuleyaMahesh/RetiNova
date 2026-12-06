export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'Unavailable';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  return `${value.toFixed(exp === 0 ? 0 : 2)} ${units[exp]}`;
}

export function formatNumber(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'Unavailable';
  }
  return value.toFixed(decimals);
}

export function formatInteger(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'Unavailable';
  }
  return Math.round(value).toLocaleString('en-US');
}

export function formatPercentage(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'Unavailable';
  }
  return `${value.toFixed(decimals)}%`;
}

export function computeAspectRatioLabel(width: number, height: number): string {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return 'Unavailable';
  }
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const w = Math.round(width);
  const h = Math.round(height);
  const divisor = gcd(w, h);
  const rw = w / divisor;
  const rh = h / divisor;
  if (rw <= 20 && rh <= 20) {
    return `${rw}:${rh} (${(width / height).toFixed(2)})`;
  }
  return `${(width / height).toFixed(2)}:1`;
}

export function formatTimestamp(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Unavailable';
    return new Intl.DateTimeFormat('en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return isoString;
  }
}

export function detectColourFormatFromMime(mimeType: string, hasTransparency: boolean): string {
  const lower = mimeType.toLowerCase();
  if (lower === 'image/png') {
    return hasTransparency ? 'PNG · RGBA (8-bit/channel with alpha)' : 'PNG · RGB (8-bit/channel, opaque)';
  }
  if (lower === 'image/jpeg' || lower === 'image/jpg') {
    return 'JPEG · RGB (8-bit/channel, sRGB)';
  }
  return hasTransparency ? 'RGBA (8-bit/channel)' : 'RGB (8-bit/channel)';
}
