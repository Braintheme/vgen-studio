// Server-side Remotion adapter of the RenderEngine contract. Only workers import this.
import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import {
  makeCancelSignal,
  renderFrames,
  renderMedia,
  renderStill,
  selectComposition,
  type CancelSignal,
} from '@remotion/renderer';
import type { EngineRenderInput, RenderEngine } from '@vgen/shared';
import { remotionEngineManifest } from '../manifest/index.js';
import { webpackOverride } from '../remotion/webpack-override.js';
import { ensureRemotionBrowser } from './browser.js';
import { createBundleManager, type EngineLog } from './bundle-manager.js';

export interface RemotionEngineOptions {
  /** Chromium tabs rendering frames in parallel; `null` lets Remotion decide (half the cores). */
  readonly concurrency: number | null;
  /** Prebuilt bundle (production images); bundled from sources at startup otherwise. */
  readonly bundleDir: string | null;
  /** Development: rebuild the bundle when composition sources change (never mid-render). */
  readonly watchSources?: boolean;
  readonly log?: EngineLog;
}

/** Sources that end up in the bundle: this engine and the shared contracts it imports. */
const sourceDirs = (): string[] => [
  fileURLToPath(new URL('..', import.meta.url)),
  path.dirname(fileURLToPath(import.meta.resolve('@vgen/shared'))),
];

const ENTRY_POINT = fileURLToPath(new URL('../remotion/index.ts', import.meta.url));

const linkSignal = (signal: AbortSignal): CancelSignal => {
  const { cancelSignal, cancel } = makeCancelSignal();
  if (signal.aborted) {
    cancel();
  } else {
    signal.addEventListener(
      'abort',
      () => {
        cancel();
      },
      { once: true },
    );
  }
  return cancelSignal;
};

const inputPropsOf = (input: EngineRenderInput) => ({ props: input.props, assets: input.assets });

export const createRemotionEngine = (options: RemotionEngineOptions): RenderEngine => {
  let browserExecutable: string | null = null;
  const prebuilt =
    options.bundleDir && existsSync(path.join(options.bundleDir, 'index.html')) ? options.bundleDir : null;
  const bundles = createBundleManager({
    build: () =>
      prebuilt ? Promise.resolve(prebuilt) : bundle({ entryPoint: ENTRY_POINT, webpackOverride }),
    watchDirs: !prebuilt && options.watchSources ? sourceDirs() : [],
    ...(options.log ? { log: options.log } : {}),
  });

  return {
    ...remotionEngineManifest,

    async init() {
      browserExecutable = await ensureRemotionBrowser();
      await bundles.start();
      options.log?.info('Remotion ready', {
        browser: browserExecutable,
        bundle: prebuilt ?? 'built from sources',
      });
    },

    render: (input, { outputPath, onProgress, signal }) =>
      bundles.use(async (url) => {
        const inputProps = inputPropsOf(input);
        const composition = await selectComposition({
          serveUrl: url,
          id: input.template.id,
          inputProps,
          browserExecutable,
        });
        const { encoding } = input;
        await renderMedia({
          serveUrl: url,
          composition,
          inputProps,
          outputLocation: outputPath,
          codec: 'h264',
          pixelFormat: 'yuv420p',
          // Lossless frames from Chrome: the default (JPEG at 80) softened fine detail before x264.
          imageFormat: 'png',
          // BT.709 matrix and tags like a Final Cut export. The default converts with BT.601 and
          // tags an sRGB transfer with no matrix: QuickTime then shifts skin tones and lifts the
          // shadows (their noise shows).
          colorSpace: 'bt709',
          crf: encoding.crf,
          x264Preset: encoding.x264Preset,
          encodingMaxRate: encoding.maxBitrate,
          encodingBufferSize: encoding.bufferSize,
          audioCodec: 'aac',
          audioBitrate: encoding.audioBitrate,
          sampleRate: encoding.audioSampleRate,
          // Silent AAC track when there is no music: uniform output for every platform/editor.
          enforceAudioTrack: true,
          concurrency: options.concurrency,
          browserExecutable,
          cancelSignal: linkSignal(signal),
          onProgress: ({ progress }) => {
            onProgress(progress);
          },
        });
      }),

    renderStill: (input, { outputPath, frame, signal }) =>
      bundles.use(async (url) => {
        const inputProps = inputPropsOf(input);
        const composition = await selectComposition({
          serveUrl: url,
          id: input.template.id,
          inputProps,
          browserExecutable,
        });
        await renderStill({
          serveUrl: url,
          composition,
          inputProps,
          frame,
          output: outputPath,
          imageFormat: 'jpeg',
          jpegQuality: 90,
          browserExecutable,
          cancelSignal: linkSignal(signal),
        });
      }),

    // Image outputs: frame i is slide i, written as lossless PNG (the worker encodes the JPEGs).
    renderStills: (input, { outputDir, scale, onProgress, signal }) =>
      bundles.use(async (url) => {
        const inputProps = inputPropsOf(input);
        const composition = await selectComposition({
          serveUrl: url,
          id: input.template.id,
          inputProps,
          browserExecutable,
        });
        await renderFrames({
          serveUrl: url,
          composition,
          inputProps,
          outputDir,
          imageFormat: 'png',
          imageSequencePattern: 'slide-[frame].[ext]',
          scale,
          concurrency: options.concurrency,
          browserExecutable,
          cancelSignal: linkSignal(signal),
          onStart: () => undefined,
          onFrameUpdate: (rendered) => {
            onProgress(rendered / Math.max(1, composition.durationInFrames));
          },
        });
        // Zero-padded frame numbers: name order is frame order.
        const files = (await readdir(outputDir)).filter((file) => file.endsWith('.png')).sort();
        return files.map((file) => path.join(outputDir, file));
      }),

    dispose() {
      bundles.stop();
      return Promise.resolve();
    },
  };
};

export { ensureRemotionBrowser } from './browser.js';
