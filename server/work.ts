// Tasks, routines, meetings, issues, dreams, ratings and the annual lock. Everything the whole team writes, not only the directors.

import { bad } from './http';
import { yes, yn, type Row, type TabName } from './schema';
import { newId, type Store } from './store';
import { iso, quarterOn, quartersOf } from './calendar';
import { goalEligible } from './rules';

export interface Ctx {
  store: Store; me: Row; director: boolean; superDirector: boolean; people: Row[]; mosed: Record<string, string>;
  today: string; now: Date; method: string; seg: string[]; body: Record<string, any>;
  /** The civil date of a key date in a Mosed year. */
  civil(year: number, keyDate: string): string | null;
  calendar(year: number): Promise<Record<string, string>>;
}

export const addDays = (d: string, n: number) => iso(new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000));
const weekday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay();
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

/** The first weekly meeting on or after a date. */
export const meetingOnOrAfter = (from: string, day: number) => addDays(from, (day - weekday(from) + 7) % 7);
export const meetingDay = (mosed: Record<string, string>) => (/^[0-6]$/.test(mosed.meeting_day || '') ? Number(mosed.meeting_day) : 1);
/** "Next meeting" is 1, "in 2 weeks" is 2. In a meeting, the next one is the week after, even when this one is held early or late. */
export function comesBack(weeks: number, today: string, day: number, inMeeting: boolean) {
  return addDays(meetingOnOrAfter(addDays(today, inMeeting ? 4 : 1), day), 7 * (Math.max(1, weeks) - 1));
}
/** A meeting takes in what is due up to a few days later, since it may be held early. */
export const dueAt = (meetingDate: string) => addDays(meetingDate, 3);

export const PATTERNS = ['day', 'week', '2weeks', 'month', 'year'] as const;

/** The dates a steady routine falls on within a span of days. */
export function occurrences(pattern: string, start: string, from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (start && d < start) continue;
    const last = new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)), 0)).getUTCDate();
    if (pattern === 'day') out.push(d);
    else if (pattern === 'week' && weekday(d) === weekday(start || from)) out.push(d);
    else if (pattern === '2weeks' && daysBetween(start || from, d) % 14 === 0) out.push(d);
    else if (pattern === 'month' && Number(d.slice(8)) === Math.min(Number((start || from).slice(8)), last)) out.push(d);
    else if (pattern === 'year' && d.slice(5) === (start || from).slice(5)) out.push(d);
  }
  return out;
}

/** The items of today: next year's wait for their year, and last year's give way to their copies. */
export function liveItems(all: Row[], year: number, civil: Ctx['civil']) {
  const byId = new Map(all.map((i) => [i.id, i]));
  const replaced = new Set(all.filter((i) => i.copied_from && Number(i.year) <= year).map((i) => i.copied_from));
  const root = (i: Row) => { let at = i; for (let n = 0; n < 50 && at.copied_from && byId.has(at.copied_from); n++) at = byId.get(at.copied_from)!; return at.id; };
  const dated = (i: Row): Row => ({ ...i, root: root(i), key_date_civil: civil(Math.max(Number(i.year) || year, year), i.key_date) || '' });
  return {
    items: all.filter((i) => (Number(i.year) || year) <= year && !replaced.has(i.id) && !(yes(i.ends) && Number(i.year) < year)).map(dated),
    next: all.filter((i) => Number(i.year) === year + 1).map((i): Row => ({ ...dated(i), key_date_civil: civil(year + 1, i.key_date) || '' })),
    root: (id: string) => (byId.has(id) ? root(byId.get(id)!) : id),
  };
}

