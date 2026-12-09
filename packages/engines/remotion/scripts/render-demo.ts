// Renders demo videos (or stills) of a template from the fixture pair.
// Usage: pnpm --filter @vgen/engine-remotion demo [--template=before-after] [--effects=a,b] [--formats=9:16,16:9]
//        [--frames=60,150 | --frames=40-80] [--png] [--range=40-120] [--crf=0]
//        [--duration=13] [--out=dir] [--set=params.finale=rereveal] [--set='texts.x.value=Line 1\nLine 2']
//        [--clip=<video>] [--screens=<dir of images>]   (templates with a video / list slot)
//        [--scenes=<dir of photos and videos>]   (a `visual` list slot, e.g. marketing-reel;
//        texts per scene: --set='params.scenes.0.text=Hello *world*')
//        [--scale=2]   (image templates: every slide is a still; 2 = twice the format's size)
//        [--list=photos:<dir of images>]   (any other image list slot, files sorted by name)
//        [--image=title:<file>]   (a settings image, `imageAssetField`; also set its param:
//        --set=params.titleImage=00000000-0000-4000-8000-000000000999)
import { copyFile, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import sharp from 'sharp';
import { clipSize, cutVideoClip, probeVideo } from '@vgen/media';
import {
  FORMAT_IDS,
  FormatSchema,
  FORMATS,
  parseTemplateProps,
  slotRangePath,
  valueAtPath,
} from '@vgen/shared';
import { REVEAL_EFFECTS } from '../src/core/reveals/registry.js';
import { webpackOverride } from '../src/remotion/webpack-override.js';
import { ensureRemotionBrowser } from '../src/server/browser.js';
import { serveDirectory } from './lib/static-server.js';
import { remotionEngineManifest } from '../src/manifest/index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(here, '../../../../fixtures');
const studioDir = path.join(fixturesDir, '.studio');

const { values } = parseArgs({
  options: {
    template: { type: 'string', default: 'before-after' },
    /** Folder with before.jpg / after.jpg to use instead of the fixtures. */
    photos: { type: 'string' },
    /** Reveal effects to render (templates with a `revealEffect` param); default: all allowed. */
    effects: { type: 'string' },
    formats: { type: 'string', default: '9:16' },
    frames: { type: 'string' },
    /** Seconds; the template's default when omitted. */
    duration: { type: 'string' },
    out: { type: 'string', default: path.join(fixturesDir, 'renders') },
    set: { type: 'string', multiple: true, default: [] },
    concurrency: { type: 'string' },
    /** Lossless PNG stills instead of JPEG (pixel-level comparisons). */
    png: { type: 'boolean', default: false },
    /** Render only this frame range of the video, e.g. `40-120`. */
    range: { type: 'string' },
    crf: { type: 'string', default: '18' },
    /** Video for a template's video slot (cut like the worker does). */
    clip: { type: 'string' },
    /** Folder of images (sorted by name) for a template's list slot. */
    screens: { type: 'string' },
    /** Folder of photos and videos (sorted by name) for a template's `visual` list slot. */
    scenes: { type: 'string' },
    /** Pixel density of stills (image templates render every slide when `--frames` is omitted). */
    scale: { type: 'string', default: '1' },
    /** `<slot>:<dir>`: images (sorted by name) for another image list slot. */
    list: { type: 'string', multiple: true, default: [] },
    /** `<key>:<file>`: a settings image (`TemplateDefinition.imageAssets`), drawn as is. */
    image: { type: 'string', multiple: true, default: [] },
  },
});

/** `key:value` options split at the first colon. */
const keyed = (entries: readonly string[]): [string, string][] =>
  entries.map((entry) => {
    const at = entry.indexOf(':');
    return [entry.slice(0, at), path.resolve(entry.slice(at + 1))];
  });
const extraLists = await Promise.all(
  keyed(values.list).map(async ([key, dir]) => ({
    key,
    dir,
    files: (await readdir(dir)).filter((file) => /\.(jpe?g|png|webp)$/i.test(file)).sort(),
  })),
);

/** `40-44` -> [40, 41, 42, 43, 44]; `60,150` -> [60, 150]. */
const parseFrames = (spec: string): number[] =>
  spec.split(',').flatMap((part) => {
    const [from, to] = part.split('-').map(Number);
    if (from === undefined || Number.isNaN(from)) return [];
    if (to === undefined) return [from];
    return Array.from({ length: to - from + 1 }, (_, index) => from + index);
  });

const template = remotionEngineManifest.templates.find((candidate) => candidate.id === values.template);
if (!template) {
  throw new Error(
    `Unknown template "${values.template}" (${remotionEngineManifest.templates.map((t) => t.id).join(', ')})`,
  );
}
const fakeId = (index: number): string => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
const videoSlot = template.mediaSlots.find((slot) => slot.kind === 'video');
const listSlot = template.mediaSlots.find((slot) => slot.multiple);
const IMAGE = /\.(jpe?g|png|webp)$/i;
const VIDEO = /\.(mp4|mov|m4v|webm)$/i;
const screenFiles = values.screens
  ? (await readdir(path.resolve(values.screens))).filter((file) => IMAGE.test(file)).sort()
  : [];
const sceneDir = path.resolve(values.scenes ?? '.');
const sceneFiles = values.scenes
  ? (await readdir(sceneDir)).filter((file) => IMAGE.test(file) || VIDEO.test(file)).sort()
  : [];
if (listSlot?.kind === 'visual' && sceneFiles.length === 0) {
  throw new Error(`Template "${template.id}" needs --scenes=<dir> for its "${listSlot.key}" slot`);
}
if (videoSlot && !values.clip) {
  throw new Error(`Template "${template.id}" needs --clip=<video> for its "${videoSlot.key}" slot`);
}
const media: Record<string, string | string[]> = {
  before: '00000000-0000-4000-8000-00000000b4f0',
  after: '00000000-0000-4000-8000-0000000a47e2',
  ...(videoSlot ? { [videoSlot.key]: fakeId(1) } : {}),
  ...(listSlot
    ? {
        [listSlot.key]: (listSlot.kind === 'visual' ? sceneFiles : screenFiles).map((_, index) =>
          fakeId(100 + index),
        ),
      }
    : {}),
  ...Object.fromEntries(
    extraLists.map((list, listIndex) => [
      list.key,
      list.files.map((_, index) => fakeId(1000 * (listIndex + 2) + index)),
    ]),
  ),
};
/** Effects this template accepts (null: it has no reveal effect choice). */
const effects: (string | null)[] = (values.effects?.split(',') ?? REVEAL_EFFECTS.ids).filter(
  (effect) => parseTemplateProps(template, { media, params: { revealEffect: effect } }).success,
);
if (effects.length === 0 || parseTemplateProps(template, { media, params: { revealEffect: '?' } }).success) {
  effects.splice(0, effects.length, null);
}
const formats = (values.formats === 'all' ? FORMAT_IDS.join(',') : values.formats)
  .split(',')
  .map((format) => FormatSchema.parse(format));
const frames = values.frames ? parseFrames(values.frames) : undefined;
const scale = Number(values.scale);
const range = values.range?.split('-').map(Number) as [number, number] | undefined;

/** `--set=params.finale=rereveal` style overrides for quick experiments. */
const overrides = values.set.reduce<Record<string, unknown>>((acc, entry) => {
  const [key = '', ...rest] = entry.split('=');
  // `\n` in a value is a line break (multi-line texts).
  const raw = rest.join('=').replace(/\\+n/g, '\n');
  const value: unknown =
    raw === 'true' ? true : raw === 'false' ? false : Number.isNaN(Number(raw)) ? raw : Number(raw);
  const pathParts = key.split('.');
  let cursor = acc;
  pathParts.slice(0, -1).forEach((part) => {
    cursor[part] ??= {};
    cursor = cursor[part] as Record<string, unknown>;
  });
  cursor[pathParts[pathParts.length - 1] ?? key] = value;
  return acc;
}, {});

/**
 * Item settings of a `visual` slot: a video's fragment (its first seconds, the template's default
 * length) and its mirrored length, like the admin; `--set=params.scenes.<n>.…` on top.
 */
const sceneVideos = await Promise.all(
  sceneFiles.map(async (file) => (VIDEO.test(file) ? probeVideo(path.join(sceneDir, file)) : null)),
);
if (listSlot?.items) {
  const field = listSlot.items.field.split('.');
  const parent = field.slice(0, -1).reduce<Record<string, unknown>>((cursor, part) => {
    cursor[part] ??= {};
    return cursor[part] as Record<string, unknown>;
  }, overrides);
  const key = field.at(-1) ?? '';
  const given = (parent[key] ?? {}) as Record<string, Record<string, unknown> | undefined>;
  parent[key] = sceneFiles.map((_, index) => {
    const video = sceneVideos[index];
    const own = given[String(index)] ?? {};
    if (!video || !listSlot.items?.range) return own;
    const endSec = Math.min(3.5, video.durationSec);
    return {
      [listSlot.items.range]: { startSec: 0, endSec },
      ...(listSlot.items.length ? { [listSlot.items.length]: endSec } : {}),
      ...own,
    };
  });
}

// --photos=<dir> with before.jpg/after.jpg (e.g. stills of a reference video); else the fixtures.
const photosDir = values.photos ? path.resolve(values.photos) : studioDir;
const sizeOf = async (file: string): Promise<{ width: number; height: number }> => {
  const { width, height } = await sharp(path.join(photosDir, file)).metadata();
  return { width, height };
};
const fixtureInfo = { before: await sizeOf('before.jpg'), after: await sizeOf('after.jpg') };

await mkdir(values.out, { recursive: true });
// Everything the composition loads is served from one folder.
const assetsDir = path.join(values.out, '.demo-assets');
await rm(assetsDir, { recursive: true, force: true });
await mkdir(assetsDir, { recursive: true });
await copyFile(path.join(photosDir, 'before.jpg'), path.join(assetsDir, 'before.jpg'));
await copyFile(path.join(photosDir, 'after.jpg'), path.join(assetsDir, 'after.jpg'));
const screens = await Promise.all(
  screenFiles.map(async (file, index) => {
    const name = `screen-${String(index).padStart(2, '0')}${path.extname(file).toLowerCase()}`;
    const source = path.join(path.resolve(values.screens ?? '.'), file);
    await copyFile(source, path.join(assetsDir, name));
    const { width, height } = await sharp(source).metadata();
    return { name, width, height };
  }),
);
const sceneImages = await Promise.all(
  sceneFiles.map(async (file, index) => {
    if (!IMAGE.test(file)) return null;
    const name = `scene-${String(index).padStart(2, '0')}${path.extname(file).toLowerCase()}`;
    await copyFile(path.join(sceneDir, file), path.join(assetsDir, name));
    const { width, height } = await sharp(path.join(sceneDir, file)).metadata();
    return { name, width, height };
  }),
);
const extraMedia = Object.fromEntries(
  await Promise.all(
    extraLists.map(async (list) => [
      list.key,
      await Promise.all(
        list.files.map(async (file, index) => {
          const name = `${list.key}-${String(index).padStart(2, '0')}${path.extname(file).toLowerCase()}`;
          await copyFile(path.join(list.dir, file), path.join(assetsDir, name));
          const { width, height } = await sharp(path.join(list.dir, file)).metadata();
          return { kind: 'image', name, width, height };
        }),
      ),
    ]),
  ),
) as Record<string, { kind: 'image'; name: string; width: number; height: number }[]>;
const settingsImages = Object.fromEntries(
  await Promise.all(
    keyed(values.image).map(async ([key, file]) => {
      const name = `image-${key}${path.extname(file).toLowerCase()}`;
      await copyFile(file, path.join(assetsDir, name));
      const { width, height } = await sharp(file).metadata();
      return [key, { kind: 'image', name, width, height }] as const;
    }),
  ),
);
const server = await serveDirectory(assetsDir);
const base = server.baseUrl;

/** Cuts the props' clip range like the worker (output fps, sized for the frame). */
const prepareClip = async (props: { fps: number; format: keyof typeof FORMATS }, range: unknown) => {
  if (!videoSlot || !values.clip) return {};
  const source = path.resolve(values.clip);
  const info = await probeVideo(source);
  if (!info) throw new Error(`${source}: no video stream`);
  const value = (range ?? {}) as { startSec?: number; endSec?: number };
  const startSec = value.startSec ?? 0;
  const durationSec = Math.min(value.endSec ?? info.durationSec, info.durationSec) - startSec;
  const size = clipSize(info, FORMATS[props.format], 2, 2880);
  const name = `clip-${props.format.replace(':', 'x')}-${String(props.fps)}.mp4`;
  await cutVideoClip(source, path.join(assetsDir, name), {
    startSec,
    durationSec,
    fps: props.fps,
    size,
    keepAudio: info.hasAudio,
  });
  return {
    [videoSlot.key]: {
      kind: 'video',
      src: `${base}/${name}`,
      ...size,
      durationSec,
      startSec: 0,
      hasAudio: info.hasAudio,
    },
  };
};

/** The files of a `visual` slot: photos as they are, videos cut to their item's fragment. */
const prepareScenes = async (props: { fps: number; format: keyof typeof FORMATS }) => {
  if (listSlot?.kind !== 'visual') return [];
  return Promise.all(
    sceneFiles.map(async (file, index) => {
      const image = sceneImages[index];
      if (image)
        return { kind: 'image', src: `${base}/${image.name}`, width: image.width, height: image.height };
      const info = sceneVideos[index];
      if (!info) throw new Error(`${file}: no video stream`);
      const rangePath = slotRangePath(listSlot, index);
      const value = (rangePath ? valueAtPath(props, rangePath) : null) as {
        startSec?: number;
        endSec?: number;
      } | null;
      const startSec = value?.startSec ?? 0;
      const durationSec = Math.min(value?.endSec ?? info.durationSec, info.durationSec) - startSec;
      const size = clipSize(info, FORMATS[props.format], 2, 2880);
      const name = `scene-${String(index).padStart(2, '0')}-${props.format.replace(':', 'x')}.mp4`;
      await cutVideoClip(path.join(sceneDir, file), path.join(assetsDir, name), {
        startSec,
        durationSec,
        fps: props.fps,
        size,
        keepAudio: info.hasAudio,
      });
      return {
        kind: 'video',
        src: `${base}/${name}`,
        ...size,
        durationSec,
        startSec: 0,
        hasAudio: info.hasAudio,
      };
    }),
  );
};

const browserExecutable = await ensureRemotionBrowser();
const t0 = performance.now();
const serveUrl = await bundle({
  entryPoint: path.resolve(here, '../src/remotion/index.ts'),
  webpackOverride,
});
console.log(`bundled in ${Math.round(performance.now() - t0)} ms`);

for (const format of formats) {
  for (const effect of effects) {
    const parsed = parseTemplateProps(template, {
      ...overrides,
      media,
      format,
      ...(values.duration ? { durationSec: Number(values.duration) } : {}),
      params: { ...(overrides['params'] as object | undefined), ...(effect ? { revealEffect: effect } : {}) },
    });
    if (!parsed.success) {
      throw parsed.error;
    }
    const inputProps = {
      props: parsed.data,
      assets: {
        media: {
          before: { kind: 'image', src: `${base}/before.jpg`, ...fixtureInfo.before },
          after: { kind: 'image', src: `${base}/after.jpg`, ...fixtureInfo.after },
          ...(listSlot
            ? {
                [listSlot.key]:
                  listSlot.kind === 'visual'
                    ? await prepareScenes(parsed.data)
                    : screens.map((screen) => ({
                        kind: 'image',
                        src: `${base}/${screen.name}`,
                        width: screen.width,
                        height: screen.height,
                      })),
              }
            : {}),
          ...(await prepareClip(
            parsed.data,
            videoSlot?.range ? valueAtPath(parsed.data, videoSlot.range) : null,
          )),
          ...Object.fromEntries(
            Object.entries(extraMedia).map(([key, items]) => [
              key,
              items.map(({ name, ...item }) => ({ ...item, src: `${base}/${name}` })),
            ]),
          ),
        },
        music: null,
        images: Object.fromEntries(
          Object.entries(settingsImages).map(([key, { name, ...image }]) => [
            key,
            { ...image, src: `${base}/${name}` },
          ]),
        ),
      },
    };
    const composition = await selectComposition({
      serveUrl,
      id: template.id,
      inputProps,
      browserExecutable,
    });
    const name = `${effect ?? template.id}_${format.replace(':', 'x')}`;
    const started = performance.now();
    // Image templates: one still per slide.
    const stills =
      frames ??
      (template.output === 'stills'
        ? Array.from({ length: composition.durationInFrames }, (_, index) => index)
        : undefined);
    if (stills) {
      for (const frame of stills) {
        await renderStill({
          serveUrl,
          composition,
          inputProps,
          frame,
          ...(values.png
            ? { imageFormat: 'png' as const }
            : { imageFormat: 'jpeg' as const, jpegQuality: 85 }),
          scale,
          browserExecutable,
          output: path.join(
            values.out,
            `${name}_f${String(frame).padStart(4, '0')}.${values.png ? 'png' : 'jpg'}`,
          ),
        });
      }
      console.log(`${name}: ${stills.length} stills in ${Math.round(performance.now() - started)} ms`);
    } else {
      await renderMedia({
        serveUrl,
        composition,
        inputProps,
        codec: 'h264',
        pixelFormat: 'yuv420p',
        crf: Number(values.crf),
        ...(range ? { frameRange: range } : {}),
        browserExecutable,
        outputLocation: path.join(values.out, `${name}.mp4`),
        ...(values.concurrency ? { concurrency: Number(values.concurrency) } : {}),
      });
      const seconds = (performance.now() - started) / 1000;
      console.log(`${name}: ${composition.durationInFrames} frames in ${seconds.toFixed(1)} s`);
    }
  }
}

server.close();
