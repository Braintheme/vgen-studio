// Pure "how busy is this part of a photo" maths (no DOM): a coarse map of local detail
// (luma gradients) and the mean detail of a rectangle, to find calm areas (sky, fog, a dark
// background) where something can sit over the photo without hiding its subject.

/** Part of the frame as fractions of its size (0..1). */
export interface FrameRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Local detail (0..1) per sample, row-major. */
export interface DetailGrid {
  readonly cols: number;
  readonly rows: number;
  readonly values: readonly number[];
}

/** Source rectangle of an image cover-fitted (centred) to a frame of `frameAspect` (w / h). */
export const coverCrop = (
  imageWidth: number,
  imageHeight: number,
  frameAspect: number,
): { readonly sx: number; readonly sy: number; readonly sw: number; readonly sh: number } => {
  const imageAspect = imageWidth / imageHeight;
  if (imageAspect > frameAspect) {
    const sw = imageHeight * frameAspect;
    return { sx: (imageWidth - sw) / 2, sy: 0, sw, sh: imageHeight };
  }
  const sh = imageWidth / frameAspect;
  return { sx: 0, sy: (imageHeight - sh) / 2, sw: imageWidth, sh };
};

/** Rec. 709 luma (0..1) of RGBA pixels. */
export const lumaOf = (rgba: ArrayLike<number>): number[] => {
  const luma: number[] = [];
  for (let index = 0; index + 3 < rgba.length; index += 4) {
    luma.push(
      (0.2126 * (rgba[index] ?? 0) + 0.7152 * (rgba[index + 1] ?? 0) + 0.0722 * (rgba[index + 2] ?? 0)) / 255,
    );
  }
  return luma;
};

/**
 * Detail per sample: the absolute luma differences to the right and bottom neighbours. Edges,
 * texture and contrast score high; flat areas (sky, fog, shadow) score near zero.
 */
export const detailGrid = (luma: ArrayLike<number>, cols: number, rows: number): DetailGrid => {
  const at = (x: number, y: number): number =>
    luma[Math.min(rows - 1, y) * cols + Math.min(cols - 1, x)] ?? 0;
  const values: number[] = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const here = at(x, y);
      values.push(Math.min(1, Math.abs(at(x + 1, y) - here) + Math.abs(at(x, y + 1) - here)));
    }
  }
  return { cols, rows, values };
};

/** Mean detail of the samples whose centres fall inside `rect` (the nearest one if none do). */
export const regionDetail = (grid: DetailGrid, rect: FrameRect): number => {
  const x0 = Math.max(0, Math.floor(rect.x * grid.cols));
  const y0 = Math.max(0, Math.floor(rect.y * grid.rows));
  const x1 = Math.min(grid.cols, Math.max(x0 + 1, Math.ceil((rect.x + rect.width) * grid.cols)));
  const y1 = Math.min(grid.rows, Math.max(y0 + 1, Math.ceil((rect.y + rect.height) * grid.rows)));
  let sum = 0;
  let count = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      sum += grid.values[y * grid.cols + x] ?? 0;
      count += 1;
    }
  }
  return count === 0 ? 0 : sum / count;
};
