/** Strongest sharpening (at 100): the centre weight of the kernel grows by 4× this. */
const SHARPEN_MAX = 0.5;

/**
 * How much of the difference between a pixel and its four neighbours is added to it
 * (`amount`: 0..100). 0 = no sharpening; flat areas never change.
 */
export const sharpenWeight = (amount: number): number =>
  (Math.min(100, Math.max(0, amount)) / 100) * SHARPEN_MAX;

/**
 * Sharpens RGBA pixels into `output` (a 3×3 cross kernel, edge pixels repeated; alpha is copied).
 * `step`: distance to the neighbours, for a picture drawn smaller than it is.
 */
export const sharpenPixels = (
  input: Uint8ClampedArray,
  output: Uint8ClampedArray,
  width: number,
  height: number,
  weight: number,
  step = 1,
): void => {
  const centre = 1 + 4 * weight;
  const row = width * 4;
  for (let y = 0; y < height; y += 1) {
    const line = y * row;
    const up = Math.max(0, y - step) * row - line;
    const down = Math.min(height - 1, y + step) * row - line;
    for (let x = 0; x < width; x += 1) {
      const at = line + x * 4;
      const left = (Math.max(0, x - step) - x) * 4;
      const right = (Math.min(width - 1, x + step) - x) * 4;
      for (let i = at; i < at + 3; i += 1) {
        output[i] =
          centre * (input[i] ?? 0) -
          weight *
            ((input[i + left] ?? 0) +
              (input[i + right] ?? 0) +
              (input[i + up] ?? 0) +
              (input[i + down] ?? 0));
      }
      output[at + 3] = input[at + 3] ?? 255;
    }
  }
};
