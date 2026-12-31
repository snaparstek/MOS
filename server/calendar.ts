// Hebrew dates and the four quarters.
// Uses the Hebrew calendar built into the JavaScript runtime (Intl), so there is no outside calendar service.

const fmt = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export interface HebrewDate { year: number; month: string; day: number }

// Month names as the runtime spells them.
export const HEBREW_MONTHS = ['Tishri', 'Heshvan', 'Kislev', 'Tevet', 'Shevat', 'Adar', 'Adar I', 'Adar II', 'Nisan', 'Iyar', 'Sivan', 'Tamuz', 'Av', 'Elul'];

const noon = (iso: string) => new Date(iso + 'T12:00:00Z');
export const iso = (d: Date) => d.toISOString().slice(0, 10);
/** The date on the wall where the Mosed is, which in the evening is not yet the date in UTC. */
export const todayIn = (now: Date, timeZone = 'America/New_York') => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

export function toHebrew(isoDate: string): HebrewDate {
  const parts = Object.fromEntries(fmt.formatToParts(noon(isoDate)).map((p) => [p.type, p.value]));
  return { year: Number(parts.year), month: parts.month, day: Number(parts.day) };
}

/** Civil ISO date of a Hebrew date. "Adar" in a leap year means Adar II, as for Purim. */
export function fromHebrew(year: number, month: string, day: number): string {
  const first = newYear(year), length = newYear(year + 1) - first, leap = isLeap(year);
  const lengths: Array<[string, number]> = [
    ['Tishri', 30], ['Heshvan', length % 10 === 5 ? 30 : 29], ['Kislev', length % 10 === 3 ? 29 : 30], ['Tevet', 29], ['Shevat', 30],
    ...(leap ? [['Adar I', 30], ['Adar II', 29]] : [['Adar', 29]]) as Array<[string, number]>,
    ['Nisan', 30], ['Iyar', 29], ['Sivan', 30], ['Tamuz', 29], ['Av', 30], ['Elul', 29],
  ];
  const name = month === 'Adar' && leap ? 'Adar II' : month;
  let at = first;
  for (const [m, n] of lengths) {
    if (m === name) { if (day >= 1 && day <= n) return iso(new Date((at + day - 1) * 86400000)); break; }
    at += n;
  }
  throw new Error(`No such Hebrew date: ${day} ${month} ${year}`);
}

const isLeap = (year: number) => (7 * year + 1) % 19 < 7;
/** Days from the start of the count to the molad of Tishri, moved on where Rosh Hashanah may not fall. */
function elapsed(year: number) {
  const months = Math.floor((235 * year - 234) / 19), parts = 12084 + 13753 * months;
  const day = months * 29 + Math.floor(parts / 25920);
  return (3 * (day + 1)) % 7 < 3 ? day + 1 : day;
}
/** Rosh Hashanah, in days since January 1, 1970. Plain arithmetic: asking the runtime's calendar day by day is too slow for a small server. */
function newYear(year: number) {
  const before = elapsed(year - 1), now = elapsed(year), after = elapsed(year + 1);
  return now + (after - now === 356 ? 2 : now - before === 382 ? 1 : 0) - EPOCH;
}
const EPOCH = 2092590;

/** The Hebrew year a civil date falls in. */
export const hebrewYear = (isoDate: string) => toHebrew(isoDate).year;

export interface Quarter { year: number; quarter: 1 | 2 | 3 | 4; start: string; end: string }

// Default boundaries. Each quarter opens the day after a big event closes.
// Quarter 1 opens after Gimmel Tammuz, Quarter 2 after Tishrei, Quarter 3 after Yud Shevat, Quarter 4 after Pesach.
// A Mosed's "year" is numbered by the Hebrew year in which most of it falls: Quarter 1 of 5787 opens on 4 Tammuz 5786.
const DEFAULT_STARTS: Array<[1 | 2 | 3 | 4, number, string, number]> = [
  [1, -1, 'Tamuz', 4],
  [2, 0, 'Tishri', 24],
  [3, 0, 'Shevat', 11],
  [4, 0, 'Nisan', 23],
];

const addDays = (d: string, n: number) => iso(new Date(noon(d).getTime() + n * 86400000));

/** The four quarters of a Mosed year. `overrides` are dates set at the annual summit, keyed q1_start..q4_start. */
export function quartersOf(year: number, overrides: Record<string, string> = {}): Quarter[] {
  const starts = DEFAULT_STARTS.map(([q, dy, m, d]) => overrides[`q${q}_start`] || fromHebrew(year + dy, m, d));
  const nextStart = overrides.next_q1_start || fromHebrew(year, 'Tamuz', 4);
  return DEFAULT_STARTS.map(([q], i) => ({ year, quarter: q, start: starts[i], end: addDays(i < 3 ? starts[i + 1] : nextStart, -1) }));
}

/** Which quarter a civil date falls in. */
export function quarterOn(isoDate: string, overridesFor: (year: number) => Record<string, string> = () => ({})): Quarter {
  const hy = hebrewYear(isoDate);
  for (const y of [hy, hy + 1, hy - 1]) {
    const q = quartersOf(y, overridesFor(y)).find((x) => x.start <= isoDate && isoDate <= x.end);
    if (q) return q;
  }
  throw new Error(`No quarter for ${isoDate}`);
}

/** An annual item is planned in the quarter before the one it is live in. */
export const planningQuarter = (live: number) => (live === 1 ? 4 : live - 1) as 1 | 2 | 3 | 4;
