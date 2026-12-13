import { describe, expect, it } from 'vitest';
import { exifCaptureTime, videoCaptureTime } from './capture.js';

/** A minimal EXIF block: IFD0 pointing at an Exif IFD with the given ASCII tags. */
const exifBlock = (tags: Readonly<Record<number, string>>, little = true): Buffer => {
  const u16 = (value: number): Buffer => {
    const buffer = Buffer.alloc(2);
    if (little) buffer.writeUInt16LE(value);
    else buffer.writeUInt16BE(value);
    return buffer;
  };
  const u32 = (value: number): Buffer => {
    const buffer = Buffer.alloc(4);
    if (little) buffer.writeUInt32LE(value);
    else buffer.writeUInt32BE(value);
    return buffer;
  };
  const entries = Object.entries(tags);
  // Header 8 + IFD0 (2 + 12 + 4) = 26: the Exif IFD starts there; its values after it.
  const exifIfd = 26;
  let values = exifIfd + 2 + entries.length * 12 + 4;
  const ifdParts: Buffer[] = [u16(entries.length)];
  const valueParts: Buffer[] = [];
  for (const [tag, text] of entries) {
    const bytes = Buffer.from(`${text}\0`, 'latin1');
    ifdParts.push(u16(Number(tag)), u16(2), u32(bytes.length), u32(values));
    valueParts.push(bytes);
    values += bytes.length;
  }
  ifdParts.push(u32(0));
  return Buffer.concat([
    Buffer.from('Exif\0\0', 'latin1'),
    Buffer.from(little ? 'II' : 'MM', 'latin1'),
    u16(42),
    u32(8),
    u16(1),
    u16(0x8769),
    u16(4),
    u32(1),
    u32(exifIfd),
    u32(0),
    ...ifdParts,
    ...valueParts,
  ]);
};

describe('exifCaptureTime', () => {
  it('reads DateTimeOriginal with its zone', () => {
    const capture = exifCaptureTime(exifBlock({ 0x9003: '2026:11:16 16:42:57', 0x9011: '+02:00' }));
    expect(capture?.day).toBe('2026-11-16');
    expect(capture?.at.toISOString()).toBe('2026-11-16T14:42:57.000Z');
  });

  it('keeps the local day when the zone moves the moment into another day', () => {
    const capture = exifCaptureTime(exifBlock({ 0x9003: '2026:11:17 00:30:00', 0x9011: '+02:00' }, false));
    expect(capture?.day).toBe('2026-11-17');
    expect(capture?.at.toISOString()).toBe('2026-11-16T22:30:00.000Z');
  });

  it('falls back to DateTimeDigitized, and to UTC without a zone', () => {
    const capture = exifCaptureTime(exifBlock({ 0x9004: '2025:06:01 10:00:00' }));
    expect(capture?.day).toBe('2025-06-01');
    expect(capture?.at.toISOString()).toBe('2025-06-01T10:00:00.000Z');
  });

  it('gives null without a date, for a zero date and for broken data', () => {
    expect(exifCaptureTime(undefined)).toBeNull();
    expect(exifCaptureTime(exifBlock({ 0x9010: '+02:00' }))).toBeNull();
    expect(exifCaptureTime(exifBlock({ 0x9003: '0000:00:00 00:00:00' }))).toBeNull();
    expect(exifCaptureTime(exifBlock({ 0x9003: '2026:13:40 10:00:00' }))).toBeNull();
    expect(exifCaptureTime(Buffer.from('not exif at all'))).toBeNull();
    expect(exifCaptureTime(exifBlock({ 0x9003: '2026:11:16 16:42:57' }).subarray(0, 30))).toBeNull();
  });
});

describe('videoCaptureTime', () => {
  it('prefers the QuickTime creation date (local time with its zone)', () => {
    const capture = videoCaptureTime({
      'com.apple.quicktime.creationdate': '2026-11-16T15:21:40+0200',
      creation_time: '2026-11-16T13:21:41.000000Z',
    });
    expect(capture?.day).toBe('2026-11-16');
    expect(capture?.at.toISOString()).toBe('2026-11-16T13:21:40.000Z');
  });

  it('falls back to creation_time (UTC)', () => {
    const capture = videoCaptureTime({ creation_time: '2026-12-08T09:15:00.000000Z' });
    expect(capture?.day).toBe('2026-12-08');
  });

  it('gives null without tags or with a zero date', () => {
    expect(videoCaptureTime(undefined)).toBeNull();
    expect(videoCaptureTime({ encoder: 'Lavf' })).toBeNull();
    expect(videoCaptureTime({ creation_time: '1970-01-01T00:00:00.000000Z' })).toBeNull();
  });
});
