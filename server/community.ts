// Community advancement. Directors see levels, touches, goals and notes. Everyone else sees names only, enough to log a touch.

import { bad } from './http';
import type { Row } from './schema';
import { freshNames } from './store';
import { addDays, type Ctx } from './work';

export const TOUCH_KINDS = ['Event', 'Call', 'Meeting', 'Visit', 'Class', 'Campaign', 'Message'];
const text = (v: unknown, max = 2000) => String(v ?? '').trim().slice(0, max);

/** The level a pattern of touches points to. It stops at Engaged: whether someone is Educated or an Ambassador is for a director to say. */
export function suggestLevel(dates: string[], today: string) {
  if (!dates.length) return 0;
  const year = dates.filter((d) => d > addDays(today, -365));
  const months = new Set(year.map((d) => d.slice(0, 7)));
  if (year.length >= 8 && months.size >= 5) return 3;
  return year.length >= 3 ? 2 : 1;
}

/** Monday to Sunday, the week a date falls in. */
export const weekOf = (d: string) => addDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));

export async function community(c: Ctx): Promise<unknown | null> {
  const { store, me, director, method, seg, body, today } = c;
  const [area, id] = seg;
  if (area !== 'community' && area !== 'touches') return null;
  const needDirector = () => { if (!director) throw bad('Only a director can change this.', 403); };
  await store.preload?.(['Community', 'Touches']);
  const week = weekOf(today);

  if (area === 'community' && method === 'GET') {
    const members = await store.list('Community'), touches = await store.list('Touches');
    const count = (from: string, to: string) => touches.filter((t) => t.date >= from && t.date < to).length;
    const base = { week, touches_this_week: count(week, addDays(week, 7)), touches_last_week: count(addDays(week, -7), week) };
    const inFocus = (m: Row) => m.focus_weeks.split(',').includes(week);
    if (!director) {
      return { ...base, members: members.map((m) => ({ id: m.id, name: m.name, focus: inFocus(m), touched: touches.some((t) => t.member_id === m.id && t.date >= week) })), touches: touches.filter((t) => t.logged_by === me.id && t.date >= week) };
    }
    const by = new Map<string, string[]>();
    for (const t of touches) by.set(t.member_id, [...(by.get(t.member_id) || []), t.date]);
    return { ...base, members: members.map((m) => ({ ...m, focus: inFocus(m), touched: (by.get(m.id) || []).some((d) => d >= week), suggested: suggestLevel(by.get(m.id) || [], today) })), touches };
  }

  if (area === 'touches') {
    if (method === 'POST') {
      const ids: string[] = [...new Set(Array.isArray(body.member_ids) ? body.member_ids.map(String) : [])];
      const members = await store.list('Community');
      if (!ids.length || ids.some((x) => !members.some((m) => m.id === x))) throw bad('Choose who you were in touch with.');
      if (!TOUCH_KINDS.includes(body.kind)) throw bad('Choose the kind of touch.');
      const date = /^\d{4}-\d{2}-\d{2}$/.test(body.date || '') && body.date <= today ? body.date : today;
      await store.insertMany('Touches', ids.map((member_id) => ({ member_id, date, kind: body.kind, item_id: text(body.item_id, 40), logged_by: me.id, synced: 'no' })));
      // The first touch is what begins the connection, so a lead moves up by itself.
      const begun = members.filter((m) => ids.includes(m.id) && (m.level === '0' || m.level === ''));
      if (begun.length) await store.updateMany('Community', begun.map((m) => ({ id: m.id, level: '1' })));
      return { ok: true };
    }
    if (method === 'DELETE' && id) {
      const t = (await store.list('Touches')).find((x) => x.id === id);
      if (!t) return { ok: true };
      if (!director && t.logged_by !== me.id) throw bad('Only the person who logged it or a director can remove a touch.', 403);
      await store.remove('Touches', id);
      return { ok: true };
    }
  }

  if (area === 'community') {
    needDirector();
    const fields = () => {
      const p: Row = {};
      if (body.name !== undefined) { p.name = text(body.name, 160); if (!p.name) throw bad('Enter a name.'); }
      if (body.contact !== undefined) p.contact = text(body.contact, 300);
      if (body.notes !== undefined) p.notes = text(body.notes, 4000);
      for (const k of ['level', 'goal_level'] as const) if (body[k] !== undefined) { if (!/^[0-5]?$/.test(String(body[k]))) throw bad('Choose a level.'); p[k] = String(body[k]); }
      if (body.goal_touches !== undefined) { if (!/^\d{0,4}$/.test(String(body.goal_touches))) throw bad('The number of touches must be a number.'); p.goal_touches = String(body.goal_touches); }
      if (Array.isArray(body.focus_weeks)) p.focus_weeks = body.focus_weeks.filter((w: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(w))).join(',');
      return p;
    };
    if (method === 'POST' && !id) {
      const names: string[] = Array.isArray(body.names) ? body.names.map((n: unknown) => text(n, 160)).filter(Boolean) : [];
      if (names.length) { // a pasted list; names already in the database are left alone
        const fresh = freshNames(names, (await store.list('Community')).map((m) => m.name)).slice(0, 1000);
        await store.insertMany('Community', fresh.map((name) => ({ name, level: '0' })));
        return { added: fresh.length };
      }
      if (!text(body.name)) throw bad('Enter a name.');
      return { row: await store.insert('Community', { level: '0', ...fields() }) };
    }
    // Spreads people across the coming weeks, so every weekly meeting has a few to focus on.
    if (method === 'POST' && id === 'spread') {
      const per = Math.min(30, Math.max(1, Math.round(Number(body.per_week)) || 5));
      const members = (await store.list('Community')).filter((m) => (body.only_goals ? m.goal_level || m.goal_touches : true)).sort((a, b) => a.name.localeCompare(b.name));
      if (!members.length) throw bad(body.only_goals ? 'Nobody has a goal yet.' : 'Add people first.');
      await store.updateMany('Community', members.map((m, i) => ({ id: m.id, focus_weeks: addDays(week, 7 * (1 + Math.floor(i / per))) })));
      return { weeks: Math.ceil(members.length / per) };
    }
    const m = (await store.list('Community')).find((x) => x.id === id);
    if (!m) throw bad('That person is no longer in the database.', 404);
    if (method === 'PATCH') return { row: await store.update('Community', m.id, fields()) };
    if (method === 'DELETE') {
      for (const t of await store.list('Touches')) if (t.member_id === m.id) await store.remove('Touches', t.id);
      await store.remove('Community', m.id);
      return { ok: true };
    }
  }
  return null;
}
