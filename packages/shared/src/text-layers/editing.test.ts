import { describe, expect, it } from 'vitest';
import {
  addTextBlock,
  applyLookPreset,
  layerStyleOf,
  layerTextOf,
  lookPresetOf,
  newTextBlockId,
  patchLayerLook,
  patchLayerPosition,
  removeTextBlock,
  replaceAccentColor,
  samePositionEverywhere,
  setLayerText,
  setSceneScrim,
  type TextLayersDocument,
} from './editing.js';
import { EMPTY_SCENE_OVERLAY } from './layers.js';
import { defaultTextStyle, LOOK_PRESET_IDS } from './looks.js';
import { isTextBlockId } from './schema.js';

const scene = (text: string) => ({ text, overlay: EMPTY_SCENE_OVERLAY, durationSec: 3 });
const DOC: TextLayersDocument<ReturnType<typeof scene>> = {
  style: defaultTextStyle(),
  scenes: [scene('One'), scene('Two')],
  cta: 'Link in bio',
  brand: '@me',
};
const BLOCK = { id: 'bnew1', text: 'Extra', position: { x: 10, y: 40, w: 60, anchor: 'top' as const } };

describe('text layer edits', () => {
  it('sets texts where they belong', () => {
    let doc = setLayerText(DOC, 1, 'main', 'Second');
    doc = setLayerText(doc, 0, 'cta', 'Buy');
    expect(doc.scenes.map((entry) => entry.text)).toEqual(['One', 'Second']);
    expect(layerTextOf(doc, 1, 'cta')).toBe('Buy');
    // The rest of a scene's entry stays.
    expect(doc.scenes[1]?.durationSec).toBe(3);
  });

  it('changes the main look everywhere, dropping scenes’ own values', () => {
    const own = patchLayerLook(DOC, 1, 'main', { color: '#ff0000', size: 90 }, false);
    expect(own.scenes[1]?.overlay.look).toEqual({ color: '#ff0000', size: 90 });
    expect(layerStyleOf(own, 0, 'main')?.look.color).toBe('#17120f');
    const all = patchLayerLook(own, 0, 'main', { color: '#00ff00' }, true);
    expect(all.style.main.look.color).toBe('#00ff00');
    expect(all.scenes[1]?.overlay.look).toEqual({ size: 90 });
    expect(layerStyleOf(all, 1, 'main')?.look.color).toBe('#00ff00');
  });

  it('keeps a scene override minimal', () => {
    const changed = patchLayerLook(DOC, 0, 'main', { size: 90 }, false);
    const back = patchLayerLook(changed, 0, 'main', { size: DOC.style.main.look.size }, false);
    expect(back.scenes[0]?.overlay.look).toEqual({});
  });

  it('snaps the weight to the new font', () => {
    const doc = patchLayerLook(DOC, 0, 'main', { font: 'anton' }, true);
    expect(doc.style.main.look).toMatchObject({ font: 'anton', weight: 400 });
  });

  it('moves the main text per scene and the call to action everywhere', () => {
    let doc = patchLayerPosition(DOC, 1, 'main', { y: 50 });
    doc = patchLayerPosition(doc, 1, 'cta', { x: 20 });
    expect(layerStyleOf(doc, 1, 'main')?.position.y).toBe(50);
    expect(layerStyleOf(doc, 0, 'main')?.position.y).toBe(70);
    expect(layerStyleOf(doc, 0, 'cta')?.position.x).toBe(20);
    const same = samePositionEverywhere(doc, 1);
    expect(same.style.main.position.y).toBe(50);
    expect(same.scenes.every((entry) => entry.overlay.position === null)).toBe(true);
  });

  it('adds, styles and removes blocks', () => {
    const big = patchLayerLook(DOC, 0, 'main', { size: 100 }, false);
    const added = addTextBlock(big, 0, { ...BLOCK, like: 'main' });
    if (!added) throw new Error('not added');
    // Like the main text: no own look.
    expect(added.scenes[0]?.overlay.blocks[0]?.look).toEqual({});
    const styled = patchLayerLook(added, 0, 'bnew1', { color: '#ffffff' }, true);
    expect(styled.scenes[0]?.overlay.blocks[0]?.look).toEqual({ color: '#ffffff' });
    expect(layerStyleOf(styled, 0, 'bnew1')?.look.size).toBe(100);
    const moved = patchLayerPosition(styled, 0, 'bnew1', { y: 20 });
    expect(layerStyleOf(moved, 0, 'bnew1')?.position.y).toBe(20);
    expect(removeTextBlock(moved, 0, 'bnew1').scenes[0]?.overlay.blocks).toEqual([]);
    expect(addTextBlock(DOC, 0, { ...BLOCK, id: 'main', like: 'main' })).toBeNull();
  });

  it('sets the darkening per scene or everywhere', () => {
    const own = setSceneScrim(DOC, 0, 60, false);
    expect(own.scenes[0]?.overlay.scrim).toBe(60);
    const all = setSceneScrim(own, 1, 10, true);
    expect(all.style.scrim).toBe(10);
    expect(all.scenes[0]?.overlay.scrim).toBeNull();
  });

  it('applies a ready-made look and recognises it', () => {
    const custom = patchLayerLook(DOC, 0, 'main', { size: 99 }, false);
    expect(lookPresetOf(custom, LOOK_PRESET_IDS)).toBeNull();
    const tiktok = applyLookPreset(custom, 'tiktok');
    expect(tiktok.style.main.look).toMatchObject({ font: 'anton', uppercase: true, strokeWidth: 10 });
    expect(tiktok.style.scrim).toBe(12);
    expect(tiktok.scenes[0]?.overlay.look).toEqual({});
    expect(lookPresetOf(tiktok, LOOK_PRESET_IDS)).toBe('tiktok');
    expect(lookPresetOf(DOC, LOOK_PRESET_IDS)).toBe('bold');
  });

  it('replaces the accent colour everywhere, with readable ink on plates', () => {
    const doc = replaceAccentColor(DOC, '#ff7a45', '#ffd43b');
    expect(doc.style.main.look.accentColor).toBe('#ffd43b');
    expect(doc.style.cta.look).toMatchObject({ plateColor: '#ffd43b', color: '#17120f' });
  });

  it('makes valid block ids', () => {
    expect(isTextBlockId(newTextBlockId(1_700_000_000_000, 0.5))).toBe(true);
    expect(isTextBlockId(newTextBlockId())).toBe(true);
  });
});