/** Everything about work that the page needs, trimmed to what this person may see. */
export async function workSnapshot(c: Pick<Ctx, 'store' | 'me' | 'director' | 'today'>, root: (id: string) => string) {
  const list = (t: TabName) => c.store.list(t);
  const recent = addDays(c.today, -21);
  const tasks = (await list('Tasks')).filter((t) => (!yes(t.personal) || t.owner_id === c.me.id) && (t.source !== 'daily' || t.day === c.today) && (!yes(t.done) || (t.done_at || t.created) >= recent));
  const ids = new Set(tasks.map((t) => t.id));
  const meetings = (await list('Meetings')).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
  const mids = new Set(meetings.map((m) => m.id));
  const issues = (await list('Issues')).filter((i) => yes(i.open) || i.created >= addDays(c.today, -120));
  return {
    tasks, subtasks: (await list('Subtasks')).filter((s) => ids.has(s.task_id)),
    templates: await list('TemplateTasks'), recurrences: await list('Recurrences'),
    meetings, checkins: (await list('CheckIns')).filter((x) => mids.has(x.meeting_id)),
    meeting_ratings: (await list('MeetingRatings')).filter((x) => mids.has(x.meeting_id)),
    issues, debriefs: await list('Debriefs'), dreams: await list('Dreams'),
    systems: (await list('Systems')).map((s) => ({ ...s, attached_root: s.attached_kind === 'item' ? root(s.attached_id) : s.attached_id })),
    ratings: (await list('FitRatings')).filter((r) => c.director || r.person_id === c.me.id).map((r) => ({ ...r, root: root(r.item_id) })),
    candidates: c.director ? await list('Candidates') : [],
    candidate_ratings: c.director ? (await list('CandidateRatings')).map((r) => ({ ...r, root: root(r.item_id) })) : [],
  };
}

