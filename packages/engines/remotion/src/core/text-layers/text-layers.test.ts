import { describe, expect, it } from 'vitest';
import type { TextLook, TextPosition } from '@vgen/shared';
import { scrimBackground, textBoxPlacement, textLayerStyles } from './markup.js';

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

describe('text layer markup', () => {
  it('scales sizes with the frame', () => {
    const styles = textLayerStyles(LOOK, 2, 'Montserrat');
    expect(styles.text.fontSize).toBe(144);
    expect(styles.text.fontFamily).toBe('Montserrat');
    expect(styles.text.textShadow).toMatch(/rgba\(0,0,0,0\.40\)$/);
    expect(styles.box.background).toBeUndefined();
  });

  it('draws plates per mode', () => {
    expect(textLayerStyles({ ...LOOK, plate: 'box' }, 1, 'x').box.borderRadius).toBe(16);
    expect(textLayerStyles({ ...LOOK, plate: 'pill' }, 1, 'x').box.borderRadius).toBe(9999);
    const lines = textLayerStyles({ ...LOOK, plate: 'lines' }, 1, 'x');
    expect(lines.text.boxDecorationBreak).toBe('clone');
    expect(lines.box.background).toBeUndefined();
  });

  it('styles accents by mode', () => {
    expect(textLayerStyles(LOOK, 1, 'x').accent.color).toBe('#ffd23f');
    expect(textLayerStyles({ ...LOOK, accentMode: 'marker' }, 1, 'x').accent.background).toBe('#ffd23f');
    expect(textLayerStyles({ ...LOOK, accentMode: 'underline' }, 1, 'x').accent.textDecorationColor).toBe(
      '#ffd23f',
    );
  });

  it('places boxes in frame pixels', () => {
    expect(textBoxPlacement(PLACE, 1080, 1920)).toEqual({ x: 108, y: 1152, width: 864, hangsAbove: false });
    expect(textBoxPlacement({ ...PLACE, anchor: 'bottom' }, 1080, 1920).hangsAbove).toBe(true);
  });

  it('draws no scrim at zero', () => {
    expect(scrimBackground(0)).toBeNull();
    expect(scrimBackground(50)).toContain('rgba(0,0,0,0.500) 100%');
  });
});
