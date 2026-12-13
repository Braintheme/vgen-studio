// The "date taken" filter's calendar: days are `YYYY-MM-DD` keys (the local day of the shoot,
// as the API stores it), months are `YYYY-MM`. Pure; no Vue.

/** An inclusive range of days; `from` <= `to`. */
export interface DayRange {
  readonly from: string;
  readonly to: string;
}

/** One cell of a month grid. */
export interface CalendarDay {
  readonly day: string;
  /** The day number shown, `1`–`31`. */
  readonly label: string;
  /** A day of the month before or after (fills the first and last week). */
  readonly outside: boolean;
}

const toDate = (day: string): Date => {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date));
};

const DAY_KEY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Whether a string is a real `YYYY-MM-DD` day. */
export const isDayKey = (value: unknown): value is string => {
  if (typeof value !== 'string' || !DAY_KEY.test(value)) return false;
  return toDate(value).toISOString().slice(0, 10) === value;
};

const toKey = (date: Date): string => date.toISOString().slice(0, 10);

/** `2026-11-16` -> `2026-11`. */
export const monthOf = (day: string): string => day.slice(0, 7);

/** A month `count` months later (earlier when negative). */
export const addMonths = (month: string, count: number): string => {
  const date = toDate(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + count);
  return toKey(date).slice(0, 7);
};

/** The weeks of a month, Monday first, padded with the days around it. */
export const monthGrid = (month: string): CalendarDay[][] => {
  const first = toDate(`${month}-01`);
  // getUTCDay: 0 = Sunday; Monday-first offset.
  const lead = (first.getUTCDay() + 6) % 7;
  const cursor = new Date(first);
  cursor.setUTCDate(cursor.getUTCDate() - lead);
  const weeks: CalendarDay[][] = [];
  do {
    const week: CalendarDay[] = [];
    for (let index = 0; index < 7; index += 1) {
      const day = toKey(cursor);
      week.push({ day, label: String(cursor.getUTCDate()), outside: monthOf(day) !== month });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
  } while (monthOf(toKey(cursor)) === month);
  return weeks;
};

/**
 * The range after a click on `day`: the first click picks one day and waits for the other end
 * (`open`); the second click closes the range on either side of the first.
 */
export const pickDay = (
  range: DayRange | null,
  open: boolean,
  day: string,
): { readonly range: DayRange; readonly open: boolean } => {
  if (!range || !open) return { range: { from: day, to: day }, open: true };
  return {
    range: day < range.from ? { from: day, to: range.from } : { from: range.from, to: day },
    open: false,
  };
};

export const inRange = (range: DayRange | null, day: string): boolean =>
  range !== null && day >= range.from && day <= range.to;

const DAY_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const FULL_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const MONTH_FORMAT = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** `2026-11` -> `November 2026`. */
export const monthLabel = (month: string): string => MONTH_FORMAT.format(toDate(`${month}-01`));

/** `16 Nov 2026`, `16 – 20 Nov 2026`, `30 Nov – 2 Dec 2026`, `30 Dec 2025 – 2 Jan 2026`. */
export const rangeLabel = (range: DayRange): string => {
  if (range.from === range.to) return FULL_FORMAT.format(toDate(range.from));
  const from = toDate(range.from);
  const to = FULL_FORMAT.format(toDate(range.to));
  if (range.from.slice(0, 4) !== range.to.slice(0, 4)) return `${FULL_FORMAT.format(from)} – ${to}`;
  if (monthOf(range.from) !== monthOf(range.to)) return `${DAY_FORMAT.format(from)} – ${to}`;
  return `${String(from.getUTCDate())} – ${to}`;
};

/** The range from URL query values, or `null` when either end is missing or not a day. */
export const parseDayRange = (from: unknown, to: unknown): DayRange | null => {
  if (!isDayKey(from) || !isDayKey(to)) return null;
  return from <= to ? { from, to } : { from: to, to: from };
};
