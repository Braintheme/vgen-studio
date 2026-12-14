import { parseTemplateProps, pickByScope, PRODUCT_PATH } from '@vgen/shared';
import { describe, expect, it } from 'vitest';
import { sceneLayersOf } from '../../core/scene-list/fields.js';
import { marketingSlidesTemplate } from '../marketing-slides/manifest.js';
import { marketingReelTemplate, timelineOf } from './manifest.js';

const asset = (n: number) => `00000000-0000-4000-8000-00000000000${String(n)}`;
const scenes = [asset(1), asset(2), asset(3)];

const parse = (input: object) => {
  const { data, error } = parseTemplateProps(marketingReelTemplate, input);
  if (!data) throw new Error(String(error));
  return data;
};

describe('marketing-reel', () => {
  it('lasts the scenes less a crossfade per seam', () => {
    const props = parse({
      media: { scenes },
      params: { scenes: [{ durationSec: 3.5 }, { durationSec: 2 }, { durationSec: 4 }] },
    });
    expect(marketingReelTemplate.resolveMetadata(props)).toMatchObject({
      width: 1080,
      height: 1920,
      durationInFrames: 264,
    });
    // Scenes without settings yet take the default length.
    expect(timelineOf(parse({ media: { scenes } })).totalFrames).toBe(Math.round((3 * 3.5 - 0.7) * 30));
  });

  it('previews one stand-in scene while the slot is empty', () => {
    expect(timelineOf({ fps: 30, media: {}, params: { scenes: [] } }).totalFrames).toBe(105);
  });

  it('seeks to a scene once its text is in', () => {
    const props = parse({ media: { scenes } });
    expect(marketingReelTemplate.itemFrame?.(props, 'scenes', 0)).toBe(13);
    expect(marketingReelTemplate.itemFrame?.(props, 'scenes', 2)).toBe(189 + 13);
  });

  it('shows the brand on every scene and the call to action on the last', () => {
    const props = parse({
      media: { scenes },
      texts: { brand: { enabled: true, value: '@studio' } },
      params: { scenes: [{ text: 'One' }, { text: 'Two' }, { text: 'Three' }] },
    });
    const ids = (index: number) => sceneLayersOf(props, index).map((layer) => layer.id);
    expect(ids(0)).toEqual(['brand', 'main']);
    expect(ids(2)).toEqual(['brand', 'main', 'cta']);
    expect(sceneLayersOf(props, 2).find((layer) => layer.id === 'cta')?.text).toBe('Link in bio');
  });

  it('keeps the text style and the brand in presets, the scenes and the call to action per video', () => {
    const settings = {
      texts: { brand: { enabled: true, value: '@studio' }, cta: { enabled: true, value: 'Shop now' } },
      params: { scenes: [{ text: 'Hi' }], text: { scrim: 40 }, photoPush: false },
    };
    expect(pickByScope(marketingReelTemplate.settingsSchema, settings, 'style')).toEqual({
      texts: { brand: settings.texts.brand },
      params: { text: { scrim: 40 }, photoPush: false },
    });
    expect(pickByScope(marketingReelTemplate.settingsSchema, settings, 'content')).toEqual({
      texts: { cta: settings.texts.cta },
      params: { scenes: settings.params.scenes },
    });
  });

  it('keeps its product out of presets and off the settings form', () => {
    const product = asset(9);
    for (const template of [marketingReelTemplate, marketingSlidesTemplate]) {
      expect(parseTemplateProps(template, { media: { scenes } }).data?.params.product).toBeNull();
      expect(pickByScope(template.settingsSchema, { params: { product } }, 'content')).toEqual({
        params: { product },
      });
      expect(template.ui?.hiddenFields).toContain(PRODUCT_PATH);
    }
  });

  it('declares item settings for its scenes', () => {
    expect(marketingReelTemplate.mediaSlots[0]).toMatchObject({
      key: 'scenes',
      kind: 'visual',
      items: { field: 'params.scenes', range: 'clip', length: 'durationSec' },
    });
    expect(marketingSlidesTemplate.mediaSlots[0]?.items).toEqual({ field: 'params.scenes', range: 'clip' });
  });

  it('rejects a scene text past the limit', () => {
    const { error } = parseTemplateProps(marketingReelTemplate, {
      media: { scenes },
      params: { scenes: [{ text: 'x'.repeat(401) }] },
    });
    expect(error).toBeDefined();
  });
});

describe('marketing-slides', () => {
  it('renders one image per file', () => {
    const { data } = parseTemplateProps(marketingSlidesTemplate, { media: { scenes } });
    if (!data) throw new Error('invalid');
    expect(marketingSlidesTemplate.output).toBe('stills');
    expect(marketingSlidesTemplate.resolveMetadata(data)).toMatchObject({ durationInFrames: 3 });
    expect(marketingSlidesTemplate.itemFrame?.(data, 'scenes', 2)).toBe(2);
    expect(marketingSlidesTemplate.itemFrame?.(data, 'scenes', 7)).toBe(2);
  });
});
