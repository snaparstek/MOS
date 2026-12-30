import { afterEach, describe, expect, it, vi } from 'vitest';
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
    if (rest === '/values:batchUpdate') {
      for (const d of body.data) tabs.get(d.range.split('!')[0])![0] = d.values[0];
      return reply({});
    }
    const range = decodeURIComponent(rest.replace('/values/', ''));
    const rows = tabs.get(range.split('!')[0]);
    if (!rows) return reply({ error: { message: `Unable to parse range: ${range}` } }, 400);
    return reply({ values: rows.slice(1) });
  });
}

async function openWith(main: Map<string, unknown[][]>) {
  const { privateKey } = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey('pkcs8', privateKey) as ArrayBuffer).toString('base64')}\n-----END PRIVATE KEY-----`;
  const env: Env = { MAIN_SHEET_ID: 'main', COMMUNITY_SHEET_ID: 'community', GOOGLE_CLIENT_EMAIL: 'x@test', GOOGLE_PRIVATE_KEY: pem, SESSION_SECRET: 's', SETUP_TOKEN: 't' };
  const names = (s: string) => (Object.keys(TABS) as TabName[]).filter((k) => TABS[k].sheet === s);
  const community = new Map<string, unknown[][]>(names(COMMUNITY).map((k) => [k, [TABS[k].columns]]));
  vi.stubGlobal('fetch', fakeGoogle({ main, community }));
  const res = await handle(new Request('https://mos.test/api/status'), env, new SheetsStore(env));
  return { status: res.status, body: (await res.json()) as any, main, names };
}

afterEach(() => vi.unstubAllGlobals());

describe('the Google Sheet', () => {
  it('gets its tabs the first time it is opened', async () => {
    const r = await openWith(new Map([['Sheet1', []]]));
    expect(r.status).toBe(200);
    expect(r.body.needsSetup).toBe(true);
    expect([...r.main.keys()]).toEqual(expect.arrayContaining(r.names(MAIN)));
  });

  it('has its old "Mosad" tab renamed to "Mosed", with nothing lost', async () => {
    const main = new Map<string, unknown[][]>((Object.keys(TABS) as TabName[]).filter((k) => TABS[k].sheet === MAIN && !['Mosed', 'Systems', 'Definitions', 'Positions'].includes(k)).map((k) => [k, [TABS[k].columns]]));
    main.set('Procedures', [['id', 'title'], ['p1', 'Opening the shul']]); // from before "procedure" became "system"
    main.set('Mosad', [['id', 'value'], ['name', 'Chabad of the Beaches'], ['color', '#4A0F2B']]);
    const r = await openWith(main);
    expect(r.status).toBe(200);
    expect(r.body.mosed).toMatchObject({ name: 'Chabad of the Beaches', color: '#4A0F2B' });
    expect(main.has('Mosad')).toBe(false);
    expect(main.get('Mosed')).toHaveLength(3);
    expect(main.has('Procedures')).toBe(false);
    expect(main.get('Systems')).toHaveLength(2);
    expect([...main.keys()]).toEqual(expect.arrayContaining(['Definitions', 'Positions']));
  });
});
