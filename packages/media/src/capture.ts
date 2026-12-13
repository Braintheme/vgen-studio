// When a photo or video was taken, from the file's own metadata (not the upload time).

/** The moment a file was taken and its calendar day where it was taken. */
export interface CaptureTime {
  readonly at: Date;
  /** `2026-11-16`: the local day of the shoot (photos and videos taken "on one day"). */
  readonly day: string;
}

/** Dates before this are a camera with an unset clock (or a QuickTime zero date), not a shoot. */
const EARLIEST_YEAR = 1990;

const TAG_EXIF_IFD = 0x8769;
const TAG_DATE_TIME_ORIGINAL = 0x9003;
const TAG_DATE_TIME_DIGITIZED = 0x9004;
const TAG_OFFSET_TIME_ORIGINAL = 0x9011;
const TYPE_ASCII = 2;
const TYPE_LONG = 4;
/** Some writers type the Exif IFD pointer as IFD, not LONG: the same 4 bytes. */
const TYPE_IFD = 13;

/**
 * Local date and time `YYYY-MM-DD HH:MM:SS` plus an optional zone (`+02:00`, `+0200`, `Z`):
 * the time where the file was taken; without a zone the moment is taken as UTC (its day is
 * still the local one).
 */
const captureOf = (local: string, zone: string | undefined): CaptureTime | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(local);
  if (!match) return null;
  const [, year = '', month = '', day = '', hour = '', minute = '', second = ''] = match;
  if (Number(year) < EARLIEST_YEAR) return null;
  const offset = /^([+-])(\d{2}):?(\d{2})$/.exec(zone ?? '');
  const offsetMinutes = offset
    ? (offset[1] === '-' ? -1 : 1) * (Number(offset[2]) * 60 + Number(offset[3]))
    : 0;
  const utc = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  );
  const at = new Date(utc - offsetMinutes * 60_000);
  if (Number.isNaN(at.getTime())) return null;
  // A date that does not exist (month 13, 31 November) rolls over: refuse it.
  const check = new Date(utc);
  if (check.getUTCMonth() !== Number(month) - 1 || check.getUTCDate() !== Number(day)) return null;
  return { at, day: `${year}-${month}-${day}` };
};

/** Reads the TIFF structure of an EXIF block (as sharp's `metadata().exif` returns it). */
class TiffReader {
  private readonly little: boolean;
  private readonly start: number;

  constructor(private readonly data: Buffer) {
    // sharp gives the APP1 payload: `Exif\0\0` before the TIFF header.
    this.start = data.subarray(0, 6).toString('latin1') === 'Exif\0\0' ? 6 : 0;
    const order = data.subarray(this.start, this.start + 2).toString('latin1');
    if (order !== 'II' && order !== 'MM') throw new Error('not a TIFF header');
    this.little = order === 'II';
  }

  private u16(offset: number): number {
    return this.little ? this.data.readUInt16LE(offset) : this.data.readUInt16BE(offset);
  }

  private u32(offset: number): number {
    return this.little ? this.data.readUInt32LE(offset) : this.data.readUInt32BE(offset);
  }

  /** The first IFD (IFD0). */
  firstIfd(): number {
    return this.u32(this.start + 4);
  }

  /** Tag -> entry offset of one IFD (offsets relative to the TIFF header). */
  entries(ifd: number): Map<number, number> {
    const result = new Map<number, number>();
    const at = this.start + ifd;
    if (at + 2 > this.data.length) return result;
    const count = this.u16(at);
    for (let index = 0; index < count; index += 1) {
      const entry = at + 2 + index * 12;
      if (entry + 12 > this.data.length) break;
      result.set(this.u16(entry), entry);
    }
    return result;
  }

  long(entry: number | undefined): number | null {
    const type = entry === undefined ? 0 : this.u16(entry + 2);
    if (entry === undefined || (type !== TYPE_LONG && type !== TYPE_IFD)) return null;
    return this.u32(entry + 8);
  }

  ascii(entry: number | undefined): string | null {
    if (entry === undefined || this.u16(entry + 2) !== TYPE_ASCII) return null;
    const length = this.u32(entry + 4);
    // Up to 4 bytes sit in the entry itself; longer values elsewhere.
    const at = length <= 4 ? entry + 8 : this.start + this.u32(entry + 8);
    if (at + length > this.data.length) return null;
    return this.data
      .subarray(at, at + length)
      .toString('latin1')
      .replace(/\0.*$/s, '')
      .trim();
  }
}

/**
 * The capture time of a photo from its EXIF block: `DateTimeOriginal` (or `DateTimeDigitized`)
 * with `OffsetTimeOriginal` when the camera wrote it. Not `DateTime`: that is the time of the
 * last edit or export. `null` without a usable date (screenshots, most exports, broken EXIF).
 */
export const exifCaptureTime = (exif: Buffer | undefined): CaptureTime | null => {
  if (!exif) return null;
  try {
    const tiff = new TiffReader(exif);
    const exifIfd = tiff.long(tiff.entries(tiff.firstIfd()).get(TAG_EXIF_IFD));
    if (exifIfd === null) return null;
    const tags = tiff.entries(exifIfd);
    const local =
      tiff.ascii(tags.get(TAG_DATE_TIME_ORIGINAL)) ?? tiff.ascii(tags.get(TAG_DATE_TIME_DIGITIZED));
    // EXIF writes the date with colons: `2026:11:16 16:42:57`.
    const iso = local?.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3');
    return iso ? captureOf(iso, tiff.ascii(tags.get(TAG_OFFSET_TIME_ORIGINAL)) ?? undefined) : null;
  } catch {
    return null;
  }
};

/**
 * The capture time of a video from its container tags (ffprobe `format.tags`):
 * `com.apple.quicktime.creationdate` (iPhones and cameras: local time with its zone), else
 * `creation_time` (UTC; for an exported clip this is the export time). Without a zone the day
 * is the UTC day: a clip shot after midnight east of UTC (or late evening west of it) lands on
 * the next (previous) day.
 */
export const videoCaptureTime = (tags: Readonly<Record<string, string>> | undefined): CaptureTime | null => {
  if (!tags) return null;
  const apple = tags['com.apple.quicktime.creationdate'];
  const appleZone = apple ? /([+-]\d{2}:?\d{2}|Z)$/.exec(apple)?.[1] : undefined;
  const fromApple = apple ? captureOf(apple, appleZone) : null;
  if (fromApple) return fromApple;
  const utc = tags['creation_time'];
  if (!utc) return null;
  const at = new Date(utc);
  return Number.isNaN(at.getTime()) || at.getUTCFullYear() < EARLIEST_YEAR
    ? null
    : { at, day: at.toISOString().slice(0, 10) };
};
