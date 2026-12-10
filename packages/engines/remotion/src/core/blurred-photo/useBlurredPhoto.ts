import { useLayoutEffect, useState } from 'react';
import { continueRender, delayRender, useVideoConfig } from 'remotion';

export interface PhotoBlur {
  /** Radius in output pixels. */
  readonly blur: number;
  readonly brightness: number;
  readonly saturation: number;
}

/** The blurred picture is this much smaller than the frame (a wide blur has no detail to lose). */
const FACTOR = 4;
/** Pictures kept around (preview sliders produce many); older blob URLs are freed. */
const CACHE_SIZE = 40;
const pending = new Map<string, Promise<string>>();
/** Finished pictures by key, so a photo shown again has its backdrop at once. */
const ready = new Map<string, string>();

const remember = (key: string, url: string): string => {
  ready.set(key, url);
  for (const oldest of ready.keys()) {
    if (ready.size <= CACHE_SIZE) break;
    const evicted = ready.get(oldest);
    ready.delete(oldest);
    if (evicted?.startsWith('blob:')) URL.revokeObjectURL(evicted);
  }
  return url;
};

const draw = async (
  src: string,
  frame: { width: number; height: number },
  look: PhotoBlur,
): Promise<string> => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = src;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(frame.width / FACTOR);
  canvas.height = Math.round(frame.height / FACTOR);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D context');
  context.imageSmoothingQuality = 'high';
  // The photo covers the frame, centred (like `object-fit: cover`).
  const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
  const width = canvas.width / scale;
  const height = canvas.height / scale;
  context.filter = `blur(${(look.blur / FACTOR).toFixed(2)}px) brightness(${String(look.brightness)}) saturate(${String(look.saturation)})`;
  context.drawImage(
    image,
    (image.naturalWidth - width) / 2,
    (image.naturalHeight - height) / 2,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve);
  });
  if (!blob) throw new Error('No picture');
  return URL.createObjectURL(blob);
};

/**
 * A photo blurred (and toned) to fill the frame, as a small picture made once per photo in the
 * composition itself, so the preview and the render agree. `null` until it is ready: renders wait
 * for it (`delayRender`); it stays `null` for a photo that cannot be read.
 */
export const useBlurredPhoto = (src: string, look: PhotoBlur): string | null => {
  const { width, height } = useVideoConfig();
  const { blur, brightness, saturation } = look;
  const key = [src, width, height, blur, brightness, saturation].join('|');
  const [, refresh] = useState(0);

  // A layout effect: the wait must be in place before the frame could be captured.
  useLayoutEffect(() => {
    if (ready.has(key)) return undefined;
    let active = true;
    const handle = delayRender(`Blurring photo ${src.slice(0, 60)}`);
    const job =
      pending.get(key) ??
      draw(src, { width, height }, { blur, brightness, saturation }).then((url) => remember(key, url));
    pending.set(key, job);
    void job
      .catch(() => null)
      .then(() => {
        pending.delete(key);
        if (active) refresh((count) => count + 1);
        continueRender(handle);
      });
    return () => {
      active = false;
    };
  }, [key, src, width, height, blur, brightness, saturation]);

  return ready.get(key) ?? null;
};
