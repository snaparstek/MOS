import { describe, expect, it } from 'vitest';
import { handle, keyDateIn, type Env } from '../server/api';
import { TERMS } from '../server/terms';
import { MemoryStore } from '../server/store';
import { fromHebrew, planningQuarter, quarterOn, quartersOf, toHebrew } from '../server/calendar';

const env: Env = { MAIN_SHEET_ID: '', COMMUNITY_SHEET_ID: '', GOOGLE_CLIENT_EMAIL: '', GOOGLE_PRIVATE_KEY: '', SESSION_SECRET: 'test-secret', SETUP_TOKEN: 'setup-123' };
const NOW = new Date('2026-12-28T15:00:00Z');

/** A tiny browser: keeps cookies between calls. */
function client(store: MemoryStore, now = NOW) {
  const jar = new Map<string, string>();
  return async (method: string, path: string, body?: unknown, opts: { header?: boolean; at?: Date } = {}) => {
    const headers: Record<string, string> = { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') };
    if (method !== 'GET' && opts.header !== false) headers['x-mos'] = '1';
    const res = await handle(new Request(`https://mos.test/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }), env, store, opts.at || now);
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      if (pair.slice(i + 1)) jar.set(pair.slice(0, i), pair.slice(i + 1)); else jar.delete(pair.slice(0, i));
    }
    return { status: res.status, body: (await res.json()) as any };
  };
}

async function setUp() {
  const store = new MemoryStore();
  const director = client(store);
  const r = await director('POST', '/bootstrap', { token: 'setup-123', mosedName: 'Chabad of the Beaches', name: 'Mendel', pin: '4821', color: '#2447C9' });
  expect(r.status).toBe(200);
  return { store, director };
}

describe('calendar', () => {
  it('converts Hebrew dates', () => {
    expect(fromHebrew(5787, 'Adar', 14)).toBe('2027-03-23'); // Purim in a leap year is in Adar II
    expect(toHebrew('2027-01-18')).toEqual({ year: 5787, month: 'Shevat', day: 10 });
  });
  it('lays out the four quarters after the big events', () => {
    const q = quartersOf(5787);
    expect(q.map((x) => x.start)).toEqual([fromHebrew(5786, 'Tamuz', 4), '2026-10-05', '2027-01-19', '2027-04-30']);
    expect(q[1].end).toBe('2027-01-18'); // Yud Shevat closes Quarter 2
    expect(q[3].end).toBe(fromHebrew(5787, 'Tamuz', 3)); // Gimmel Tammuz closes the year
    for (let i = 0; i < 3; i++) expect(new Date(q[i + 1].start).getTime() - new Date(q[i].end).getTime()).toBe(86400000);
  });
  it('agrees with the runtime’s own Hebrew calendar', () => {
    for (let d = Date.UTC(2024, 8, 1, 12); d < Date.UTC(2046, 10, 1); d += 86400000 * 5) {
      const on = new Date(d).toISOString().slice(0, 10), h = toHebrew(on);
      expect(fromHebrew(h.year, h.month, h.day)).toBe(on);
    }
    expect(() => fromHebrew(5787, 'Iyar', 30)).toThrow();
  });
  it('finds the quarter of a date', () => {
    expect(quarterOn('2026-12-28')).toMatchObject({ year: 5787, quarter: 2 });
    expect(quarterOn('2026-08-01')).toMatchObject({ year: 5787, quarter: 1 });
    expect(quarterOn('2027-07-08')).toMatchObject({ year: 5787, quarter: 4 });
    expect(quarterOn('2027-07-09')).toMatchObject({ year: 5788, quarter: 1 });
  });
  it('plans an annual item the quarter before', () => {
    expect([1, 2, 3, 4].map(planningQuarter)).toEqual([4, 1, 2, 3]);
  });
  it('places Hebrew key dates in the Mosed year', () => {
    expect(keyDateIn(5787, 'H:14 Adar')).toBe('2027-03-23');
    expect(keyDateIn(5787, 'H:1 Tishri')).toBe('2026-09-12');
    expect(keyDateIn(5787, 'H:15 Tamuz')).toBe(fromHebrew(5786, 'Tamuz', 15)); // summer opens the year
    expect(keyDateIn(5787, 'H:3 Tamuz')).toBe(fromHebrew(5787, 'Tamuz', 3)); // Gimmel Tammuz closes it
    expect(keyDateIn(5787, 'nonsense')).toBeNull();
  });
});

describe('setup and sign-in', () => {
  it('goes by the date where the Mosed is, not the date in UTC', async () => {
    const { director } = await setUp();
    const evening = new Date('2026-12-29T01:30:00Z'); // 8:30 in the evening of December 28 in New York
    expect((await director('GET', '/snapshot', undefined, { at: evening })).body.today).toBe('2026-12-28');
  });
  it('sets the Mosed up once, with the starter set', async () => {
    const { store, director } = await setUp();
    const snap = (await director('GET', '/snapshot')).body;
    expect(snap.director).toBe(true);
    expect(snap.mosed.name).toBe('Chabad of the Beaches');
    expect(snap.calendar).toMatchObject({ year: 5787, quarter: 2 });
    expect(snap.departments.map((d: any) => d.name)).toEqual(['Shul', 'Holidays', 'Adult Education', 'Youth', 'Hebrew School', 'Camp', 'Women', 'Rabbi Services', 'Community', 'Fundraising', 'Marketing', 'Office', 'Logistics', 'Building']);
    const purim = snap.items.find((i: any) => i.name === 'Purim party');
    expect(purim).toMatchObject({ live_quarter: '3', key_date_civil: '2027-03-23', owner_id: snap.me.id });
    expect(snap.people[0].pin_hash).toBeUndefined(); // secrets never leave the server
    const again = await client(store)('POST', '/bootstrap', { token: 'setup-123', mosedName: 'X', name: 'Y', pin: '1111' });
    expect(again.status).toBe(409);
  });
  it('refuses a wrong setup link', async () => {
    const r = await client(new MemoryStore())('POST', '/bootstrap', { token: 'nope', mosedName: 'X', name: 'Y', pin: '1111' });
    expect(r.status).toBe(403);
  });
  it('invites a person by a link that works once', async () => {
    const { store, director } = await setUp();
    const made = (await director('POST', '/people', { name: 'Rivky', kind: 'staff' })).body;
    const token = made.link.split('/join/')[1];
    const rivky = client(store);
    expect((await rivky('GET', '/snapshot')).status).toBe(401);
    expect((await rivky('POST', '/join', { token, pin: '12' })).status).toBe(400);
    expect((await rivky('POST', '/join', { token, pin: '7733' })).status).toBe(200);
    expect((await rivky('GET', '/snapshot')).body.me.name).toBe('Rivky');
    expect((await client(store)('POST', '/join', { token, pin: '7733' })).status).toBe(403); // used
  });
  it('expires an unused link', async () => {
    const { store, director } = await setUp();
    const token = (await director('POST', '/people', { name: 'Yossi' })).body.link.split('/join/')[1];
    const late = new Date(NOW.getTime() + 8 * 86400000);
    expect((await client(store)('POST', '/join', { token, pin: '5555' }, { at: late })).status).toBe(403);
  });
  it('makes its own one-time setup link, kept in the Sheet and shown to nobody', async () => {
    const store = new MemoryStore();
    const call = (method: string, path: string, body?: unknown, host = 'mos.test') => handle(new Request(`https://${host}/api${path}`, { method, headers: { 'x-mos': '1' }, body: body ? JSON.stringify(body) : undefined }), { ...env, SETUP_TOKEN: undefined }, store, NOW);
    const link = async () => (await store.list('Mosed')).filter((r) => r.id === 'setup_link').map((r) => r.value);
    const first = await (await call('GET', '/status', undefined, 'a1b2c3.mos-beaches.pages.dev')).text();
    await call('GET', '/status');
    const [made, ...more] = await link();
    expect(more).toEqual([]);
    expect(made).toMatch(/^https:\/\/mos-beaches\.pages\.dev\/#\/setup\/[0-9a-f]{32}$/);
    expect(first).not.toContain(made.split('/setup/')[1]);
    const form = { mosedName: 'X', name: 'Y', pin: '1111', starterSet: false };
    for (const token of ['', 'guess', made.slice(0, -1)]) expect((await call('POST', '/bootstrap', { ...form, token })).status).toBe(403);
    expect((await call('POST', '/bootstrap', { ...form, token: ` ${made} ` })).status).toBe(200); // the whole link, pasted
    expect(await link()).toEqual([]);
    expect((await call('POST', '/bootstrap', { ...form, token: made })).status).toBe(409);
    await call('GET', '/status');
    expect(await link()).toEqual([]); // and no new one once somebody is in
  });
  it('takes the setup code with stray spaces around it', async () => {
    const call = (SETUP_TOKEN: string, token: string) => handle(new Request('https://mos.test/api/bootstrap', { method: 'POST', headers: { 'x-mos': '1' }, body: JSON.stringify({ token, mosedName: 'X', name: 'Y', pin: '1111', starterSet: false }) }), { ...env, SETUP_TOKEN }, new MemoryStore(), NOW);
    expect((await call('my code/1% \n', ' my code/1%')).status).toBe(200);
    expect((await call('my code', 'My code')).status).toBe(403);
    expect((await call('', '')).status).toBe(403);
  });
  it('asks a remembered phone for the PIN, and locks after five wrong tries', async () => {
    const { director } = await setUp();
    await director('POST', '/logout', {});
    expect((await director('GET', '/snapshot')).status).toBe(401);
    expect((await director('GET', '/status')).body.rememberedName).toBe('Mendel');
    for (let i = 0; i < 4; i++) expect((await director('POST', '/login', { pin: '0000' })).status).toBe(401);
    expect((await director('POST', '/login', { pin: '0000' })).status).toBe(429);
    expect((await director('POST', '/login', { pin: '4821' })).status).toBe(429); // still locked
    const later = new Date(NOW.getTime() + 16 * 60000);
    expect((await director('POST', '/login', { pin: '4821' }, { at: later })).status).toBe(200);
  });
  it('lets a person change their own name, and their PIN if they know the current one', async () => {
    const { director } = await setUp();
    expect((await director('PUT', '/me', { name: 'Rabbi Mendel' })).status).toBe(200);
    expect((await director('GET', '/snapshot')).body.me.name).toBe('Rabbi Mendel');
    expect((await director('PUT', '/me', { current_pin: '0000', pin: '1357' })).status).toBe(401);
    expect((await director('PUT', '/me', { current_pin: '4821', pin: '13' })).status).toBe(400);
    expect((await director('PUT', '/me', { current_pin: '4821', pin: '1357' })).status).toBe(200);
    await director('POST', '/logout', {});
    expect((await director('PUT', '/me', { name: 'X' })).status).toBe(401);
    expect((await director('POST', '/login', { pin: '4821' })).status).toBe(401);
    expect((await director('POST', '/login', { pin: '1357' })).status).toBe(200);
  });
  it('forgets a phone on request', async () => {
    const { director } = await setUp();
    await director('POST', '/logout', { forget: true });
    expect((await director('POST', '/login', { pin: '4821' })).status).toBe(403);
  });
  it('rejects a change that does not come from the app page', async () => {
    const { director } = await setUp();
    expect((await director('PUT', '/mosed', { name: 'Hacked' }, { header: false })).status).toBe(403);
  });
});

describe('dashboard rules', () => {
  it('lets only directors change the dashboard', async () => {
    const { store, director } = await setUp();
    const token = (await director('POST', '/people', { name: 'Rivky' })).body.link.split('/join/')[1];
    const rivky = client(store);
    await rivky('POST', '/join', { token, pin: '7733' });
    const snap = (await rivky('GET', '/snapshot')).body;
    expect((await rivky('POST', '/rows/Items', { name: 'X', type: 'Project', rhythm: 'Annual', role_id: snap.roles[0].id })).status).toBe(403);
    expect((await rivky('PUT', '/mosed', { name: 'X' })).status).toBe(403);
    expect((await rivky('POST', '/people', { name: 'Z' })).status).toBe(403);
  });
  it('gives an item the owner and department of its role', async () => {
    const { director } = await setUp();
    let snap = (await director('GET', '/snapshot')).body;
    const role = snap.roles.find((r: any) => r.name === 'CTeen director');
    const rivky = (await director('POST', '/people', { name: 'Rivky' })).body.person;
    const made = await director('POST', '/rows/Items', { name: 'Teen trip', type: 'Project', rhythm: 'Annual', role_id: role.id, key_date: 'H:20 Shevat' });
    expect(made.status).toBe(200);
    expect(made.body.row).toMatchObject({ department_id: role.department_id, live_quarter: '3', active: 'yes', year: '5787' });
    // Handing the role to Rivky hands her every item the role carries.
    await director('PATCH', `/rows/Roles/${role.id}`, { holder_id: rivky.id });
    snap = (await director('GET', '/snapshot')).body;
    const hers = snap.items.filter((i: any) => i.owner_id === rivky.id).map((i: any) => i.name).sort();
    expect(hers).toEqual(['CTeen', 'CTeen Shabbaton', 'Teen trip']);
  });
  it('moves a whole role or splits it when one item changes owner', async () => {
    const { director } = await setUp();
    let snap = (await director('GET', '/snapshot')).body;
    const rivky = (await director('POST', '/people', { name: 'Rivky' })).body.person;
    const purim = snap.items.find((i: any) => i.name === 'Purim party');
    await director('POST', `/items/${purim.id}/owner`, { person_id: rivky.id, mode: 'split', new_role_name: 'Purim lead' });
    snap = (await director('GET', '/snapshot')).body;
    const owner = (name: string) => snap.items.find((i: any) => i.name === name).owner_id;
    expect(owner('Purim party')).toBe(rivky.id);
    expect(owner('Public menorah lighting')).toBe(snap.me.id); // stayed with the old role
    expect(snap.roles.some((r: any) => r.name === 'Purim lead' && r.holder_id === rivky.id)).toBe(true);
    const menorah = snap.items.find((i: any) => i.name === 'Public menorah lighting');
    await director('POST', `/items/${menorah.id}/owner`, { person_id: rivky.id, mode: 'role' });
    snap = (await director('GET', '/snapshot')).body;
    expect(snap.items.find((i: any) => i.name === 'Public menorah lighting').owner_id).toBe(rivky.id);
  });
  it('validates items, goals and the chart', async () => {
    const { director } = await setUp();
    const snap = (await director('GET', '/snapshot')).body;
    const role = snap.roles[0];
    expect((await director('POST', '/rows/Items', { name: 'No role', type: 'Project', rhythm: 'Annual' })).status).toBe(400);
    expect((await director('POST', '/rows/Items', { name: 'Bad type', type: 'Party', rhythm: 'Annual', role_id: role.id })).status).toBe(400);
    const weekly = snap.items.find((i: any) => i.rhythm === 'Weekly');
    const annual = snap.items.find((i: any) => i.rhythm === 'Annual');
    expect((await director('POST', '/rows/Goals', { item_id: weekly.id, year: '5787', quarter: '2', target: '10', counts: 'guests' })).status).toBe(400);
    expect((await director('POST', '/rows/Goals', { item_id: annual.id, year: '5787', quarter: '2', target: 'lots', counts: 'guests' })).status).toBe(400);
    expect((await director('POST', '/rows/Goals', { item_id: annual.id, year: '5787', quarter: '2', target: '60', counts: 'guests' })).status).toBe(200);
    // Seasonal carries a number. As needed does not, unless it is a campaign.
    const add = async (name: string, type: string, rhythm: string) => (await director('POST', '/rows/Items', { name, type, rhythm, role_id: role.id })).body.row?.id ?? (await director('GET', '/snapshot')).body.items.find((i: any) => i.name === name).id;
    const goal = async (item_id: string) => (await director('POST', '/rows/Goals', { item_id, year: '5787', quarter: '2', target: '12', counts: 'students' })).status;
    expect(await goal(await add('JLI course', 'Project', 'Seasonal'))).toBe(200);
    expect(await goal(await add('Bris', 'System', 'As needed'))).toBe(400);
    expect(await goal(await add('Sign-ups', 'Campaign', 'As needed'))).toBe(200);
    // A role cannot report to a role beneath it.
    const [a, b] = snap.roles;
    expect((await director('PATCH', `/rows/Roles/${b.id}`, { reports_to: a.id })).status).toBe(200);
    expect((await director('PATCH', `/rows/Roles/${a.id}`, { reports_to: b.id })).status).toBe(400);
    expect((await director('DELETE', `/rows/Roles/${a.id}`)).status).toBe(400); // still carries items and a role
  });
  it('lets a holder, but nobody else, mark a role temporary', async () => {
    const { store, director } = await setUp();
    const snap = (await director('GET', '/snapshot')).body;
    const [mine, theirs] = snap.roles;
    const made = (await director('POST', '/people', { name: 'Rivky' })).body;
    const rivky = client(store);
    await rivky('POST', '/join', { token: made.link.split('/join/')[1], pin: '7733' });
    await director('PATCH', `/rows/Roles/${theirs.id}`, { holder_id: made.person.id });
    expect((await rivky('POST', `/roles/${mine.id}/temporary`, { temporary: true })).status).toBe(403);
    expect((await rivky('POST', `/roles/${theirs.id}/temporary`, { temporary: true })).status).toBe(200);
    expect((await rivky('GET', '/snapshot')).body.roles.find((r: any) => r.id === theirs.id).temporary).toBe('yes');
  });
  it('keeps a position and its roles with one person', async () => {
    const { director } = await setUp();
    const snap = async () => (await director('GET', '/snapshot')).body;
    const s = await snap();
    const chaya = (await director('POST', '/people', { name: 'Chaya' })).body.person;
    const [a, b] = s.roles;
    expect((await director('POST', '/rows/Positions', { name: '' })).status).toBe(400);
    const pos = (await director('POST', '/rows/Positions', { name: 'Program director', holder_id: chaya.id })).body.row;
    for (const r of [a, b]) expect((await director('PATCH', `/rows/Roles/${r.id}`, { position_id: pos.id })).status).toBe(200);
    const role = async (id: string) => (await snap()).roles.find((r: any) => r.id === id);
    expect(await role(a.id)).toMatchObject({ position_id: pos.id, holder_id: chaya.id }); // joining the position hands the role over
    await director('PATCH', `/rows/Positions/${pos.id}`, { holder_id: s.me.id });
    expect((await role(a.id)).holder_id).toBe(s.me.id); // the position moved with its roles
    await director('PATCH', `/rows/Roles/${b.id}`, { holder_id: chaya.id });
    expect(await role(b.id)).toMatchObject({ position_id: '', holder_id: chaya.id }); // one role given away leaves the position
    await director('PATCH', `/rows/Roles/${a.id}`, { name: 'Renamed' });
    expect((await role(a.id)).position_id).toBe(pos.id);
    await director('DELETE', `/rows/Positions/${pos.id}`);
    expect(await role(a.id)).toMatchObject({ position_id: '', holder_id: s.me.id });
    expect((await director('PATCH', `/rows/Roles/${a.id}`, { position_id: 'gone' })).status).toBe(400);
  });
  it('lets directors reword a definition and put the original back', async () => {
    const { store, director } = await setUp();
    const defs = async (who = director) => (await who('GET', '/snapshot')).body.definitions;
    expect(await defs()).toEqual({});
    expect((await director('PUT', '/definitions', { texts: { owner: 'The one who carries it.', eichus: 'Depth.' } })).status).toBe(200);
    expect(await defs()).toEqual({ owner: 'The one who carries it.', eichus: 'Depth.' });
    expect((await director('PUT', '/definitions', { texts: { seat: 'x' } })).status).toBe(400);
    expect((await director('PUT', '/definitions', { texts: { owner: 'x'.repeat(401) } })).status).toBe(400);
    const made = (await director('POST', '/people', { name: 'Rivky' })).body;
    const rivky = client(store);
    await rivky('POST', '/join', { token: made.link.split('/join/')[1], pin: '7733' });
    expect((await rivky('PUT', '/definitions', { texts: { owner: 'Me' } })).status).toBe(403);
    expect(await defs(rivky)).toEqual({ owner: 'The one who carries it.' }); // community terms are for directors
    await director('PUT', '/definitions', { texts: { owner: TERMS.owner.text, eichus: '' } });
    expect(await defs()).toEqual({});
    // Examples are reworded the same way, under "<term>.example".
    expect((await director('PUT', '/definitions', { texts: { 'project.example': 'Lag BaOmer parade', 'level1.example': 'Dana' } })).status).toBe(200);
    expect(await defs()).toEqual({ 'project.example': 'Lag BaOmer parade', 'level1.example': 'Dana' });
    expect(await defs(rivky)).toEqual({ 'project.example': 'Lag BaOmer parade' });
    expect((await director('PUT', '/definitions', { texts: { 'project.name': 'x' } })).status).toBe(400);
    expect((await director('PUT', '/definitions', { texts: { 'quarter.example': 'x' } })).status).toBe(400); // the quarters are suggestions, not an example
  });
  it('uses none of the words that belong to EOS', () => {
    const words = Object.values(TERMS).map((t) => `${t.name} ${t.text} ${t.example}`).join(' ');
    expect(words).not.toMatch(/\b(seats?|rocks?|scorecard|traction|integrator|visionary|level 10|accountability chart|to-dos?|GWC|LMA|IDS)\b/i);
  });
  it('keeps at least one director', async () => {
    const { director } = await setUp();
    const me = (await director('GET', '/snapshot')).body.me;
    expect((await director('PATCH', `/people/${me.id}`, { director: false })).status).toBe(400);
  });
  it('stores settings and refuses a bad logo', async () => {
    const { director } = await setUp();
    expect((await director('PUT', '/mosed', { color: '#0B7285', slogan: 'A home for every Jew' })).status).toBe(200);
    expect((await director('PUT', '/mosed', { logo: 'javascript:alert(1)' })).status).toBe(400);
    expect((await director('GET', '/snapshot')).body.mosed).toMatchObject({ color: '#0B7285', slogan: 'A home for every Jew' });
  });
});
