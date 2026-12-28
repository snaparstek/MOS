// Cloudflare Pages Function: every /api/* request goes to the framework-free handler in /server.
import { handle } from '../../server/api';
import { SheetsStore } from '../../server/sheets';
import type { Env } from '../../server/api';

export const onRequest = async (ctx: { request: Request; env: Env }) => {
  const store = new SheetsStore(ctx.env);
  return handle(ctx.request, ctx.env, store);
};
