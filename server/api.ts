// The whole server API, free of any hosting framework: handle(request, env, store) -> Response.
// Cloudflare calls it from functions/api/[[path]].ts; tests and local development call it directly.

import { RHYTHMS, ITEM_TYPES, PERSON_KINDS, SECRET_COLUMNS, TABS, yes, yn, type Row, type TabName } from './schema';
import { find, newId, type Store } from './store';
import * as auth from './auth';
import { fromHebrew, hebrewYear, quarterOn, quartersOf, todayIn } from './calendar';
import { seedStarterSet } from './seed';
import { wording } from './terms';
import { bad, HttpError } from './http';
import { goalEligible } from './rules';
import { liveItems, work, workSnapshot, type Ctx } from './work';
import { community } from './community';
import { workshop, workshopSnapshot } from './workshop';
import { MOST_VALUES } from './values-list';

export interface Env {
  MAIN_SHEET_ID: string;
  COMMUNITY_SHEET_ID: string;
  GOOGLE_CLIENT_EMAIL: string;
  GOOGLE_PRIVATE_KEY: string;
  SESSION_SECRET: string; // signs the sign-in cookies
  SETUP_TOKEN?: string; // optional: a setup code of your own. Without it the app makes one and leaves it in the Sheet
  TIME_ZONE?: string; // where the Mosed is; New York time if left out
}

const json = (body: unknown, status = 200, cookies: string[] = []) => {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const c of cookies) headers.append('set-cookie', c);
  return new Response(JSON.stringify(body), { status, headers });
};

const publicRow = (tab: TabName, row: Row) => {
  const out = { ...row };
  for (const c of SECRET_COLUMNS[tab] || []) delete out[c];
  return out;
};

/** Tabs the directors edit through the generic row routes, and the columns they may set. */
const DIRECTOR_TABS: Partial<Record<TabName, string[]>> = {
  Departments: ['name', 'owner_id', 'color'],
  Positions: ['name', 'holder_id'],
  Roles: ['name', 'department_id', 'reports_to', 'holder_id', 'temporary', 'position_id'],
  Items: ['name', 'type', 'rhythm', 'department_id', 'role_id', 'active', 'live_quarter', 'key_date', 'mission_doc'],
  Goals: ['item_id', 'year', 'quarter', 'target', 'counts', 'kind', 'priority', 'result'],
  Values: ['text', 'order', 'meaning'],
  Plans: ['horizon', 'text', 'year_added'],
  Systems: ['title', 'steps', 'attached_kind', 'attached_id'],
};
const MOSED_KEYS = ['name', 'logo', 'color', 'vision', 'mission', 'slogan', 'pitch', 'meeting_day', 'mission_builder'];

/** A key date is a civil date (2027-03-23) or a Hebrew date that returns every year ("H:14 Adar"). */
export function keyDateIn(year: number, keyDate: string): string | null {
  if (!keyDate) return null;
  const m = /^H:(\d{1,2}) (.+)$/.exec(keyDate);
  if (!m) return /^\d{4}-\d{2}-\d{2}$/.test(keyDate) ? keyDate : null;
  try {
    // Tammuz, Av and Elul after 3 Tammuz fall in the first quarter of the next Mosed year.
    const late = ['Av', 'Elul'].includes(m[2]) || (m[2] === 'Tamuz' && Number(m[1]) >= 4);
    return fromHebrew(late ? year - 1 : year, m[2], Number(m[1]));
  } catch {
    return null;
  }
}

async function calendarFor(store: Store, year: number) {
  const out: Record<string, string> = {};
  for (const r of await store.list('Calendar')) if (r.year === String(year)) out[r.key] = r.date;
  return out;
}

export async function handle(req: Request, env: Env, store: Store, now = new Date()): Promise<Response> {
  try {
    return await route(req, env, store, now);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    if (e instanceof Error && e.message.startsWith('Google')) {
      // Details go to the server log only; the page gets a hint that is safe to show anyone.
      return json({ error: 'The app could not open its Google Sheets. Check the two Sheet IDs, the service account settings, and that both Sheets are shared with the service account as Editor.' }, 500);
    }
    return json({ error: 'Something went wrong on the server.' }, 500);
  }
}

