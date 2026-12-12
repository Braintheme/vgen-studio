import { parseTemplateProps, pickByScope } from '@vgen/shared';
import { describe, expect, it } from 'vitest';
import { presetReelTemplate, timelineOf } from './manifest.js';

const ASSET = '00000000-0000-4000-8000-000000000001';
const media = { clip: ASSET, before: ASSET, after: ASSET };

const parse = (input: object) => parseTemplateProps(presetReelTemplate, input);

describe('preset-reel title', () => {
  it('keeps the original look, and the values older presets hold stay valid', () => {
    const { data } = parse({
      media: { ...media, settings: [ASSET] },
      params: { titleSize: 's', titleAnimation: 'none', titleAccentFont: 'courgette' },
    });
    expect(data?.params).toMatchObject({
      titleStyle: 'reel',
      titleSize: 's',
      titleScale: 1,
      titleAnimation: 'none',
      titleAccentFont: 'courgette',
      titleOwnColors: false,
    });
  });

  it('saves its settings in presets', () => {
    const settings = { params: { titleStyle: 'stack', titleOwnColors: true, titleOffsetY: 20 } };
    expect(pickByScope(presetReelTemplate.settingsSchema, settings, 'style')).toEqual(settings);
  });

  it('saves its text in presets, while the card texts stay per video', () => {
    const line = (value: string) => ({ enabled: true, value });
    const title = {
      titleLead: line('POV:'),
      titleHero: line('They asked'),
      titleTail: { enabled: false, value: 'for the *RAWs*' },
    };
    const card = { cardTitle: line('Shot on X100V'), cardLens: line('23MM'), cardExposure: line('1/250') };
    const texts = { ...title, ...card };
    expect(pickByScope(presetReelTemplate.settingsSchema, { texts }, 'style')).toEqual({ texts: title });
    expect(pickByScope(presetReelTemplate.settingsSchema, { texts }, 'content')).toEqual({ texts: card });
  });
});

describe('preset-reel instagram title', () => {
  const instagram = {
    texts: { titleText: { enabled: true, value: 'POV: they asked\nfor the RAWs' } },
    params: {
      titleStyle: 'instagram',
      titleIgFont: 'anton',
      titleIgWeight: 400,
      titleIgAlign: 'left',
      titleIgColor: '#ffffff',
      titleIgFill: { mode: 'see-through', color: '#000000' },
      titleIgOutline: { enabled: true, color: '#ff0000', width: 10 },
    },
  };

  it('is offered, while the default look stays reel', () => {
    expect(parse({ media: { ...media, settings: [ASSET] } }).data?.params.titleStyle).toBe('reel');
    const { data } = parse({ media: { ...media, settings: [ASSET] }, ...instagram });
    expect(data?.params).toMatchObject(instagram.params);
    expect(data?.texts.titleText.value).toBe('POV: they asked\nfor the RAWs');
  });

  it('saves its text and look in presets', () => {
    expect(pickByScope(presetReelTemplate.settingsSchema, instagram, 'style')).toEqual(instagram);
  });
});

describe('preset-reel settings screenshots', () => {
  it('are required while the section is on (the default)', () => {
    const result = parse({ media: { ...media, settings: [] } });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['media', 'settings']);
    expect(parse({ media: { ...media, settings: [ASSET] } }).success).toBe(true);
  });

  it('may stay empty when the section is off', () => {
    const result = parse({ media, params: { showSettings: false } });
    expect(result.success).toBe(true);
    expect(result.data?.media.settings).toEqual([]);
  });

  it('are switched off by a style setting, so a preset keeps it', () => {
    const settings = { params: { showSettings: false } };
    expect(pickByScope(presetReelTemplate.settingsSchema, settings, 'style')).toEqual(settings);
  });

  it('do not add to the length when the section is off, even if uploaded', () => {
    const props = { media: { ...media, settings: [ASSET, ASSET, ASSET] } };
    const on = parse(props).data;
    const off = parse({ ...props, params: { showSettings: false } }).data;
    if (!on || !off) throw new Error('Props must be valid');
    const full = timelineOf(on);
    const short = timelineOf(off);
    expect(short.card.from).toBe(full.clip.to);
    expect(short.totalFrames).toBe(full.totalFrames - 3 * full.screenFrames);
  });
});