const text = (v: unknown, max = 2000) => String(v ?? '').trim().slice(0, max);
const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export async function work(c: Ctx): Promise<unknown | null> {
  const { store, me, director, method, seg, body, today } = c;
  const [area, id, sub] = seg;
  const day = meetingDay(c.mosed);
  const needDirector = () => { if (!director) throw bad('Only a director can change this.', 403); };
  const get = async (tab: TabName, rowId: string, what: string) => { const r = (await store.list(tab)).find((x) => x.id === rowId); if (!r) throw bad(`That ${what} no longer exists.`, 404); return r; };
  const person = (pid: unknown) => { const p = c.people.find((x) => x.id === pid && yes(x.active)); if (!p) throw bad('Choose who owns this.'); return p.id; };
  const openMeeting = async (type?: string) => (await store.list('Meetings')).find((m) => !yes(m.closed) && (!type || m.type === type));
  const due = async () => (isDate(body.due) ? body.due as string : comesBack(Number(body.weeks) || 1, today, day, !!(await openMeeting())));
  const itemOk = async (itemId: unknown) => { if (itemId && !(await store.list('Items')).some((i) => i.id === itemId)) throw bad('That item no longer exists.'); return text(itemId); };

  // ---- Tasks ----
  if (area === 'tasks') {
    if (method === 'POST' && !id) {
      const title = text(body.title, 300);
      if (!title) throw bad('Write what needs to be done.');
      const personal = body.personal === true;
      const row = await store.insert('Tasks', {
        title, item_id: await itemOk(body.item_id), owner_id: personal ? me.id : body.owner_id ? person(body.owner_id) : '', source: text(body.source, 20) || (personal ? 'personal' : 'team'),
        due_meeting: personal ? '' : await due(), start: isDate(body.start) ? body.start : '', done: 'no', times_missed: '0', personal: yn(personal),
        day: isDate(body.day) ? body.day : '', accepted: yn(personal), created: today,
      });
      return { row };
    }
    const task = await get('Tasks', id, 'task');
    if (yes(task.personal) && task.owner_id !== me.id) throw bad('That task no longer exists.', 404);
    const mine = task.owner_id === me.id;
    if (method === 'PATCH') {
      const p: Row = {};
      if (body.title !== undefined) { p.title = text(body.title, 300); if (!p.title) throw bad('Write what needs to be done.'); }
      if (body.owner_id !== undefined && !yes(task.personal)) p.owner_id = person(body.owner_id);
      if (body.item_id !== undefined) p.item_id = await itemOk(body.item_id);
      if (body.weeks !== undefined || body.due !== undefined) p.due_meeting = await due();
      if (body.start !== undefined) p.start = isDate(body.start) ? body.start : '';
      if (body.day !== undefined) p.day = isDate(body.day) ? body.day : '';
      if (typeof body.accepted === 'boolean') { if (!mine) throw bad('Only the owner accepts a task.', 403); p.accepted = yn(body.accepted); }
      if (typeof body.done === 'boolean') { p.done = yn(body.done); p.done_at = body.done ? today : ''; }
      return { row: await store.update('Tasks', task.id, p) };
    }
    // Not done at its meeting: it comes back next week, and after three times the app asks to talk about it.
    if (method === 'POST' && sub === 'missed') return { row: (await rollOver(c, [task], day))[0] };
    if (method === 'POST' && sub === 'split') {
      const parts = (Array.isArray(body.parts) ? body.parts : []).map((x: any) => ({ title: text(x.title, 300), owner_id: x.owner_id })).filter((x: any) => x.title);
      if (parts.length < 2) throw bad('Split a task into at least two.');
      await store.insertMany('Tasks', parts.map((x: any) => ({ ...task, id: '', title: x.title, owner_id: person(x.owner_id || task.owner_id), times_missed: '0', accepted: 'no', created: today })));
      await store.remove('Tasks', task.id);
      return { ok: true };
    }
    if (method === 'POST' && sub === 'subtasks') {
      if (!text(body.title)) throw bad('Write what this part is.');
      return { row: await store.insert('Subtasks', { task_id: task.id, title: text(body.title, 300), time_frame: text(body.time_frame, 60), done: 'no' }) };
    }
    if (method === 'DELETE') {
      if (!director && !mine) throw bad('Only its owner or a director can delete a task.', 403);
      for (const s of await store.list('Subtasks')) if (s.task_id === task.id) await store.remove('Subtasks', s.id);
      await store.remove('Tasks', task.id);
      return { ok: true };
    }
  }
  if (area === 'subtasks' && id) {
    const s = await get('Subtasks', id, 'subtask');
    if (method === 'DELETE') { await store.remove('Subtasks', s.id); return { ok: true }; }
    if (method === 'PATCH') return { row: await store.update('Subtasks', s.id, { ...(body.title !== undefined ? { title: text(body.title, 300) } : {}), ...(body.time_frame !== undefined ? { time_frame: text(body.time_frame, 60) } : {}), ...(typeof body.done === 'boolean' ? { done: yn(body.done) } : {}) }) };
  }

  // ---- Routines: on a steady rhythm, or timed from the item's key date ----
  if (area === 'routines') {
    const save = async () => {
      const title = text(body.title, 300);
      if (!title) throw bad('Write what needs to be done.');
      const item_id = await itemOk(body.item_id);
      if (!item_id) throw bad('Choose the item this routine belongs to.');
      return { title, item_id };
    };
    if (method === 'POST' && !id) {
      const base = await save();
      if (body.pattern) {
        if (!PATTERNS.includes(body.pattern)) throw bad('Choose how often it comes back.');
        return { row: await store.insert('Recurrences', { ...base, pattern: body.pattern, calendar: isDate(body.start) ? body.start : today, owner_id: body.owner_id ? person(body.owner_id) : '' }) };
      }
      return { row: await store.insert('TemplateTasks', { ...base, usual_owner_id: body.owner_id ? person(body.owner_id) : '', offset_days: String(Math.round(Number(body.offset_days) || 0)) }) };
    }
    const steady = (await store.list('Recurrences')).find((r) => r.id === id);
    const tab: TabName = steady ? 'Recurrences' : 'TemplateTasks';
    const row = steady || (await get('TemplateTasks', id, 'routine'));
    if (method === 'DELETE') { await store.remove(tab, row.id); return { ok: true }; }
    // A daily routine is ticked off for today only.
    if (method === 'POST' && sub === 'today') {
      const had = (await store.list('Tasks')).find((t) => t.routine_id === row.id && t.day === today && t.source === 'daily');
      if (body.done === true && !had) await store.insert('Tasks', { title: row.title, item_id: row.item_id, owner_id: me.id, source: 'daily', done: 'yes', done_at: today, day: today, personal: 'no', created: today, routine_id: row.id, times_missed: '0' });
      if (body.done === false && had) await store.remove('Tasks', had.id);
      return { ok: true };
    }
    if (method === 'PATCH') {
      const p: Row = {};
      if (body.title !== undefined) p.title = text(body.title, 300);
      if (body.owner_id !== undefined) p[steady ? 'owner_id' : 'usual_owner_id'] = body.owner_id ? person(body.owner_id) : '';
      if (body.offset_days !== undefined && !steady) p.offset_days = String(Math.round(Number(body.offset_days) || 0));
      if (steady && PATTERNS.includes(body.pattern)) p.pattern = body.pattern;
      if (steady && isDate(body.start)) p.calendar = body.start;
      return { row: await store.update(tab, row.id, p) };
    }
  }

  // ---- Meetings ----
  if (area === 'meetings') {
    if (method === 'POST' && !id) {
      const type = body.type;
      if (!['weekly', 'quarterly', 'summit'].includes(type)) throw bad('Choose which meeting to start.');
      if (type !== 'weekly') needDirector();
      const running = await openMeeting(type);
      if (running) return { row: running };
      const q = quarterOn(today);
      const row = await store.insert('Meetings', { type, date: today, year: String(q.year), quarter: String(q.quarter), leader_id: me.id, step: '1', closed: 'no', started_at: String(c.now.getTime()) });
      if (type === 'weekly') await bringRoutines(c, day);
      if (type === 'quarterly') await raiseOffTrack(c, q.year, q.quarter);
      return { row };
    }
    const m = await get('Meetings', id, 'meeting');
    const leads = director || m.leader_id === me.id;
    if (method === 'PATCH') {
      if (!leads) throw bad('Only the person leading the meeting can do this.', 403);
      const p: Row = {};
      if (body.step !== undefined) p.step = String(Math.min(8, Math.max(1, Math.round(Number(body.step)) || 1)));
      if (body.leader_id !== undefined) p.leader_id = person(body.leader_id);
      return { row: await store.update('Meetings', m.id, p) };
    }
    if (method === 'DELETE') {
      if (!leads) throw bad('Only the person leading the meeting can do this.', 403);
      if (yes(m.closed)) throw bad('That meeting is already on record.');
      for (const x of await store.list('CheckIns')) if (x.meeting_id === m.id) await store.remove('CheckIns', x.id);
      await store.remove('Meetings', m.id);
      return { ok: true };
    }
    if (method === 'POST' && sub === 'checkin') {
      if (yes(m.closed)) throw bad('This meeting has ended.');
      const holder = new Map((await store.list('Roles')).map((r) => [r.id, r.holder_id]));
      const items = await store.list('Items'), had = (await store.list('CheckIns')).filter((x) => x.meeting_id === m.id);
      const add: Row[] = [], change: Array<{ id: string } & Row> = [];
      for (const [itemId, status] of Object.entries((body.answers || {}) as Record<string, string>)) {
        const item = items.find((i) => i.id === itemId);
        if (!item) throw bad('That item no longer exists.', 404);
        if (!['on', 'off'].includes(status)) throw bad('Answer on track or off track.');
        const owner = holder.get(item.role_id) || '';
        if (owner !== me.id && !leads) throw bad('Only the owner of an item can answer for it.', 403);
        const old = had.find((x) => x.item_id === itemId);
        if (old) change.push({ id: old.id, status }); else add.push({ meeting_id: m.id, item_id: itemId, owner_id: owner, status });
      }
      await store.insertMany('CheckIns', add);
      if (change.length) await store.updateMany('CheckIns', change);
      return { ok: true };
    }
    if (method === 'POST' && sub === 'rate') {
      const rating = Math.round(Number(body.rating));
      if (!(rating >= 1 && rating <= 10)) throw bad('Rate the meeting from 1 to 10.');
      const old = (await store.list('MeetingRatings')).find((x) => x.meeting_id === m.id && x.person_id === me.id);
      if (old) await store.update('MeetingRatings', old.id, { rating: String(rating) }); else await store.insert('MeetingRatings', { meeting_id: m.id, person_id: me.id, rating: String(rating) });
      return { ok: true };
    }
    if (method === 'POST' && sub === 'close') {
      if (!leads) throw bad('Only the person leading the meeting can close it.', 403);
      if (m.type === 'weekly') {
        const left = (await store.list('Tasks')).filter((t) => !yes(t.done) && !yes(t.personal) && t.due_meeting && t.due_meeting <= dueAt(m.date) && (!t.start || t.start <= m.date));
        if (left.length) await rollOver(c, left, day);
      }
      return { row: await store.update('Meetings', m.id, { closed: 'yes' }) };
    }
  }

  // ---- Issues ----
  if (area === 'issues') {
    if (method === 'POST' && !id) {
      if (!text(body.text)) throw bad('Write the issue.');
      const kind = ['issue', 'feedback', 'template'].includes(body.kind) ? body.kind : 'issue';
      const item_id = await itemOk(body.item_id);
      if (kind !== 'issue' && !item_id) throw bad('Choose the item this is about.');
      return { row: await store.insert('Issues', { raised_by: me.id, kind, text: text(body.text, 500), rank: String((await store.list('Issues')).filter((i) => yes(i.open)).length + 1), stage: '', open: 'yes', created: today, item_id }) };
    }
    if (method === 'PUT' && id === 'rank') {
      const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
      await store.updateMany('Issues', ids.map((x, i) => ({ id: x, rank: String(i + 1) })));
      return { ok: true };
    }
    const issue = await get('Issues', id, 'issue');
    if (method === 'PATCH') {
      const p: Row = {};
      for (const k of ['text', 'problem', 'ideas'] as const) if (body[k] !== undefined) p[k] = text(body[k]);
      if (p.text === '') throw bad('Write the issue.');
      if (typeof body.open === 'boolean') { p.open = yn(body.open); p.meeting_id = body.open ? '' : (await openMeeting())?.id || ''; }
      return { row: await store.update('Issues', issue.id, p) };
    }
    if (method === 'DELETE') {
      if (!director && issue.raised_by !== me.id) throw bad('Only the person who raised it or a director can delete an issue.', 403);
      await store.remove('Issues', issue.id);
      return { ok: true };
    }
  }

  if (area === 'debriefs' && method === 'POST') {
    const item_id = await itemOk(body.item_id);
    if (!item_id) throw bad('Choose the item.');
    const p = { item_id, worked: text(body.worked), change: text(body.change) };
    const old = (await store.list('Debriefs')).find((d) => d.item_id === item_id);
    if (old) await store.update('Debriefs', old.id, p); else await store.insert('Debriefs', p);
    return { ok: true };
  }

  // ---- Dream board ----
  if (area === 'dreams') {
    const place = () => {
      const p: Row = {};
      if (body.text !== undefined) { p.text = text(body.text, 400); if (!p.text) throw bad('Write the dream.'); }
      if (body.target_year !== undefined) p.target_year = text(body.target_year, 20);
      for (const [k, lo, hi] of [['importance', 1, 3], ['size', 1, 3], ['x', 0, 4000], ['y', 0, 4000]] as const) if (body[k] !== undefined) p[k] = String(Math.min(hi, Math.max(lo, Math.round(Number(body[k]) || 0))));
      if (Array.isArray(body.links)) p.links = body.links.map(String).slice(0, 30).join(',');
      return p;
    };
    if (method === 'POST' && !id) { if (!text(body.text)) throw bad('Write the dream.'); return { row: await store.insert('Dreams', { importance: '2', size: '2', x: '40', y: '40', ...place() }) }; }
    const dream = await get('Dreams', id, 'dream');
    if (method === 'PATCH') return { row: await store.update('Dreams', dream.id, place()) };
    if (method === 'DELETE') {
      const linked = (await store.list('Dreams')).filter((d) => d.links.split(',').includes(dream.id));
      if (linked.length) await store.updateMany('Dreams', linked.map((d) => ({ id: d.id, links: d.links.split(',').filter((x) => x !== dream.id).join(',') })));
      await store.remove('Dreams', dream.id);
      return { ok: true };
    }
    // Onto the 10-year plan, or straight into an item.
    if (method === 'POST' && sub === 'promote') {
      needDirector();
      if (body.to === 'plan') await store.insert('Plans', { horizon: '10', text: dream.text, year_added: String(quarterOn(today).year) });
      return { row: await store.update('Dreams', dream.id, { promoted_item: text(body.item_id) || 'plan' }) };
    }
  }

  // ---- Alignment ----
  if (area === 'ratings' && id && method === 'PUT') {
    const item = await get('Items', id, 'item');
    const step = (v: unknown) => { const n = Math.round(Number(v)); if (!(n >= 0 && n <= 50 && n % 10 === 0)) throw bad('Choose a step on both scales.'); return n; };
    const passion = step(body.passion), competence = step(body.competence);
    const zone = passion >= 30 ? (competence >= 30 ? 'Aligned' : 'Passion') : competence >= 30 ? 'Competence' : 'Misaligned';
    const scores = { zone, passion: String(passion), competence: String(competence) };
    if (body.candidate_id) {
      needDirector();
      await get('Candidates', body.candidate_id, 'candidate');
      const old = (await store.list('CandidateRatings')).find((r) => r.item_id === item.id && r.candidate_id === body.candidate_id);
      if (old) await store.update('CandidateRatings', old.id, scores); else await store.insert('CandidateRatings', { candidate_id: body.candidate_id, item_id: item.id, ...scores });
      return { ok: true };
    }
    const old = (await store.list('FitRatings')).find((r) => r.item_id === item.id && r.person_id === me.id);
    if (old) await store.update('FitRatings', old.id, scores); else await store.insert('FitRatings', { person_id: me.id, item_id: item.id, ...scores });
    return { ok: true };
  }
  if (area === 'candidates') {
    needDirector();
    const fields = async () => {
      const p: Row = {};
      if (body.name !== undefined) { p.name = text(body.name, 120); if (!p.name) throw bad('A candidate needs a name.'); }
      if (body.role_id !== undefined) p.role_id = body.role_id ? (await get('Roles', body.role_id, 'role')).id : '';
      if (body.value_scores !== undefined) p.value_scores = JSON.stringify(Object.fromEntries(Object.entries(body.value_scores as Record<string, unknown>).filter(([, v]) => [1, 2, 3].includes(Number(v))).map(([k, v]) => [k, Number(v)])));
      return p;
    };
    if (method === 'POST' && !id) { if (!text(body.name)) throw bad('A candidate needs a name.'); return { row: await store.insert('Candidates', await fields()) }; }
    const cand = await get('Candidates', id, 'candidate');
    if (method === 'PATCH') return { row: await store.update('Candidates', cand.id, await fields()) };
    if (method === 'DELETE') {
      for (const r of await store.list('CandidateRatings')) if (r.candidate_id === cand.id) await store.remove('CandidateRatings', r.id);
      await store.remove('Candidates', cand.id);
      return { ok: true };
    }
  }

  // ---- The year ahead ----
  if (area === 'calendar' && method === 'PUT') {
    needDirector();
    const year = Number(id);
    if (!(year > 5780 && year < 5900)) throw bad('No such year.');
    const rows = await store.list('Calendar');
    for (const [key, date] of Object.entries((body.dates || {}) as Record<string, string>)) {
      if (!/^(q[1-4]_(start|meeting)|summit|next_q1_start)$/.test(key) || !(date === '' || isDate(date))) throw bad('Enter a date.');
      const rowId = `${year}:${key}`, had = rows.some((r) => r.id === rowId);
      if (!date) { if (had) await store.remove('Calendar', rowId); } else if (had) await store.update('Calendar', rowId, { date }); else await store.insert('Calendar', { id: rowId, year: String(year), key, date });
    }
    const starts = quartersOf(year, await c.calendar(year)).map((q) => q.start);
    if (starts.some((s, i) => i > 0 && s <= starts[i - 1])) throw bad('Each quarter has to open after the one before it.');
    return { ok: true };
  }
  /** Locks next year's calendar: every annual item that stays is copied into the new year, with its routines. */
  if (area === 'summit' && id === 'lock' && method === 'POST') {
    needDirector();
    const year = quarterOn(today).year, next = year + 1;
    const all = await store.list('Items');
    const { items } = liveItems(all, year, c.civil);
    const off = new Set<string>(Array.isArray(body.off) ? body.off : []);
    const copied = new Set(all.filter((i) => Number(i.year) === next).map((i) => i.copied_from));
    const quarters = quartersOf(next, await c.calendar(next));
    const stay = items.filter((i) => i.rhythm === 'Annual' && !off.has(i.id) && !copied.has(i.id));
    const ids = new Map<string, string>(stay.map((i) => [i.id, newId()]));
    await store.insertMany('Items', stay.map((i) => {
      const civil = c.civil(next, i.key_date), live = civil && quarters.find((q) => q.start <= civil && civil <= q.end)?.quarter;
      // An English date is moved a year on, to be checked; a Hebrew one finds its own place.
      const key_date = /^\d{4}-/.test(i.key_date) ? `${Number(i.key_date.slice(0, 4)) + 1}${i.key_date.slice(4)}` : i.key_date;
      return { ...i, id: ids.get(i.id)!, year: String(next), copied_from: i.id, key_date, live_quarter: String(live || i.live_quarter || ''), ends: '' };
    }));
    await store.insertMany('TemplateTasks', (await store.list('TemplateTasks')).filter((t) => ids.has(t.item_id)).map((t) => ({ ...t, id: '', item_id: ids.get(t.item_id)! })));
    await store.insertMany('Recurrences', (await store.list('Recurrences')).filter((t) => ids.has(t.item_id)).map((t) => ({ ...t, id: '', item_id: ids.get(t.item_id)! })));
    const marks = items.filter((i) => i.rhythm === 'Annual' && yes(i.ends) !== off.has(i.id)).map((i) => ({ id: i.id, ends: yn(off.has(i.id)) }));
    if (marks.length) await store.updateMany('Items', marks);
    return { copied: stay.length, year: next };
  }
  return null;
}

