// Google Sheets as the database. Runs on Cloudflare (Web Crypto, fetch); no Google library needed.
// Only this server writes to the Sheets. It signs in as a Google service account
// that has been given Editor access to the two Sheets.

import { COMMUNITY, MAIN, OLD_TAB_NAMES, TABS, type Row, type TabName } from './schema';
import { clean, newId, type Store } from './store';
import type { Env } from './api';

const API = 'https://sheets.googleapis.com/v4/spreadsheets';

const b64url = (data: ArrayBuffer | string) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

let cachedToken: { token: string; exp: number; email: string } | null = null;

/** Exchange the service account's key for a short-lived Google access token. */
export async function accessToken(env: Env): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.email === env.GOOGLE_CLIENT_EMAIL && cachedToken.exp > now + 60) return cachedToken.token;
  const pem = env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n');
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({
    iss: env.GOOGLE_CLIENT_EMAIL, scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  }));
  const sig = b64url(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${claim}`)));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${head}.${claim}.${sig}`,
  });
  if (!res.ok) throw new Error(`Google sign-in failed: ${res.status} ${await res.text()}`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { token: json.access_token, exp: now + json.expires_in, email: env.GOOGLE_CLIENT_EMAIL };
  return json.access_token;
}

const colLetter = (n: number) => {
  let s = '';
  for (let i = n; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
};

/** How long to wait before asking again, in milliseconds. */
export const SLOW_DOWN = [800, 2000, 5000, 9000];
/** Columns that hold a date. Typed into the Sheet by hand, Google keeps one as a count of days since December 30, 1899. */
const DATES = new Set(['key_date', 'calendar', 'date', 'day', 'due_meeting', 'start', 'created', 'done_at']);
const dayOf = (n: number) => new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000).toISOString().slice(0, 10);
type Loaded = Array<{ row: Row; n: number }>;
/** What this server read a moment ago. Only quick looks use it; anything that writes reads the Sheet anew. */
const recent = new Map<string, { at: number; rows: Loaded }>();

export class SheetsStore implements Store {
  // Rows read during this request, with the Sheet row number each sits on.
  private cache = new Map<TabName, Loaded>();

  constructor(private env: Env) {}

  private sheetId(tab: TabName) {
    const id = TABS[tab].sheet === COMMUNITY ? this.env.COMMUNITY_SHEET_ID : this.env.MAIN_SHEET_ID;
    if (!id) throw new Error(`No Sheet is set for the ${TABS[tab].sheet === MAIN ? 'main' : 'community'} data.`);
    return id;
  }

  private async call(tab: TabName, path: string, init: RequestInit = {}) {
    const ask = async () => fetch(`${API}/${this.sheetId(tab)}${path}`, {
      ...init, headers: { authorization: `Bearer ${await accessToken(this.env)}`, 'content-type': 'application/json' },
    });
    let res = await ask();
    // Google only takes so many requests a minute. When a whole room answers at once, wait a moment and ask again.
    for (const wait of SLOW_DOWN) { if (res.status !== 429 && res.status !== 503) break; await new Promise((ok) => setTimeout(ok, wait + Math.random() * wait)); res = await ask(); }
    if (!res.ok) throw new Error(`Google Sheets ${res.status}: ${await res.text()}`);
    return res.json() as Promise<any>;
  }

  /** The rows of a tab as Google returns them, each with the Sheet row it sits on. */
  private parse(tab: TabName, values: unknown[][] = []) {
    const cols = TABS[tab].columns;
    const rows: Loaded = [];
    values.forEach((v, i) => {
      if (!v || v[0] === undefined || v[0] === '') return; // a blank line left by a delete
      const row: Row = {};
      cols.forEach((c, j) => (row[c] = v[j] === undefined || v[j] === null ? '' : typeof v[j] === 'number' && DATES.has(c) ? dayOf(v[j] as number) : String(v[j])));
      rows.push({ row, n: i + 2 });
    });
    return rows;
  }
  /** A write also goes into what was read a moment ago, so the next quick look has it without reading the Sheet again. */
  private touch(tab: TabName, change: (rows: Loaded) => void) {
    const kept = recent.get(this.key(tab));
    if (kept) change(kept.rows);
  }

  private range = (tab: TabName) => `${tab}!A2:${colLetter(TABS[tab].columns.length)}`;
  private key = (tab: TabName) => `${this.sheetId(tab)}/${tab}`;

  /** One request per Sheet, however many tabs. Google only allows so many reads a minute, and in a meeting every phone is looking. */
  async preload(tabs: TabName[], maxAge = 0) {
    const need = tabs.filter((t) => !this.cache.has(t)).filter((t) => {
      const kept = maxAge ? recent.get(this.key(t)) : undefined;
      if (!kept || Date.now() - kept.at > maxAge) return true;
      this.cache.set(t, kept.rows.map((x) => ({ ...x })));
      return false;
    });
    for (const sheet of [MAIN, COMMUNITY] as const) {
      const mine = need.filter((t) => TABS[t].sheet === sheet);
      if (!mine.length) continue;
      const json = await this.call(mine[0], `/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&${mine.map((t) => `ranges=${encodeURIComponent(this.range(t))}`).join('&')}`);
      mine.forEach((t, i) => {
        const rows = this.parse(t, json.valueRanges?.[i]?.values);
        this.cache.set(t, rows);
        recent.set(this.key(t), { at: Date.now(), rows: rows.map((x) => ({ ...x })) });
      });
    }
  }