describe('preset-reel finale photos', () => {
  const OTHER = '00000000-0000-4000-8000-000000000002';
  const base = { clip: ASSET, settings: [ASSET] };

  it('keeps one before/after pair by default', () => {
    const result = parse({ media: { ...base, before: ASSET, after: ASSET } });
    expect(result.success).toBe(true);
    expect(result.data?.params.photoSet).toBe('pair');
    expect(parse({ media: base }).success).toBe(false);
  });

  it('takes a list of pairs, whole pairs only', () => {
    const params = { photoSet: 'pairs' };
    expect(parse({ media: { ...base, photos: [ASSET, OTHER, ASSET, OTHER] }, params }).success).toBe(true);
    expect(parse({ media: { ...base, photos: [ASSET, OTHER, ASSET] }, params }).success).toBe(false);
    expect(parse({ media: { ...base, photos: [ASSET] }, params }).success).toBe(false);
    expect(parse({ media: base, params }).success).toBe(false);
  });

  it('takes any count of single photos, without the pair slots', () => {
    const result = parse({
      media: { ...base, photos: [ASSET, OTHER, ASSET] },
      params: { photoSet: 'photos' },
    });
    expect(result.success).toBe(true);
  });

  it('takes a single photo', () => {
    const params = { photoSet: 'photos' };
    expect(parse({ media: { ...base, photos: [ASSET] }, params }).success).toBe(true);
    expect(parse({ media: base, params }).success).toBe(false);
  });

  it('gives one card item per pair or per photo', () => {
    const photos = [ASSET, OTHER, ASSET, OTHER];
    const pairs = parse({ media: { ...base, photos }, params: { photoSet: 'pairs' } }).data;
    const single = parse({ media: { ...base, photos }, params: { photoSet: 'photos' } }).data;
    if (!pairs || !single) throw new Error('Props must be valid');
    expect(timelineOf(pairs).items).toHaveLength(2);
    expect(timelineOf(single).items).toHaveLength(4);
  });
});

describe('preset-reel CTA and title image', () => {
  it('are off by default', () => {
    const { data } = parse({ media: { ...media, settings: [ASSET] } });
    expect(data?.params.cta).toBe(false);
    expect(data?.params.titleImage).toBeNull();
    if (!data) throw new Error('Props must be valid');
    expect(presetReelTemplate.imageAssets?.(data)).toEqual({});
  });

  it('save their settings and texts in presets', () => {
    const settings = {
      texts: {
        ctaQuestion: { enabled: true, value: 'WANT THIS LOOK?' },
        ctaLead: { enabled: true, value: 'COMMENT' },
        ctaWord: { enabled: true, value: 'PRESET' },
        settingsFooter: { enabled: true, value: 'Follow for more' },
      },
      params: {
        cta: true,
        ctaTopColor: '#ffffff',
        titleImage: ASSET,
        titleImageWidth: 0.5,
        screenScale: 0.8,
        settingsPhotoBg: true,
        photoSet: 'pairs',
        cardSize: 0.8,
        cardBorder: 0,
        cardCorners: 0,
      },
    };
    expect(pickByScope(presetReelTemplate.settingsSchema, settings, 'style')).toEqual(settings);
  });

  it('asks the worker for the title image', () => {
    const { data } = parse({ media: { ...media, settings: [ASSET] }, params: { titleImage: ASSET } });
    if (!data) throw new Error('Props must be valid');
    expect(presetReelTemplate.imageAssets?.(data)).toEqual({ title: ASSET });
  });
});
