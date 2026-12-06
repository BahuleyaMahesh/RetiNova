export const CHART_COLORS = {
  red: '#DC2626',
  redFill: 'rgba(220, 38, 38, 0.14)',
  green: '#059669',
  greenFill: 'rgba(5, 150, 105, 0.16)',
  blue: '#2563EB',
  blueFill: 'rgba(37, 99, 235, 0.14)',
  grayscale: '#33413B',
  grayscaleFill: 'rgba(51, 65, 59, 0.16)',
  emerald: '#059669',
  emeraldDark: '#047857',
  forest: '#0F2E22',
  amber: '#B45309',
  grid: '#E5EAE7',
  axis: '#5C6B64',
  tooltipBg: '#FFFFFF',
  tooltipBorder: '#D2DBD6',
} as const;

export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
export const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png'] as const;
export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MIN_IMAGE_DIMENSION = 16;
export const MAX_RECOMMENDED_SOURCE_PIXELS = 40_000_000; // 40 MP guard
export const ANALYSIS_MAX_DIMENSION = 640; // Consistent aspect-preserving analysis size
export const DARK_PIXEL_THRESHOLD = 50;
export const BRIGHT_PIXEL_THRESHOLD = 205;
