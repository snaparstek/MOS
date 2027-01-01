import { afterEach, describe, expect, it, vi } from 'vitest';
import { TYPICAL } from '../server/starter';
import { handle, type Env } from '../server/api';
import { SheetsStore } from '../server/sheets';
import { COMMUNITY, MAIN, TABS, type TabName } from '../server/schema';

/** A stand-in for Google Sheets: two Sheets, each a map of tab name to rows. An unknown tab is an error, as it is at Google. */
function fakeGoogle(sheets: Record<string, Map<string, unknown[][]>>) {
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  return vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    if (url.hostname === 'oauth2.googleapis.com') return reply({ access_token: 'test', expires_in: 3600 });
    const [, id, rest] = /\/spreadsheets\/([^/:?]+)(.*)$/.exec(url.pathname)!;
    const tabs = sheets[id];
    const ids = [...tabs.keys()];
    if (!rest) return reply({ sheets: ids.map((title, sheetId) => ({ properties: { sheetId, title } })) });
    const body = init.body ? JSON.parse(String(init.body)) : {};
    if (rest === ':batchUpdate') {
      for (const r of body.requests) {
        if (r.addSheet) tabs.set(r.addSheet.properties.title, []);
        if (r.updateSheetProperties) {
          const { sheetId, title } = r.updateSheetProperties.properties;
          tabs.set(title, tabs.get(ids[sheetId])!);
          tabs.delete(ids[sheetId]);
        }
      }
      return reply({});
    }
    if (rest === '/values:batchGet') {
      const ranges = url.searchParams.getAll('ranges');
      if (ranges.some((r) => !tabs.has(r.split('!')[0]))) return reply({ error: { message: 'Unable to parse range' } }, 400);
      return reply({ valueRanges: ranges.map((r) => ({ values: tabs.get(r.split('!')[0])!.slice(1) })) });
    }
    if (rest === '/values:batchUpdate') {
      for (const d of body.data) tabs.get(d.range.split('!')[0])![Number(/!A(\d+)/.exec(d.range)![1]) - 1] = d.values[0];
      return reply({});
    }
    const range = decodeURIComponent(rest.replace('/values/', ''));
    const rows = tabs.get(range.split('!')[0]);
    if (!rows) return reply({ error: { message: `Unable to parse range: ${range}` } }, 400);
    if (range.endsWith(':append')) { const first = rows.length + 1; rows.push(...body.values); return reply({ updates: { updatedRange: `${range.split('!')[0]}!A${first}:Z${rows.length}` } }); }
    if (range.endsWith(':clear')) { rows[Number(/!A(\d+)/.exec(range)![1]) - 1] = []; return reply({}); }
    if (init.method === 'PUT') { rows[Number(/!A(\d+)/.exec(range)![1]) - 1] = body.values[0]; return reply({}); }
    return reply({ values: rows.slice(1) });
  });
}

const names = (s: string) => (Object.keys(TABS) as TabName[]).filter((k) => TABS[k].sheet === s);

let opened = 0;
async function openWith(main: Map<string, unknown[][]>) {
  const { privateKey } = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey('pkcs8', privateKey) as ArrayBuffer).toString('base64')}\n-----END PRIVATE KEY-----`;
  const env: Env = { MAIN_SHEET_ID: `main${++opened}`, COMMUNITY_SHEET_ID: `community${opened}`, GOOGLE_CLIENT_EMAIL: 'x@test', GOOGLE_PRIVATE_KEY: pem, SESSION_SECRET: 's' };
  const community = new Map<string, unknown[][]>(names(COMMUNITY).map((k) => [k, [TABS[k].columns]]));
  vi.stubGlobal('fetch', fakeGoogle({ [env.MAIN_SHEET_ID]: main, [env.COMMUNITY_SHEET_ID]: community }));
  const call = (method: string, path: string, body?: unknown, cookie = '') => handle(new Request(`https://mos.test/api${path}`, { method, headers: { 'x-mos': '1', cookie }, body: body ? JSON.stringify(body) : undefined }), env, new SheetsStore(env));
  const res = await call('GET', '/status');
  return { status: res.status, body: (await res.json()) as any, main, names, call, env };
}

afterEach(() => vi.unstubAllGlobals());

