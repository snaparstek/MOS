// Local API for development: the same handler Cloudflare runs, on http://localhost:8788.
// With no Google settings it keeps everything in memory, so nothing real is touched.
// To develop against real Sheets, put the settings from SETUP.md in a .dev.vars file.
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { handle, type Env } from '../server/api';
import { MemoryStore } from '../server/store';
import { SheetsStore } from '../server/sheets';

const vars: Record<string, string> = {};
if (existsSync('.dev.vars')) {
  for (const line of readFileSync('.dev.vars', 'utf8').split('\n')) {
    const m = /^([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/.exec(line);
    if (m) vars[m[1]] = m[2];
  }
}
const env = { SESSION_SECRET: 'local-development-only', SETUP_TOKEN: 'local', ...vars } as Env;
const memory = new MemoryStore();
const useSheets = !!(env.MAIN_SHEET_ID && env.GOOGLE_CLIENT_EMAIL);
const port = Number(process.env.PORT || 8788);

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  const request = new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method || 'GET') ? undefined : Buffer.concat(chunks),
  });
  const response = await handle(request, env, useSheets ? new SheetsStore(env) : memory);
  res.statusCode = response.status;
  response.headers.forEach((v, k) => { if (k !== 'set-cookie') res.setHeader(k, v); });
  res.setHeader('set-cookie', response.headers.getSetCookie());
  res.end(await response.text());
}).listen(port, () => console.log(`MOS API on http://localhost:${port} (${useSheets ? 'Google Sheets' : 'in memory'}). Setup link: http://localhost:5173/#/setup/${env.SETUP_TOKEN}`));
