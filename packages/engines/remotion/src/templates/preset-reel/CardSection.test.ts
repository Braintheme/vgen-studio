import { describe, expect, it } from 'vitest';
import { questionFontSize, questionLines } from './CardSection.js';

describe('preset-reel CTA question lines', () => {
  it('keeps one line as typed', () => {
    expect(questionLines('WANT THIS LOOK?')).toEqual(['WANT THIS LOOK?']);
  });

  it('splits lines, collapses spaces and drops blank lines', () => {
    expect(questionLines('  WANT  THIS\n\nLOOK? \r\n')).toEqual(['WANT THIS', 'LOOK?']);
  });

  it('gives no lines for no question', () => {
    expect(questionLines(null)).toEqual([]);
    expect(questionLines(' \n ')).toEqual([]);
  });
});

describe('preset-reel CTA question size', () => {
  it('keeps the set size when the line fits', () => {
    expect(questionFontSize(['WANT THIS LOOK?'], 'montserrat', 960, 34)).toBe(34);
  });

  it('shrinks for a line too long for the frame, and the longest line decides', () => {
    const long = 'A'.repeat(60);
    const size = questionFontSize(['SHORT', long], 'montserrat', 960, 51);
    expect(size).toBeLessThan(51);
    expect(size).toBe(questionFontSize([long], 'montserrat', 960, 51));
  });
});
