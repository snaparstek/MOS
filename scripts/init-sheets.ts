// Creates every tab and header row in the two Google Sheets. Safe to run again after the schema grows.
// Needs MAIN_SHEET_ID, COMMUNITY_SHEET_ID, GOOGLE_CLIENT_EMAIL and GOOGLE_PRIVATE_KEY in .dev.vars (see SETUP.md).
import { existsSync, readFileSync } from 'node:fs';
import { SheetsStore } from '../server/sheets';
import type { Env } from '../server/api';

const vars: Record<string, string> = {};
if (existsSync('.dev.vars')) {
  for (const line of readFileSync('.dev.vars', 'utf8').split('\n')) {
    const m = /^([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/.exec(line);
    if (m) vars[m[1]] = m[2];
  }
}
for (const k of ['MAIN_SHEET_ID', 'COMMUNITY_SHEET_ID', 'GOOGLE_CLIENT_EMAIL', 'GOOGLE_PRIVATE_KEY']) {
  if (!vars[k]) { console.error(`Missing ${k} in .dev.vars`); process.exit(1); }
}
await new SheetsStore(vars as unknown as Env).init();
console.log('Both Sheets now have every tab and header row.');
