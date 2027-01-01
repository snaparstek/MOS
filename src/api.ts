export type Row = Record<string, string>;

export interface Quarter { year: number; quarter: number; start: string; end: string }
export interface WorkshopStep { id: string; kind: string; phase: 1 | 2; title: string; text: string; minutes: number; prompts: string; examples: string; checks: string; notes: string; order: number; on: boolean; own: boolean; changed: boolean }

export interface Snapshot {
  me: Row; director: boolean; super_director: boolean; mosed: Record<string, string>; today: string; now: number;
  calendar: { year: number; quarter: number; quarters: Quarter[]; next: Quarter[]; dates: Record<string, string>; next_dates: Record<string, string> };
  values: Row[]; plans: Row[]; departments: Row[]; people: Row[]; roles: Row[]; positions: Row[]; items: Row[]; goals: Row[];
  next_items: Row[];
  definitions: Record<string, string>; // only the terms this Mosed has reworded
  tasks: Row[]; subtasks: Row[]; templates: Row[]; recurrences: Row[]; meetings: Row[]; checkins: Row[]; meeting_ratings: Row[];
  issues: Row[]; debriefs: Row[]; dreams: Row[]; systems: Row[]; ratings: Row[]; candidates: Row[]; candidate_ratings: Row[];
  workshop: { steps: WorkshopStep[]; state: Record<string, string>; cards: Row[]; answers: Row[]; points: Array<{ person_id: string; points: number }> };
}
export interface Status { needsSetup: boolean; signedIn: boolean; rememberedName: string | null; mosed: { name: string; logo: string; color: string } }

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method, credentials: 'same-origin',
    headers: method === 'GET' ? {} : { 'content-type': 'application/json', 'x-mos': '1' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: res.status });
  return data as T;
}

// Hebrew months as the server names them, with the spelling people here use.
export const HEBREW_MONTHS: Array<[string, string]> = [
  ['Tishri', 'Tishrei'], ['Heshvan', 'Cheshvan'], ['Kislev', 'Kislev'], ['Tevet', 'Teves'], ['Shevat', 'Shevat'], ['Adar', 'Adar'],
  ['Nisan', 'Nisan'], ['Iyar', 'Iyar'], ['Sivan', 'Sivan'], ['Tamuz', 'Tammuz'], ['Av', 'Av'], ['Elul', 'Elul'],
];
const monthLabel = (m: string) => HEBREW_MONTHS.find((x) => x[0] === m)?.[1] || m.replace('Tamuz', 'Tammuz').replace('Tishri', 'Tishrei');

const civilFmt = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const hebFmt = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', timeZone: 'UTC' });
export const civil = (iso: string) => (iso ? civilFmt.format(new Date(iso + 'T12:00:00Z')) : '');
export function hebrew(iso: string) {
  if (!iso) return '';
  const p = Object.fromEntries(hebFmt.formatToParts(new Date(iso + 'T12:00:00Z')).map((x) => [x.type, x.value]));
  return `${p.day} ${monthLabel(p.month)}`;
}
/** "14 Adar · March 23, 2027" for a key date, given the civil date the server worked out. */
export function keyDateText(item: Row) {
  if (!item.key_date) return '';
  const m = /^H:(\d+) (.+)$/.exec(item.key_date);
  return m ? `${m[1]} ${monthLabel(m[2])} · ${civil(item.key_date_civil)}` : `${civil(item.key_date)} · ${hebrew(item.key_date)}`;
}

const shortFmt = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayFmt = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' });
export const short = (iso: string) => (iso ? shortFmt.format(new Date(iso + 'T12:00:00Z')) : '');
export const weekdayName = (iso: string) => dayFmt.format(new Date(iso + 'T12:00:00Z'));
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
/** A key date the way people say it: "14 Adar" or "May 31". */
export function dateName(key: string) {
  const m = /^H:(\d+) (.+)$/.exec(key);
  return m ? `${m[1]} ${monthLabel(m[2])}` : key ? short(key) : '';
}