/** Moves unfinished tasks to the next meeting and counts the miss. The third miss puts the task on the issues list. */
async function rollOver(c: Ctx, tasks: Row[], day: number) {
  const due_meeting = comesBack(1, c.today, day, true);
  const next = tasks.map((t) => ({ ...t, due_meeting, times_missed: String(Number(t.times_missed || 0) + 1), accepted: 'no' }) as unknown as { id: string } & Row);
  await c.store.updateMany('Tasks', next);
  const issues = await c.store.list('Issues');
  const late = next.filter((t) => Number(t.times_missed) >= 3 && !issues.some((i) => i.task_id === t.id && yes(i.open)));
  const open = issues.filter((i) => yes(i.open)).length;
  await c.store.insertMany('Issues', late.map((t, i) => ({ raised_by: '', kind: 'issue', text: `“${t.title}” has been missed ${t.times_missed} times`, rank: String(open + i + 1), stage: '', open: 'yes', created: c.today, item_id: t.item_id, task_id: t.id })));
  return next;
}

/** Turns the routines that fall due this week into tasks, once each. */
export async function bringRoutines(c: Ctx, day: number) {
  const { store, today } = c;
  const until = addDays(today, 6), year = quarterOn(today).year;
  const { items } = liveItems(await store.list('Items'), year, c.civil);
  const live = new Map(items.filter((i) => yes(i.active)).map((i) => [i.id, i]));
  const holder = new Map((await store.list('Roles')).map((r) => [r.id, r.holder_id]));
  const had = new Set((await store.list('Tasks')).filter((t) => t.routine_id).map((t) => `${t.routine_id}|${t.start}`));
  const previous = (await store.list('Meetings')).filter((m) => m.type === 'weekly' && yes(m.closed)).map((m) => m.date).sort().pop();
  // What fell between the last meeting's week and this one is still brought up, up to two weeks back.
  const since = previous && previous < today ? [addDays(previous, 7), addDays(today, -14)].sort().pop()! : today;
  const from = since < today ? since : today;
  const add: Row[] = [];
  const bring = (r: Row, owner: string, on: string) => {
    const item = live.get(r.item_id);
    if (!item || had.has(`${r.id}|${on}`)) return;
    add.push({ title: r.title, item_id: item.id, owner_id: owner || holder.get(item.role_id) || '', source: 'system', due_meeting: comesBack(1, today, day, true), start: on, done: 'no', times_missed: '0', personal: 'no', accepted: 'no', created: today, routine_id: r.id });
  };
  for (const r of await store.list('Recurrences')) if (r.pattern !== 'day') for (const d of occurrences(r.pattern, r.calendar, from, until)) bring(r, r.owner_id, d);
  for (const r of await store.list('TemplateTasks')) {
    const key = live.get(r.item_id)?.key_date_civil;
    if (!key) continue;
    const on = addDays(key, Number(r.offset_days) || 0);
    if (on >= from && on <= until) bring(r, r.usual_owner_id, on);
  }
  await store.insertMany('Tasks', add);
  return add.length;
}