/** The row on the Mosed tab that holds the one-time setup link until the first director has used it. */
const SETUP_ROW = 'setup_link';
/** The code inside a setup link. A bare code comes back as it is. */
const afterSetup = (link: string) => link.trim().replace(/^.*#\/setup\//, '');
/** The site's own address, also when it was opened through one of Cloudflare's preview addresses. */
const siteOf = (url: URL) => url.origin.replace(/^(https:\/\/)[^./]+\.([^./]+\.pages\.dev)$/, '$1$2');

async function route(req: Request, env: Env, store: Store, now: Date): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api/, '').replace(/\/+$/, '') || '/';
  const seg = path.split('/').filter(Boolean);
  const method = req.method;
  const secure = url.protocol === 'https:';
  if (!env.SESSION_SECRET) throw bad('The server is missing its SESSION_SECRET setting.', 500);

  const today = todayIn(now, env.TIME_ZONE || undefined);
  // Every change must come from our own page: browsers will not add this header to a cross-site form.
  if (method !== 'GET' && req.headers.get('x-mos') !== '1') throw bad('Bad request.', 403);
  const body: Record<string, any> = method === 'GET' ? {} : await req.json().catch(() => ({}));

  const cookies = auth.readCookies(req);
  /** A brand-new Sheet has no tabs yet, and an older one may lack a new tab or use an old name: put that right, then carry on. */
  // A quick look, and an answer in the workshop, can go by what was read a moment ago. Everything else reads the Sheet anew.
  const maxAge = (method === 'GET' && !url.searchParams.has('fresh')) || path === '/workshop/answers' ? 4000 : 0;
  const readTabs = async (...tabs: TabName[]) => {
    const read = async () => { await store.preload?.(tabs, maxAge); const out: Row[][] = []; for (const t of tabs) out.push(await store.list(t)); return out; };
    try { return await read(); } catch (e) {
      if (!store.init || /^Error: Google Sheets (429|5\d\d)/.test(String(e))) throw e; // busy, not missing
      await store.init();
      return read();
    }
  };
  // A person who is signed in needs nearly everything, so it is all read in one request.
  const everything = (method === 'GET' && path === '/snapshot') || (method !== 'GET' && !['/bootstrap', '/join', '/login', '/logout'].includes(path));
  const [people, mosedRows] = everything ? await readTabs('People', 'Mosed', ...(Object.keys(TABS) as TabName[]).filter((t) => TABS[t].sheet === 'main' && t !== 'People' && t !== 'Mosed')) : await readTabs('People', 'Mosed');
  const sessionId = await auth.verify(env.SESSION_SECRET, 's', cookies.mos_s, now.getTime());
  const deviceId = await auth.verify(env.SESSION_SECRET, 'd', cookies.mos_d, now.getTime());
  const me = people.find((p) => p.id === sessionId && yes(p.active)) || null;
  const remembered = people.find((p) => p.id === deviceId && yes(p.active)) || null;
  const signIn = async (id: string) => [
    auth.cookie('mos_s', await auth.sign(env.SESSION_SECRET, 's', id, auth.SESSION_DAYS, now.getTime()), auth.SESSION_DAYS, secure),
    auth.cookie('mos_d', await auth.sign(env.SESSION_SECRET, 'd', id, auth.DEVICE_DAYS, now.getTime()), auth.DEVICE_DAYS, secure),
  ];
  const mosed = Object.fromEntries(MOSED_KEYS.map((k) => [k, mosedRows.find((r) => r.id === k)?.value || '']));
  const setMosed = async (patch: Record<string, unknown>) => {
    for (const k of MOSED_KEYS) {
      if (typeof patch[k] !== 'string') continue;
      if (k === 'logo' && patch[k] && (!/^data:image\/(png|jpeg|webp);base64,/.test(patch[k] as string) || (patch[k] as string).length > 45000)) throw bad('That logo can’t be used. Try a PNG or JPG.');
      if (k === 'meeting_day' && !/^[0-6]?$/.test(patch[k] as string)) throw bad('Choose a day.');
      if (k === 'mission_builder' && patch[k] && !/^https:\/\//.test(patch[k] as string)) throw bad('Enter a link that starts with https://');
      if (k === 'color' && patch[k] && !/^#[0-9a-fA-F]{6}$/.test(patch[k] as string)) throw bad('Choose a color.');
      if (mosedRows.some((r) => r.id === k)) await store.update('Mosed', k, { value: patch[k] as string });
      else await store.insert('Mosed', { id: k, value: patch[k] as string });
    }
  };

  // ---- Before sign-in ----
  if (method === 'GET' && path === '/status') {
    if (!people.length && !mosedRows.some((r) => r.id === SETUP_ROW)) {
      // Nobody is here yet: leave a one-time setup link in the private Sheet, so only someone who can open the Sheet can become the first director.
      try { await store.insert('Mosed', { id: SETUP_ROW, value: `${siteOf(url)}/#/setup/${newId()}${newId()}` }); } catch (e) { console.error(e); }
    }
    return json({
      needsSetup: people.length === 0, signedIn: !!me, rememberedName: remembered?.name || null,
      mosed: { name: mosed.name, logo: mosed.logo, color: mosed.color },
    });
  }

  if (method === 'POST' && path === '/bootstrap') {
    if (people.length) throw bad('This Mosed is already set up.', 409);
    const links = mosedRows.filter((r) => r.id === SETUP_ROW);
    const codes = [env.SETUP_TOKEN || '', ...links.map((r) => afterSetup(r.value))].map((c) => c.trim()).filter(Boolean);
    const given = String(body.token || '').trim();
    if (!codes.some((c) => c === given || c === afterSetup(given))) throw bad('That setup code isn’t right.', 403);
    if (!body.name?.trim() || !body.mosedName?.trim()) throw bad('Enter your name and the name of your Mosed.');
    if (!auth.validPin(body.pin)) throw bad('Choose a PIN of 4 to 8 digits.');
    await setMosed({ name: body.mosedName.trim(), color: body.color || '#4A0F2B', logo: body.logo || '' });
    const director = await store.insert('People', {
      name: body.name.trim(), kind: 'staff', email: String(body.email || ''), director: 'yes', super: 'yes', active: 'yes', pin_hash: await auth.hashPin(body.pin), pin_fails: '0',
    });
    for (const r of links) await store.remove('Mosed', r.id); // the link works once
    if (body.starterSet !== false) await seedStarterSet(store, director.id, quarterOn(today).year);
    return json({ ok: true }, 200, await signIn(director.id));
  }

  if (method === 'POST' && path === '/join') {
    if (!auth.validPin(body.pin)) throw bad('Choose a PIN of 4 to 8 digits.');
    const hash = await auth.sha256(String(body.token || ''));
    const person = people.find((p) => p.invite_hash && p.invite_hash === hash && yes(p.active));
    if (!person || Number(person.invite_expires) < now.getTime()) throw bad('This link has expired or was already used. Ask a director for a new one.', 403);
    await store.update('People', person.id, { pin_hash: await auth.hashPin(body.pin), pin_fails: '0', locked_until: '', invite_hash: '', invite_expires: '' });
    return json({ ok: true }, 200, await signIn(person.id));
  }

  /** Checks a person's PIN, and locks it for a while after too many wrong tries. */
  const askPin = async (person: Row, pin: unknown) => {
    const tooMany = `Too many wrong PINs. Try again in ${auth.LOCK_MINUTES} minutes.`;
    if (Number(person.locked_until) > now.getTime()) throw bad(tooMany, 429);
    if (!person.pin_hash || !(await auth.checkPin(String(pin || ''), person.pin_hash))) {
      const fails = Number(person.pin_fails || 0) + 1;
      const locked = fails >= auth.MAX_PIN_FAILS;
      await store.update('People', person.id, { pin_fails: locked ? '0' : String(fails), locked_until: locked ? String(now.getTime() + auth.LOCK_MINUTES * 60000) : '' });
      throw locked ? bad(tooMany, 429) : bad('That PIN isn’t right.', 401);
    }
    if (person.pin_fails !== '0') await store.update('People', person.id, { pin_fails: '0', locked_until: '' });
  };

  if (method === 'POST' && path === '/login') {
    if (!remembered) throw bad('Ask a director for a new sign-in link.', 403);
    await askPin(remembered, body.pin);
    return json({ ok: true }, 200, await signIn(remembered.id));
  }

  if (method === 'POST' && path === '/logout') {
    return json({ ok: true }, 200, [auth.cookie('mos_s', '', 0, secure), ...(body.forget ? [auth.cookie('mos_d', '', 0, secure)] : [])]);
  }

  // ---- Signed in ----
  if (!me) throw bad('Please sign in.', 401);
  const director = yes(me.director);
  // The super director is above the directors and runs the workshop. Until one is named, it is whoever set the Mosed up.
  const supers = people.filter((p) => yes(p.super) && yes(p.active));
  const firstDirector = people.find((p) => yes(p.director) && yes(p.active));
  const isSuper = (p: Row) => (supers.length ? supers.some((x) => x.id === p.id) : p.id === firstDirector?.id);
  const superDirector = isSuper(me);
  const needDirector = () => { if (!director) throw bad('Only a director can change this.', 403); };

  if (method === 'GET' && path === '/snapshot') {
    const q = quarterOn(today, () => ({}));
    const overrides = await calendarFor(store, q.year);
    const current = quarterOn(today, (y) => (y === q.year ? overrides : {}));
    const [positions, reworded] = [await store.list('Positions'), await store.list('Definitions')];
    const roles = await store.list('Roles');
    const holder = new Map(roles.map((r) => [r.id, r.holder_id]));
    const nextYear = await calendarFor(store, current.year + 1);
    const { items, next, root } = liveItems(await store.list('Items'), current.year, keyDateIn);
    const owned = (i: Row) => ({ ...i, owner_id: holder.get(i.role_id) || '' });
    return json({
      me: publicRow('People', me), director, super_director: superDirector, mosed, today, now: now.getTime(),
      calendar: { year: current.year, quarter: current.quarter, quarters: quartersOf(current.year, overrides), next: quartersOf(current.year + 1, nextYear), dates: overrides, next_dates: nextYear },
      values: await store.list('Values'), plans: await store.list('Plans'),
      departments: await store.list('Departments'),
      people: people.filter((p) => yes(p.active)).map((p) => ({ ...publicRow('People', p), super: yn(isSuper(p)), has_pin: yn(!!p.pin_hash), invited: yn(!!p.invite_hash && Number(p.invite_expires) > now.getTime()) })),
      roles, positions,
      definitions: Object.fromEntries(reworded.filter((r) => { const w = wording(r.id); return w && (director || !w.term.directorsOnly); }).map((r) => [r.id, r.text])),
      // The owner of an item is whoever holds its role.
      items: items.map(owned), next_items: next.map(owned),
      goals: await store.list('Goals'),
      ...(await workSnapshot({ store, me, director, today }, root)),
      workshop: await workshopSnapshot(store, me, director, superDirector, (key) => keyDateIn(current.year, key), quartersOf(current.year, overrides)),
    });
  }

  if (method === 'PUT' && path === '/mosed') {
    needDirector();
    await setMosed(body);
    return json({ ok: true });
  }

  // The wording of the definitions. A term put back to its original wording is no longer kept in the Sheet.
  if (method === 'PUT' && path === '/definitions') {
    needDirector();
    const [kept] = await readTabs('Definitions');
    const texts = Object.entries((body.texts || {}) as Record<string, unknown>).map(([id, text]) => {
      const w = wording(id);
      if (!w) throw bad('No such term.');
      if (typeof text !== 'string' || text.length > 400) throw bad(`Keep the ${w.label} under 400 characters.`);
      return [id, text.trim()] as const;
    });
    for (const [id, text] of texts) {
      const had = kept.some((r) => r.id === id);
      if (!text || text === wording(id)!.original) { if (had) await store.remove('Definitions', id); }
      else if (had) await store.update('Definitions', id, { text });
      else await store.insert('Definitions', { id, text });
    }
    return json({ ok: true });
  }

  // Your own name and PIN.
  if (method === 'PUT' && path === '/me') {
    const patch: Row = {};
    if (typeof body.name === 'string') { if (!body.name.trim()) throw bad('Enter your name.'); patch.name = body.name.trim(); }
    if (body.pin) {
      if (!auth.validPin(body.pin)) throw bad('Choose a PIN of 4 to 8 digits.');
      await askPin(me, body.current_pin);
      patch.pin_hash = await auth.hashPin(body.pin);
    }
    if (Object.keys(patch).length) await store.update('People', me.id, patch);
    return json({ ok: true });
  }

  // People: created by a director, who gets a one-time sign-in link to pass on.
  const invite = async (id: string) => {
    const token = auth.randomToken();
    await store.update('People', id, { invite_hash: await auth.sha256(token), invite_expires: String(now.getTime() + auth.INVITE_DAYS * 86400000) });
    return `${url.origin}/#/join/${token}`;
  };
  const personFields = (b: Record<string, any>) => {
    const out: Row = {};
    if (typeof b.name === 'string') { if (!b.name.trim()) throw bad('A person needs a name.'); out.name = b.name.trim(); }
    if (typeof b.kind === 'string') { if (!PERSON_KINDS.includes(b.kind as any)) throw bad('Unknown kind of person.'); out.kind = b.kind; }
    if (typeof b.email === 'string') out.email = b.email.trim();
    if (typeof b.director === 'boolean') out.director = yn(b.director);
    if (typeof b.super === 'boolean') {
      if (!superDirector) throw bad('Only a super director can change this.', 403);
      out.super = yn(b.super);
      if (b.super) out.director = 'yes';
    }
    if (typeof b.active === 'boolean') out.active = yn(b.active);
    return out;
  };
  if (seg[0] === 'people') {
    needDirector();
    if (method === 'POST' && seg.length === 1) {
      const f = personFields(body);
      if (!f.name) throw bad('A person needs a name.');
      const p = await store.insert('People', { kind: 'staff', director: 'no', ...f, active: 'yes', pin_fails: '0' });
      return json({ person: publicRow('People', p), link: await invite(p.id) });
    }
    const p = people.find((x) => x.id === seg[1]);
    if (!p) throw bad('No such person.', 404);
    if (method === 'POST' && seg[2] === 'invite') return json({ link: await invite(p.id) });
    if (method === 'PATCH' && seg.length === 2) {
      const f = personFields(body);
      if (isSuper(p) && !superDirector) throw bad('Only a super director can change this person.', 403);
      if (body.super === true && !supers.length && !isSuper(p)) await store.update('People', me.id, { super: 'yes' }); // naming a second one keeps the first
      if (isSuper(p) && (f.super === 'no' || f.director === 'no' || f.active === 'no') && !supers.some((x) => x.id !== p.id)) throw bad('A Mosed needs at least one super director.');
      const directorsLeft = people.filter((x) => yes(x.director) && yes(x.active) && x.id !== p.id).length;
      if ((f.director === 'no' || f.active === 'no') && yes(p.director) && directorsLeft === 0) throw bad('A Mosed needs at least one director.');
      return json({ person: publicRow('People', await store.update('People', p.id, f)) });
    }
  }

  // The holder of a role, or a director, flags it as one they are looking to hand on.
  if (method === 'POST' && seg[0] === 'roles' && seg[2] === 'temporary') {
    const role = await find(store, 'Roles', seg[1]);
    if (!role) throw bad('No such role.', 404);
    if (!director && role.holder_id !== me.id) throw bad('Only a director or the person in this role can mark it temporary.', 403);
    if (!role.holder_id) throw bad('This role is open. Choose who holds it first.');
    await store.update('Roles', role.id, { temporary: yn(body.temporary === true) });
    return json({ ok: true });
  }

  // Giving one item to a new owner: either the whole role moves, or the role is split.
  if (method === 'POST' && seg[0] === 'items' && seg[2] === 'owner') {
    needDirector();
    const item = await find(store, 'Items', seg[1]);
    const role = item && (await find(store, 'Roles', item.role_id));
    if (!item || !role) throw bad('No such item.', 404);
    if (!people.some((p) => p.id === body.person_id && yes(p.active))) throw bad('No such person.');
    if (body.mode === 'split') {
      if (!body.new_role_name?.trim()) throw bad('The new role needs a name.');
      const made = await store.insert('Roles', { name: body.new_role_name.trim(), department_id: role.department_id, reports_to: role.reports_to, holder_id: body.person_id, temporary: 'no' });
      await store.update('Items', item.id, { role_id: made.id });
    } else {
      await store.update('Roles', role.id, { holder_id: body.person_id, temporary: 'no', ...(body.person_id === role.holder_id ? {} : { position_id: '' }) });
    }
    return json({ ok: true });
  }

  // Generic rows for the tabs the directors keep.
  if (seg[0] === 'rows' && seg[1] && seg[1] in DIRECTOR_TABS) {
    needDirector();
    const tab = seg[1] as TabName;
    const allowed = DIRECTOR_TABS[tab]!;
    const patch: Row = {};
    for (const c of allowed) if (body[c] !== undefined) patch[c] = typeof body[c] === 'boolean' ? yn(body[c]) : String(body[c]).trim();
    const existing = seg[2] ? await find(store, tab, seg[2])
      : tab === 'Goals' ? (await store.list('Goals')).find((g) => g.item_id === patch.item_id && g.year === patch.year && g.quarter === patch.quarter) : undefined; // an item has one goal a quarter
    if (seg[2] && !existing) throw bad('That row no longer exists.', 404);

    if (method === 'DELETE' && existing) {
      const inUse = async (other: TabName, col: string) => (await store.list(other)).some((r) => r[col] === existing.id);
      if (tab === 'Departments' && ((await inUse('Roles', 'department_id')) || (await inUse('Items', 'department_id')))) throw bad('Move this department’s roles and items first.');
      if (tab === 'Roles' && ((await inUse('Items', 'role_id')) || (await inUse('Roles', 'reports_to')))) throw bad('Move this role’s items and the roles under it first.');
      if (tab === 'Positions') for (const r of await store.list('Roles')) if (r.position_id === existing.id) await store.update('Roles', r.id, { position_id: '' });
      if (tab === 'Items') for (const t of ['Goals', 'TemplateTasks', 'Recurrences'] as const) for (const g of await store.list(t)) if (g.item_id === existing.id) await store.remove(t, g.id);
      await store.remove(tab, existing.id);
      return json({ ok: true });
    }
    if (method !== 'POST' && method !== 'PATCH') throw bad('Not found.', 404);
    const next: Row = { ...(existing || {}), ...patch };
    if (tab === 'Roles') await keepPosition(store, next, patch, existing);
    await validate(store, tab, next, existing?.id);
    if (tab === 'Items') {
      const year = Number(next.year) || quarterOn(today).year;
      next.year = String(year);
      const civil = keyDateIn(year, next.key_date);
      if (next.key_date && !civil) throw bad('Enter a date like March 23, 2027 or 14 Adar.');
      // The live quarter follows the key date unless a director set it by hand.
      if (civil && patch.live_quarter === undefined) {
        const overrides = await calendarFor(store, year);
        next.live_quarter = String(quartersOf(year, overrides).find((x) => x.start <= civil && civil <= x.end)?.quarter || next.live_quarter || '');
      }
      if (!existing) next.active = next.active || 'yes';
    }
    const saved = existing ? await store.update(tab, existing.id, next) : await store.insert(tab, next);
    // A position that changes hands takes all its roles along.
    if (tab === 'Positions' && existing && existing.holder_id !== saved.holder_id) {
      for (const r of await store.list('Roles')) if (r.position_id === saved.id) await store.update('Roles', r.id, { holder_id: saved.holder_id, temporary: 'no' });
    }
    return json({ row: saved });
  }

  const ctx: Ctx = { store, me, director, superDirector, people, mosed, today, now, method, seg, body, civil: keyDateIn, calendar: (y) => calendarFor(store, y) };
  for (const part of [work, community, workshop]) {
    const out = await part(ctx);
    if (out) return json(out);
  }
  throw bad('Not found.', 404);
}

/** A role in a position is held by the position's holder. Joining a position hands the role over; giving the role to someone else takes it out. */
async function keepPosition(store: Store, next: Row, patch: Row, existing?: Row) {
  if (patch.position_id) {
    const position = await find(store, 'Positions', patch.position_id);
    if (!position) throw bad('No such position.');
    if (next.holder_id !== position.holder_id) next.temporary = 'no';
    next.holder_id = position.holder_id;
  } else if (existing?.position_id && patch.holder_id !== undefined && patch.holder_id !== existing.holder_id) next.position_id = '';
}

async function validate(store: Store, tab: TabName, row: Row, selfId?: string) {
  const exists = async (other: TabName, id: string) => !!id && (await store.list(other)).some((r) => r.id === id);
  if (tab === 'Departments') {
    if (!row.name) throw bad('A department needs a name.');
    if (!(await exists('People', row.owner_id))) throw bad('A department needs an owner.');
    if (!/^#[0-9a-fA-F]{6}$/.test(row.color || '')) throw bad('Choose a color for the department.');
  }
  if (tab === 'Positions') {
    if (!row.name) throw bad('A position needs a name.');
    if (row.holder_id && !(await exists('People', row.holder_id))) throw bad('No such person to hold this position.');
  }
  if (tab === 'Roles') {
    if (!row.name) throw bad('A role needs a name.');
    if (!(await exists('Departments', row.department_id))) throw bad('Choose a department for the role.');
    if (row.holder_id && !(await exists('People', row.holder_id))) throw bad('No such person to hold this role.');
    if (row.reports_to) {
      // Walk up the chart: a role may not end up reporting to itself.
      const roles = await store.list('Roles');
      for (let at: string | undefined = row.reports_to, hops = 0; at; at = roles.find((r) => r.id === at)?.reports_to, hops++) {
        if (at === selfId || hops > roles.length) throw bad('A role cannot report to itself.');
        if (!roles.some((r) => r.id === at)) throw bad('No such role to report to.');
      }
    }
  }
  if (tab === 'Systems' && !row.title) throw bad('A system needs a title.');
  if (tab === 'Values' && !row.text) throw bad('Write the value.');
  if (tab === 'Values' && (await store.list('Values')).filter((v) => v.id !== row.id).length >= MOST_VALUES) throw bad('Seven is the most. Take one away first.');
  if (tab === 'Plans' && (!row.text || !['10', '3', '1'].includes(row.horizon))) throw bad('Write what goes in the plan.');
  if (tab === 'Items') {
    if (!row.name) throw bad('An item needs a name.');
    if (!ITEM_TYPES.includes(row.type as any)) throw bad('Choose the type of item.');
    if (!RHYTHMS.includes(row.rhythm as any)) throw bad('Choose how often the item runs.');
    const role = (await store.list('Roles')).find((r) => r.id === row.role_id);
    if (!role) throw bad('Choose a role for this item.');
    row.department_id = role.department_id; // an item sits in its role's department
    if (row.live_quarter && !['1', '2', '3', '4'].includes(row.live_quarter)) throw bad('The live quarter is 1, 2, 3 or 4.');
  }
  if (tab === 'Goals') {
    const item = (await store.list('Items')).find((r) => r.id === row.item_id);
    if (!item) throw bad('No such item.');
    if (!goalEligible(item)) throw bad('Weekly, daily and as-needed work doesn’t have a goal number.');
    if (!/^\d+(\.\d+)?$/.test(row.target || '')) throw bad('The goal must be a number.');
    if (!['1', '2', '3', '4'].includes(row.quarter)) throw bad('A goal belongs to a quarter.');
  }
}

export { goalEligible };
export { hebrewYear };
