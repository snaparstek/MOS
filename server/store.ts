import { TABS, type Row, type TabName } from './schema';

/** Where rows live. The real one is Google Sheets (sheets.ts); this file holds the in-memory one for tests and local development. */
export interface Store {
  list(tab: TabName): Promise<Row[]>;
  insert(tab: TabName, row: Row): Promise<Row>;
  /** Many rows in one go. A Sheet takes them as a single request, which matters: a server call may only make so many. */
  insertMany(tab: TabName, rows: Row[]): Promise<Row[]>;
  update(tab: TabName, id: string, patch: Row): Promise<Row>;
  /** Changes to many rows of one tab, in one go. */
  updateMany(tab: TabName, patches: Array<{ id: string } & Row>): Promise<void>;
  remove(tab: TabName, id: string): Promise<void>;
  /** Reads many tabs at once. `maxAge` lets a quick look reuse what was read a moment ago. */
  preload?(tabs: TabName[], maxAge?: number): Promise<void>;
  /** Create missing tabs and headers, where the store has such a thing. */
  init?(): Promise<void>;
}

export const newId = () => {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
};

/** Names that are not on the list yet, each once, whatever their capitals. */
export function freshNames(names: string[], had: string[]) {
  const seen = new Set(had.map((n) => n.toLowerCase()));
  return names.filter((n) => { const k = n.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

/** Keep only the tab's own columns, as strings, in column order. */
export function clean(tab: TabName, row: Record<string, unknown>): Row {
  const out: Row = {};
  for (const c of TABS[tab].columns) out[c] = row[c] === undefined || row[c] === null ? '' : String(row[c]);
  return out;
}

export class MemoryStore implements Store {
  private data = new Map<TabName, Row[]>();

  private rows(tab: TabName) {
    if (!this.data.has(tab)) this.data.set(tab, []);
    return this.data.get(tab)!;
  }
  async list(tab: TabName) {
    return this.rows(tab).map((r) => ({ ...r }));
  }
  async insert(tab: TabName, row: Row) {
    const r = clean(tab, { ...row, id: row.id || newId() });
    if (this.rows(tab).some((x) => x.id === r.id)) throw new Error(`${tab}: id ${r.id} already exists`);
    this.rows(tab).push(r);
    return { ...r };
  }
  async insertMany(tab: TabName, rows: Row[]) {
    const out: Row[] = [];
    for (const row of rows) out.push(await this.insert(tab, row));
    return out;
  }
  async update(tab: TabName, id: string, patch: Row) {
    const r = this.rows(tab).find((x) => x.id === id);
    if (!r) throw new Error(`${tab}: no row ${id}`);
    Object.assign(r, clean(tab, { ...r, ...patch, id }));
    return { ...r };
  }
  async updateMany(tab: TabName, patches: Array<{ id: string } & Row>) {
    for (const p of patches) await this.update(tab, p.id, p);
  }
  async remove(tab: TabName, id: string) {
    const rows = this.rows(tab);
    const i = rows.findIndex((x) => x.id === id);
    if (i >= 0) rows.splice(i, 1);
  }
}

export async function find(store: Store, tab: TabName, id: string) {
  return (await store.list(tab)).find((r) => r.id === id);
}