  private async load(tab: TabName) {
    if (!this.cache.has(tab)) await this.preload([tab]);
    return this.cache.get(tab)!;
  }

  async list(tab: TabName) {
    return (await this.load(tab)).map((x) => ({ ...x.row }));
  }

  async insert(tab: TabName, row: Row) {
    return (await this.insertMany(tab, [row]))[0];
  }

  async insertMany(tab: TabName, rows: Row[]) {
    if (!rows.length) return [];
    const add = rows.map((row) => clean(tab, { ...row, id: row.id || newId() }));
    const cols = TABS[tab].columns;
    // The whole tab is named, so new rows go after the last one. Named by its first cell, they would go in at the first blank line and push every row under it down.
    // RAW keeps "0123" and "=text" exactly as typed; nothing is run as a formula.
    const json = await this.call(tab, `/values/${encodeURIComponent(`${tab}!A:${colLetter(cols.length)}`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: 'POST', body: JSON.stringify({ values: add.map((r) => cols.map((c) => r[c])) }),
    });
    const m = /!A(\d+)/.exec(json.updates?.updatedRange || '');
    if (this.cache.has(tab) && m) add.forEach((row, i) => this.cache.get(tab)!.push({ row, n: Number(m[1]) + i }));
    else this.cache.delete(tab);
    if (m) this.touch(tab, (kept) => add.forEach((row, i) => kept.push({ row, n: Number(m[1]) + i }))); else recent.delete(this.key(tab));
    return add.map((r) => ({ ...r }));
  }

  async update(tab: TabName, id: string, patch: Row) {
    const hit = (await this.load(tab)).find((x) => x.row.id === id);
    if (!hit) throw new Error(`${tab}: no row ${id}`);
    const r = clean(tab, { ...hit.row, ...patch, id });
    const cols = TABS[tab].columns;
    await this.call(tab, `/values/${encodeURIComponent(`${tab}!A${hit.n}:${colLetter(cols.length)}${hit.n}`)}?valueInputOption=RAW`, {
      method: 'PUT', body: JSON.stringify({ values: [cols.map((c) => r[c])] }),
    });
    hit.row = r;
    this.touch(tab, (kept) => { const k = kept.find((x) => x.row.id === id); if (k) k.row = r; });
    return { ...r };
  }

  async updateMany(tab: TabName, patches: Array<{ id: string } & Row>) {
    const rows = await this.load(tab);
    const cols = TABS[tab].columns;
    const hits = patches.flatMap((p) => { const hit = rows.find((x) => x.row.id === p.id); return hit ? [{ hit, r: clean(tab, { ...hit.row, ...p }) }] : []; });
    if (!hits.length) return;
    await this.call(tab, '/values:batchUpdate', {
      method: 'POST',
      body: JSON.stringify({ valueInputOption: 'RAW', data: hits.map(({ hit, r }) => ({ range: `${tab}!A${hit.n}:${colLetter(cols.length)}${hit.n}`, values: [cols.map((c) => r[c])] })) }),
    });
    hits.forEach(({ hit, r }) => { hit.row = r; });
    this.touch(tab, (kept) => hits.forEach(({ r }) => { const k = kept.find((x) => x.row.id === r.id); if (k) k.row = r; }));
  }

  /** Blank the row. Row numbers of other rows stay put, so two people writing at once cannot hit the wrong row. */
  async remove(tab: TabName, id: string) {
    const rows = await this.load(tab);
    const hit = rows.find((x) => x.row.id === id);
    if (!hit) return;
    const cols = TABS[tab].columns;
    await this.call(tab, `/values/${encodeURIComponent(`${tab}!A${hit.n}:${colLetter(cols.length)}${hit.n}`)}:clear`, { method: 'POST', body: '{}' });
    rows.splice(rows.indexOf(hit), 1);
    this.touch(tab, (kept) => { const i = kept.findIndex((x) => x.row.id === id); if (i >= 0) kept.splice(i, 1); });
  }

  /** Create any missing tabs, rename any that use an old name (their rows stay), and write every header row. Safe to run again. */
  async init() {
    for (const sheet of [MAIN, COMMUNITY] as const) {
      const tabs = (Object.keys(TABS) as TabName[]).filter((t) => TABS[t].sheet === sheet);
      const meta = await this.call(tabs[0], '?fields=sheets.properties(sheetId,title)');
      const have = new Set<string>((meta.sheets || []).map((s: any) => s.properties.title));
      const renames = (meta.sheets || []).flatMap((s: any) => {
        const title = OLD_TAB_NAMES[s.properties.title];
        return title && tabs.includes(title) && !have.has(title) ? [{ sheetId: s.properties.sheetId, title }] : [];
      });
      if (renames.length) {
        await this.call(tabs[0], ':batchUpdate', {
          method: 'POST',
          body: JSON.stringify({ requests: renames.map((properties: any) => ({ updateSheetProperties: { properties, fields: 'title' } })) }),
        });
        renames.forEach((r: any) => have.add(r.title));
      }
      const missing = tabs.filter((t) => !have.has(t));
      if (missing.length) {
        await this.call(tabs[0], ':batchUpdate', {
          method: 'POST',
          body: JSON.stringify({ requests: missing.map((title) => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } })) }),
        });
      }
      await this.call(tabs[0], '/values:batchUpdate', {
        method: 'POST',
        body: JSON.stringify({ valueInputOption: 'RAW', data: tabs.map((t) => ({ range: `${t}!A1`, values: [TABS[t].columns] })) }),
      });
    }
  }
}
