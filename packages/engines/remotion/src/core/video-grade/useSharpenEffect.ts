import { useMemo } from 'react';
import { createEffect, type EffectsProp } from 'remotion';
import { sharpenPixels, sharpenWeight } from './sharpen.js';

interface SharpenParams {
  readonly weight: number;
  readonly step: number;
}

/**
 * Sharpening of the clip's own frames, on a canvas. Not an SVG `feConvolveMatrix`: without a GPU
 * Chrome computes that again for every tile of the page, which made renders ~50 times slower.
 */
const sharpen = createEffect<SharpenParams, CanvasRenderingContext2D>({
  type: 'vgen/sharpen',
  label: 'Sharpen',
  documentationLink: null,
  backend: '2d',
  calculateKey: ({ weight, step }) => `${String(weight)}|${String(step)}`,
  setup: (target) => {
    const context = target.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Sharpen: no 2D context');
    return context;
  },
  apply: ({ source, state: context, params, width, height }) => {
    context.drawImage(source, 0, 0, width, height);
    const input = context.getImageData(0, 0, width, height);
    const output = context.createImageData(width, height);
    sharpenPixels(input.data, output.data, width, height, params.weight, params.step);
    context.putImageData(output, 0, 0);
  },
  cleanup: () => undefined,
  schema: {},
  validateParams: () => undefined,
});

/**
 * The `effects` of a clip's `Video` for a sharpening amount (0..100), or undefined for none.
 * `pixelRatio`: clip pixels per output pixel (the sharpening is the same size on screen for any clip).
 */
export const useSharpenEffect = (amount: number, pixelRatio: number): EffectsProp | undefined => {
  const weight = sharpenWeight(amount);
  const step = Math.max(1, Math.round(pixelRatio));
  return useMemo(() => (weight > 0 ? [sharpen({ weight, step })] : undefined), [weight, step]);
};