describe('the Google Sheet', () => {
  it('gets its tabs the first time it is opened', async () => {
    const r = await openWith(new Map([['Sheet1', []]]));
    expect(r.status).toBe(200);
    expect(r.body.needsSetup).toBe(true);
    expect([...r.main.keys()]).toEqual(expect.arrayContaining(r.names(MAIN)));
    expect(r.main.get('Mosed')![1]).toEqual(['setup_link', expect.stringMatching(/^https:\/\/mos\.test\/#\/setup\/[0-9a-f]{32}$/)]);
  });

  it('is set up, signed in to and given its newest tabs, starting from an older layout', async () => {
    const old = names(MAIN).filter((k) => !['Positions', 'Definitions', 'Systems'].includes(k));
    const main = new Map<string, unknown[][]>(old.map((k) => [k, [TABS[k].columns.filter((c) => c !== 'position_id')]]));
    main.set('Procedures', [['id', 'title']]);
    const { call } = await openWith(main);
    const link = main.get('Mosed')!.find((r) => r[0] === 'setup_link')![1];
    const before = vi.mocked(fetch).mock.calls.length;
    const done = await call('POST', '/bootstrap', { token: link, mosedName: 'Chabad of the Beaches', name: 'Mendel', pin: '4821' });
    expect(done.status).toBe(200);
    expect(vi.mocked(fetch).mock.calls.length - before).toBeLessThan(20); // Cloudflare caps the requests one call may make
    expect(main.get('Mosed')!.flat()).not.toContain('setup_link'); // used, so it is gone
    const cookie = done.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    const snap = await call('GET', '/snapshot', undefined, cookie);
    expect(snap.status).toBe(200);
    const body = (await snap.json()) as any;
    expect(body.roles).toHaveLength(TYPICAL.flatMap((d) => d[2]).length);
    expect(body.items.map((i: any) => i.name)).toEqual(expect.arrayContaining(['JLI courses', 'Moshiach Education and Awareness', 'CKids', 'CTeen']));
    expect(new Set(body.items.map((i: any) => i.id)).size).toBe(TYPICAL.flatMap((d) => d[2].flatMap((r) => r[1])).length);
    expect(body).toMatchObject({ positions: [], definitions: {} });
    expect(main.get('Roles')![0]).toContain('position_id');
    expect([...main.keys()]).toEqual(expect.arrayContaining(['Positions', 'Definitions', 'Systems']));
    const made = await call('POST', '/rows/Positions', { name: 'Program director', holder_id: body.me.id }, cookie);
    expect((await call('PATCH', `/rows/Roles/${body.roles[0].id}`, { position_id: ((await made.json()) as any).row.id }, cookie)).status).toBe(200);
    expect((await call('PUT', '/definitions', { texts: { owner: 'The one who carries it.' } }, cookie)).status).toBe(200);
    expect(((await (await call('GET', '/snapshot', undefined, cookie)).json()) as any).definitions.owner).toBe('The one who carries it.');
  });
  it('has its old "Mosad" tab renamed to "Mosed", with nothing lost', async () => {
    const main = new Map<string, unknown[][]>((Object.keys(TABS) as TabName[]).filter((k) => TABS[k].sheet === MAIN && !['Mosed', 'Systems', 'Definitions', 'Positions'].includes(k)).map((k) => [k, [TABS[k].columns]]));
    main.set('Procedures', [['id', 'title'], ['p1', 'Opening the shul']]); // from before "procedure" became "system"
    main.set('Mosad', [['id', 'value'], ['name', 'Chabad of the Beaches'], ['color', '#4A0F2B']]);
    const r = await openWith(main);
    expect(r.status).toBe(200);
    expect(r.body.mosed).toMatchObject({ name: 'Chabad of the Beaches', color: '#4A0F2B' });
    expect(main.has('Mosad')).toBe(false);
    expect(main.get('Mosed')!.slice(0, 3)).toEqual([['id', 'value'], ['name', 'Chabad of the Beaches'], ['color', '#4A0F2B']]);
    expect(main.has('Procedures')).toBe(false);
    expect(main.get('Systems')).toHaveLength(2);
    expect([...main.keys()]).toEqual(expect.arrayContaining(['Definitions', 'Positions']));
  });
  it('takes a room full of answers with few requests, and waits when Google asks it to', async () => {
    const main = new Map<string, unknown[][]>(names(MAIN).map((k) => [k, [TABS[k].columns]]));
    const { call } = await openWith(main);
    const link = main.get('Mosed')!.find((r) => r[0] === 'setup_link')?.[1] as string | undefined;
    const done = await call('POST', '/bootstrap', { token: link || 'x', mosedName: 'X', name: 'Mendel', pin: '4821', starterSet: false });
    expect(done.status).toBe(200);
    const cookie = done.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    await call('GET', '/snapshot?fresh=1', undefined, cookie);
    const asked = vi.mocked(fetch), before = asked.mock.calls.length;
    const words = ['Warmth', 'Simcha', 'Trust', 'Unity', 'Focus'];
    for (let i = 0; i < 5; i++) expect((await call('POST', '/workshop/answers', { answers: words.slice(0, i + 1).map((w) => ({ card_id: `v:${w}`, question: 'pick', value: 'yes' })) }, cookie)).status).toBe(200);
    const seen = (await (await call('GET', '/snapshot', undefined, cookie)).json()) as any;
    expect(seen.workshop.answers).toHaveLength(5); // there at once, and each only once
    expect(asked.mock.calls.length - before).toBe(5); // five writes, and nothing read again
    expect(asked.mock.calls.some(([u]) => decodeURIComponent(String(u)).includes('WorkshopAnswers!A:E:append') || decodeURIComponent(String(u)).includes('WorkshopAnswers!A:E'))).toBe(true); // after the last row, never in between
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    asked.mockImplementationOnce(async () => new Response('slow down', { status: 429 }));
    const again = call('GET', '/snapshot?fresh=1', undefined, cookie);
    await vi.advanceTimersByTimeAsync(5000);
    expect((await again).status).toBe(200);
    vi.useRealTimers();
  });
  it('reads a date that was typed into the Sheet by hand', async () => {
    const main = new Map<string, unknown[][]>(names(MAIN).map((k) => [k, [TABS[k].columns]]));
    main.get('Calendar')!.push(['5787:q1_start', 5787, 'q1_start', 46538]);
    const { env } = await openWith(main);
    expect(await new SheetsStore(env).list('Calendar')).toEqual([{ id: '5787:q1_start', year: '5787', key: 'q1_start', date: '2027-05-31' }]);
  });
});