/** An item still off track when its quarter ended is put on the issues list as the quarterly meeting opens. */
async function raiseOffTrack(c: Ctx, year: number, quarter: number) {
  const past = quarter === 1 ? { y: year - 1, q: 4 } : { y: year, q: quarter - 1 };
  const meetings = (await c.store.list('Meetings')).filter((m) => m.type === 'weekly' && yes(m.closed) && m.year === String(past.y) && m.quarter === String(past.q)).sort((a, b) => a.date.localeCompare(b.date));
  const last = new Map<string, string>();
  const checkins = await c.store.list('CheckIns');
  for (const m of meetings) for (const x of checkins) if (x.meeting_id === m.id) last.set(x.item_id, x.status);
  const items = await c.store.list('Items'), issues = (await c.store.list('Issues')).filter((i) => yes(i.open));
  const off = items.filter((i) => last.get(i.id) === 'off' && goalEligible(i) && !issues.some((x) => x.item_id === i.id && !x.raised_by && !x.task_id));
  await c.store.insertMany('Issues', off.map((i, n) => ({ raised_by: '', kind: 'issue', text: `${i.name} stayed off track to the end of Quarter ${past.q}`, rank: String(issues.length + n + 1), stage: '', open: 'yes', created: c.today, item_id: i.id })));
}

