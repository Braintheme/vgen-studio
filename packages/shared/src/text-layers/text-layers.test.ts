import { describe, expect, it } from 'vitest';
import { inkOn } from './color.js';
import {
  EMPTY_SCENE_OVERLAY,
  applyLookOverride,
  sceneScrim,
  sceneTextLayers,
  type TextStyleSettings,
} from './layers.js';
import {
  TEXT_LOOK_KEYS,
  textBlockSchema,
  textLayerSchema,
  textLookOverrideSchema,
  type TextLook,
  type TextPosition,
} from './schema.js';

const LOOK: TextLook = {
  font: 'montserrat',
  weight: 800,
  size: 72,
  color: '#ffffff',
  align: 'center',
  italic: false,
  uppercase: false,
  lineHeight: 1.1,
  letterSpacing: 0,
  plate: 'none',
  plateColor: '#000000',
  plateOpacity: 80,
  radius: 16,
  padding: 20,
  strokeWidth: 0,
  strokeColor: '#000000',
  shadow: 30,
  accentColor: '#ffd23f',
  accentMode: 'color',
};
const PLACE: TextPosition = { x: 10, y: 60, w: 80, anchor: 'top' };

const STYLE: TextStyleSettings = {
  main: { look: LOOK, position: PLACE },
  cta: { look: { ...LOOK, plate: 'pill', size: 44 }, position: { x: 20, y: 90, w: 60, anchor: 'bottom' } },
  brand: { look: { ...LOOK, size: 32 }, position: { x: 6, y: 6, w: 50, anchor: 'top' } },
  scrim: 40,
};

describe('text layer schema', () => {
  it('fills a layer from its defaults', () => {
    const layer = textLayerSchema(LOOK, PLACE).parse(undefined);
    expect(layer.look).toEqual(LOOK);
    expect(layer.position).toEqual(PLACE);
  });

  it('keeps only the given override keys and checks their bounds', () => {
    expect(textLookOverrideSchema.parse({ size: 90 })).toEqual({ size: 90 });
    expect(textLookOverrideSchema.parse(undefined)).toEqual({});
    expect(() => textLookOverrideSchema.parse({ size: 9999 })).toThrow();
    expect(TEXT_LOOK_KEYS).toContain('accentMode');
  });

  it('accepts block ids made by the editor only', () => {
    const block = { id: 'bx81k', text: 'Hi', position: { x: 0, y: 0, w: 50, anchor: 'top' } };
    expect(textBlockSchema.parse(block).look).toEqual({});
    expect(() => textBlockSchema.parse({ ...block, id: 'main' })).toThrow();
  });
});

describe('inkOn', () => {
  it('picks dark ink on light plates and white on dark ones', () => {
    expect(inkOn('#ffd23f')).toBe('#17120f');
    expect(inkOn('#1a1a1a')).toBe('#ffffff');
  });
});

describe('scene text layers', () => {
  it('orders brand, main, blocks, call to action', () => {
    const layers = sceneTextLayers({
      style: STYLE,
      overlay: {
        ...EMPTY_SCENE_OVERLAY,
        blocks: [{ id: 'b01', text: 'extra', look: { size: 40 }, position: PLACE }],
      },
      text: 'Main',
      cta: 'Link in bio',
      brand: '@brand',
    });
    expect(layers.map((layer) => layer.id)).toEqual(['brand', 'main', 'b01', 'cta']);
    expect(layers[2]?.look.size).toBe(40);
    expect(layers[2]?.look.font).toBe('montserrat');
  });

  it('lays scene overrides over the shared look and place', () => {
    const position = { x: 0, y: 10, w: 100, anchor: 'top' } as const;
    const [main] = sceneTextLayers({
      style: STYLE,
      overlay: { ...EMPTY_SCENE_OVERLAY, position, look: { color: '#ff0000' } },
      text: 'Main',
      cta: null,
      brand: null,
    });
    expect(main?.look.color).toBe('#ff0000');
    expect(main?.position).toEqual(position);
  });

  it('snaps weights to ones the font has', () => {
    expect(applyLookOverride(LOOK, { font: 'pacifico' }).weight).toBe(400);
    expect(applyLookOverride(LOOK, { font: 'oswald', weight: 900 }).weight).toBe(700);
  });

  it('takes the scene scrim when set', () => {
    expect(sceneScrim(STYLE, EMPTY_SCENE_OVERLAY)).toBe(40);
    expect(sceneScrim(STYLE, { ...EMPTY_SCENE_OVERLAY, scrim: 0 })).toBe(0);
  });
});
