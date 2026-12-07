// Colour helpers of text layers (pure).

const linear = (channel: number): number => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

/** WCAG relative luminance of `#rrggbb` (invalid input is black): 0 .. 1. */
export const hexLuminance = (hex: string): number => {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) return 0;
  const [r, g, b] = [match[1], match[2], match[3]].map((part) => parseInt(part ?? '0', 16));
  return 0.2126 * linear(r ?? 0) + 0.7152 * linear(g ?? 0) + 0.0722 * linear(b ?? 0);
};

/** Text colour that reads on a plate of `hex` (a marker accent, a call-to-action pill). */
export const inkOn = (hex: string): string => (hexLuminance(hex) > 0.42 ? '#17120f' : '#ffffff');
