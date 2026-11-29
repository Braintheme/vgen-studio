import { useEffect, useState } from 'react';
import { continueRender, delayRender } from 'remotion';
import { coverCrop, detailGrid, lumaOf, type DetailGrid } from './detail.js';

/** Columns of a detail grid; rows follow the frame's aspect. */
const GRID_COLS = 32;
/**
 * The photo is drawn this many times larger than the grid and averaged down in JS, so the
 * preview copy and the full-size original give (nearly) the same grid.
 */
const OVERSAMPLE = 3;

const cache = new Map<string, DetailGrid | null>();

const keyOf = (src: string, aspect: number): string => `${aspect.toFixed(4)}|${src}`;

const readGrid = (src: string, aspect: number): Promise<DetailGrid | null> =>
  new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        const cols = GRID_COLS;
        const rows = Math.max(1, Math.round(GRID_COLS / aspect));
        const width = cols * OVERSAMPLE;
        const height = rows * OVERSAMPLE;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) {
          resolve(null);
          return;
        }
        context.imageSmoothingQuality = 'high';
        const crop = coverCrop(image.naturalWidth, image.naturalHeight, aspect);
        context.drawImage(image, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, width, height);
        const fine = lumaOf(context.getImageData(0, 0, width, height).data);
        const coarse: number[] = [];
        for (let y = 0; y < rows; y += 1) {
          for (let x = 0; x < cols; x += 1) {
            let sum = 0;
            for (let dy = 0; dy < OVERSAMPLE; dy += 1) {
              for (let dx = 0; dx < OVERSAMPLE; dx += 1) {
                sum += fine[(y * OVERSAMPLE + dy) * width + x * OVERSAMPLE + dx] ?? 0;
              }
            }
            coarse.push(sum / (OVERSAMPLE * OVERSAMPLE));
          }
        }
        resolve(detailGrid(coarse, cols, rows));
      } catch {
        // A tainted canvas or a broken image: no map (callers fall back to a fixed layout).
        resolve(null);
      }
    };
    image.onerror = () => {
      resolve(null);
    };
    image.src = src;
  });

/**
 * Detail maps of photos cover-fitted to a frame of `aspect` (w / h), measured in the composition
 * so the preview and the render agree; rendering waits for them. `null` skips the work (every
 * entry is then `null`).
 */
export const useDetailGrids = (
  srcs: readonly string[] | null,
  aspect: number,
): readonly (DetailGrid | null)[] => {
  const keys = srcs ? srcs.map((src) => keyOf(src, aspect)) : [];
  const joined = keys.join('\n');
  const [grids, setGrids] = useState<readonly (DetailGrid | null)[]>(() =>
    keys.map((key) => cache.get(key) ?? null),
  );
  useEffect(() => {
    if (!srcs) {
      setGrids([]);
      return undefined;
    }
    if (keys.every((key) => cache.has(key))) {
      setGrids(keys.map((key) => cache.get(key) ?? null));
      return undefined;
    }
    let active = true;
    const handle = delayRender('Measuring calm areas of the photos');
    void Promise.all(
      srcs.map(async (src, index) => {
        const key = keys[index] ?? keyOf(src, aspect);
        if (!cache.has(key)) cache.set(key, await readGrid(src, aspect));
        return cache.get(key) ?? null;
      }),
    ).then((result) => {
      if (active) setGrids(result);
      continueRender(handle);
    });
    return () => {
      active = false;
    };
    // `joined` covers the sources and the aspect.
  }, [joined]);
  return srcs ? grids : [];
};
