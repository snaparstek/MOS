// The workshop: a Mosed is set up here, and its team learns the definitions on its own work. The super director runs it and decides how it goes.

import { bad } from './http';
import { ITEM_TYPES, RHYTHMS, yes, yn, type Row } from './schema';
import { freshNames, newId, type Store } from './store';
import { quarterOn, quartersOf } from './calendar';
import { STEPS } from './workshop-steps';
import { STARTER } from './starter';
import { comesBack, liveItems, meetingDay, type Ctx } from './work';

const text = (v: unknown, max = 600) => String(v ?? '').trim().slice(0, max);
const LISTS = ['thing', 'date', 'person', 'job'];
const COLORS = ['#2447C9', '#0B7285', '#B45309', '#6D3FB0', '#4A5464', '#14613A', '#8A1F3D', '#1F6F78', '#9A3412', '#3F3D9E', '#7A5C00'];

/** The steps as this Mosed has them, in order. */
export async function stepsOf(store: Store) {
  const own = new Map((await store.list('WorkshopSteps')).map((r) => [r.id, r]));
  const all = STEPS.map((s, i) => {
    const r = own.get(s.id);
    own.delete(s.id);
    return { ...s, title: r?.title || s.title, text: r?.text || s.text, minutes: Number(r?.minutes || s.minutes), examples: r?.examples || s.examples, order: Number(r?.order || (i + 1) * 10), on: r ? r.on !== 'no' : true, own: false, changed: !!r };
  });
  for (const r of own.values()) all.push({ id: r.id, kind: 'talk', title: r.title, text: r.text, minutes: Number(r.minutes) || 10, examples: r.examples, order: Number(r.order) || 999, on: r.on !== 'no', own: true, changed: true });
  return all.sort((a, b) => a.order - b.order);
}

const stateOf = async (store: Store) => Object.fromEntries((await store.list('Workshop')).map((r) => [r.id, r.value])) as Record<string, string>;

export async function workshopSnapshot(store: Store, me: Row, director: boolean, civil: (key: string) => string | null, quarters: Array<{ quarter: number; start: string; end: string }>) {
  const state = await stateOf(store), steps = await stepsOf(store);
  const open = state.reveal === 'yes' || state.status === 'done' || steps.find((s) => s.id === state.step)?.kind === 'agreed';
  const when = (c: Row): Row => { const on = c.date ? civil(c.date) || '' : ''; return { ...c, civil: on, quarter: String(quarters.find((q) => q.start <= on && on <= q.end)?.quarter || '') }; };
  return {
    steps, state,
    cards: (await store.list('WorkshopCards')).map((c) => when(director ? c : { ...c, level: '' })),
    // Until the answers are shown, everyone sees who has answered but not what.
    answers: (await store.list('WorkshopAnswers')).map((a) => (open || a.person_id === me.id || a.question === 'talk' ? a : { ...a, value: '' })),
  };
}

export async function workshop(c: Ctx): Promise<unknown | null> {
  const { store, me, director, superDirector, method, seg, body, today } = c;
  if (seg[0] !== 'workshop') return null;
  const [, area, id] = seg;
  const needSuper = () => { if (!superDirector) throw bad('Only the super director runs the workshop.', 403); };
  const setState = async (patch: Record<string, string>) => {
    const had = await store.list('Workshop');
    for (const [k, value] of Object.entries(patch)) {
      const old = had.find((r) => r.id === k);
      if (!old) await store.insert('Workshop', { id: k, value }); else if (old.value !== value) await store.update('Workshop', k, { value });
    }
  };

  if (area === 'state' && method === 'PUT') {
    needSuper();
    const p: Record<string, string> = {};
    if (['running', 'paused', 'done'].includes(body.status)) { p.status = body.status; if (body.status === 'running' && !(await stateOf(store)).started) p.started = today; if (body.status === 'done') p.finished = today; }
    if (typeof body.step === 'string') { if (!(await stepsOf(store)).some((s) => s.id === body.step)) throw bad('No such step.'); p.step = body.step; p.card = ''; p.reveal = 'no'; p.step_at = String(c.now.getTime()); }
    if (typeof body.card === 'string') { p.card = body.card; p.reveal = 'no'; }
    if (typeof body.reveal === 'boolean') p.reveal = yn(body.reveal);
    await setState(p);
    return { ok: true };
  }

  if (area === 'steps') {
    needSuper();
    const steps = await stepsOf(store);
    if (method === 'PUT' && id === 'order') {
      const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
      if (ids.length !== steps.length || steps.some((s) => !ids.includes(s.id))) throw bad('The steps have changed. Try again.', 409);
      await saveSteps(store, ids.map((x, i) => ({ id: x, order: String((i + 1) * 10) })));
      return { ok: true };
    }
    const fields = () => {
      const p: Row = {};
      if (body.title !== undefined) { p.title = text(body.title, 80); if (!p.title) throw bad('A step needs a name.'); }
      if (body.text !== undefined) p.text = text(body.text, 1200);
      if (body.examples !== undefined) p.examples = text(body.examples, 2000);
      if (body.minutes !== undefined) { const n = Math.round(Number(body.minutes)); if (!(n >= 1 && n <= 180)) throw bad('Give the step between 1 and 180 minutes.'); p.minutes = String(n); }
      if (typeof body.on === 'boolean') p.on = yn(body.on);
      return p;
    };
    if (method === 'POST' && !id) {
      if (!text(body.title)) throw bad('A step needs a name.');
      return { row: await store.insert('WorkshopSteps', { kind: 'talk', minutes: '10', on: 'yes', order: String((steps.length ? steps[steps.length - 1].order : 0) - 5), ...fields() }) };
    }
    if (!steps.some((s) => s.id === id)) throw bad('No such step.', 404);
    if (method === 'PATCH') { await saveSteps(store, [{ id, ...fields() }]); return { ok: true }; }
    // A step of your own goes away; a step MOS comes with goes back to how it was.
    if (method === 'DELETE') { await store.remove('WorkshopSteps', id); return { ok: true }; }
  }

  if (area === 'cards') {
    if (method === 'POST' && !id) {
      const lines = (Array.isArray(body.texts) ? body.texts : [body.text]).map((t: unknown) => text(t, 200)).filter(Boolean);
      const list = text(body.list, 40);
      if (!lines.length) throw bad('Write something first.');
      if (!LISTS.includes(list)) throw bad('No such list.');
      const fresh = freshNames(lines, (await store.list('WorkshopCards')).filter((x) => x.list === list).map((x) => x.text)).slice(0, 200);
      await store.insertMany('WorkshopCards', fresh.map((l: string) => ({ list, text: l, by: me.id, created: today, date: list === 'date' ? text(body.date, 30) : '', card_id: list === 'job' ? text(body.card_id, 40) : '', ...(list === 'date' ? { type: 'Project', rhythm: 'Annual' } : {}) })));
      return { added: fresh.length };
    }
    const cards = await store.list('WorkshopCards');
    const card = cards.find((x) => x.id === id);
    if (!card) throw bad('That is no longer on the list.', 404);
    if (method === 'DELETE') {
      if (!superDirector && card.by !== me.id) throw bad('Only the person who added it can take it off.', 403);
      for (const a of await store.list('WorkshopAnswers')) if (a.card_id === card.id) await store.remove('WorkshopAnswers', a.id);
      await store.remove('WorkshopCards', card.id);
      return { ok: true };
    }
    if (method === 'PATCH') {
      const p: Row = {};
      if (body.text !== undefined) { if (!superDirector && card.by !== me.id) throw bad('Only the person who added it can change it.', 403); p.text = text(body.text, 200); }
      if (body.date !== undefined) { if (body.date && !c.civil(quarterOn(today).year, body.date)) throw bad('Enter a date like March 23, 2027 or 14 Adar.'); p.date = body.date; }
      const settle = ['type', 'rhythm', 'owner_id', 'role', 'department', 'position', 'card_id'].filter((k) => body[k] !== undefined);
      if (settle.length) { needSuper(); for (const k of settle) p[k] = text(body[k], 120); }
      if (body.level !== undefined) { if (!director) throw bad('Only the directors give levels.', 403); if (!/^[0-5]?$/.test(String(body.level))) throw bad('Choose a level.'); p.level = String(body.level); }
      return { row: await store.update('WorkshopCards', card.id, p) };
    }
  }

  if (area === 'answers' && method === 'POST') {
    const question = text(body.question, 30), value = text(body.value, 600), card_id = text(body.card_id, 80);
    if (question === 'level' && !director) throw bad('This step is for the directors.', 403);
    const old = (await store.list('WorkshopAnswers')).find((a) => a.card_id === card_id && a.person_id === me.id && a.question === question);
    if (old) await store.update('WorkshopAnswers', old.id, { value }); else await store.insert('WorkshopAnswers', { card_id, person_id: me.id, question, value });
    return { ok: true };
  }

  // Brings what is already in the dashboard onto the list, to practice on.
  if (area === 'pull' && method === 'POST') {
    needSuper();
    const cards = await store.list('WorkshopCards'), had = new Set(cards.map((x) => x.item_id));
    const roles = new Map((await store.list('Roles')).map((r) => [r.id, r])), deps = new Map((await store.list('Departments')).map((d) => [d.id, d.name])), positions = new Map((await store.list('Positions')).map((p) => [p.id, p.name]));
    const { items } = liveItems(await store.list('Items'), quarterOn(today).year, c.civil);
    const pick = items.filter((i) => (body.ids || []).includes(i.id) && !had.has(i.id));
    await store.insertMany('WorkshopCards', pick.map((i) => {
      const role = roles.get(i.role_id);
      return { list: i.rhythm === 'Annual' && i.key_date ? 'date' : 'thing', text: i.name, by: me.id, created: today, item_id: i.id, date: i.key_date, owner_id: role?.holder_id || '', role: role?.name || '', department: deps.get(i.department_id) || '', position: positions.get(role?.position_id || '') || '' };
    }));
    return { added: pick.length };
  }
  if (area === 'starter' && method === 'POST') {
    needSuper();
    const had = new Set((await store.list('WorkshopCards')).map((x) => x.text.toLowerCase()));
    const add = STARTER.flatMap(([department, , roles]) => roles.flatMap(([role, items]) => items.map(([name, type, rhythm, date]) => ({ list: date ? 'date' : 'thing', text: name, by: me.id, created: today, date: date || '', type: date ? type : '', rhythm: date ? rhythm : '', role, department })))).filter((x) => !had.has(x.text.toLowerCase()));
    await store.insertMany('WorkshopCards', add);
    return { added: add.length };
  }
  if (area === 'restart' && method === 'POST') {
    needSuper();
    for (const t of ['WorkshopAnswers', 'WorkshopCards', 'Workshop'] as const) for (const r of await store.list(t)) await store.remove(t, r.id);
    return { ok: true };
  }
  if (area === 'apply' && method === 'POST') { needSuper(); return apply(c); }
  return null;
}

/** Keeps a change to a step. The first change to a step MOS comes with is a new row; the rest of the step stays as MOS has it. */
async function saveSteps(store: Store, patches: Array<{ id: string } & Row>) {
  const had = new Set((await store.list('WorkshopSteps')).map((r) => r.id));
  const change = patches.filter((p) => had.has(p.id));
  if (change.length) await store.updateMany('WorkshopSteps', change);
  await store.insertMany('WorkshopSteps', patches.filter((p) => !had.has(p.id)).map((p) => ({ on: 'yes', ...p })));
}

/** Puts what the team agreed on into the app. It can run again: what is already there is brought up to date, not doubled. */
async function apply(c: Ctx) {
  const { store, me, today } = c;
  const cards = await store.list('WorkshopCards');
  const year = quarterOn(today).year, quarters = quartersOf(year, await c.calendar(year));
  const deps = await store.list('Departments'), roles = await store.list('Roles'), positions = await store.list('Positions'), items = await store.list('Items');
  const newDeps: Row[] = [], newRoles: Row[] = [], newPositions: Row[] = [], newItems: Row[] = [], roleChange: Array<{ id: string } & Row> = [], itemChange: Array<{ id: string } & Row> = [], cardChange: Array<{ id: string } & Row> = [];
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const itemOf = new Map<string, string>(); // card -> item
  let waiting = 0;
  for (const card of cards.filter((x) => x.list === 'thing' || x.list === 'date')) {
    const had = items.find((i) => i.id === card.item_id);
    if (!card.owner_id) { waiting++; if (had) itemOf.set(card.id, had.id); continue; } // nothing goes in without an owner
    const depName = card.department || 'General', roleName = card.role || card.text;
    let dep = [...deps, ...newDeps].find((d) => same(d.name, depName));
    if (!dep) { dep = { id: newId(), name: depName, owner_id: card.owner_id, color: COLORS[(deps.length + newDeps.length) % COLORS.length] }; newDeps.push(dep); }
    let pos = card.position ? [...positions, ...newPositions].find((p) => same(p.name, card.position) && p.holder_id === card.owner_id) : undefined;
    if (card.position && !pos) { pos = { id: newId(), name: card.position, holder_id: card.owner_id }; newPositions.push(pos); }
    let role = [...roles, ...newRoles].find((r) => same(r.name, roleName) && r.department_id === dep!.id && (r.holder_id === card.owner_id || !cards.some((o) => o.id !== card.id && same(o.role || o.text, roleName) && same(o.department || 'General', depName) && o.owner_id && o.owner_id !== card.owner_id)));
    if (!role) { role = { id: newId(), name: roleName, department_id: dep.id, reports_to: '', holder_id: card.owner_id, temporary: 'no', position_id: pos?.id || '' }; newRoles.push(role); }
    else if (role.holder_id !== card.owner_id || (pos && role.position_id !== pos.id)) {
      const change = { holder_id: card.owner_id, position_id: pos?.id || (role.holder_id === card.owner_id ? role.position_id : '') };
      Object.assign(role, change);
      if (!newRoles.includes(role) && !roleChange.some((r) => r.id === role!.id)) roleChange.push({ id: role.id, ...change });
    }
    const type = ITEM_TYPES.includes(card.type as any) ? card.type : had?.type || 'Project';
    const rhythm = RHYTHMS.includes(card.rhythm as any) ? card.rhythm : had?.rhythm || (card.list === 'date' ? 'Annual' : 'Monthly');
    const civil = card.date ? c.civil(year, card.date) : null;
    const live = civil ? String(quarters.find((q) => q.start <= civil && civil <= q.end)?.quarter || '') : had?.live_quarter || '';
    const row = { name: card.text, type, rhythm, department_id: dep.id, role_id: role.id, key_date: card.date || had?.key_date || '', live_quarter: live };
    if (had) { itemOf.set(card.id, had.id); if (Object.entries(row).some(([k, v]) => (had as any)[k] !== v)) itemChange.push({ id: had.id, ...row }); }
    else { const made = { id: newId(), year: String(year), active: 'yes', ...row }; newItems.push(made); itemOf.set(card.id, made.id); cardChange.push({ id: card.id, item_id: made.id }); }
  }
  await store.insertMany('Departments', newDeps); await store.insertMany('Positions', newPositions); await store.insertMany('Roles', newRoles); await store.insertMany('Items', newItems);
  if (roleChange.length) await store.updateMany('Roles', roleChange);
  if (itemChange.length) await store.updateMany('Items', itemChange);

  // Jobs become tasks or routines of the item they belong to.
  const jobs = cards.filter((x) => x.list === 'job' && !x.item_id && x.type), day = meetingDay(c.mosed);
  const ownerOf = (cardId: string) => cards.find((x) => x.id === cardId)?.owner_id || me.id;
  const tasks: Row[] = [], routines: Row[] = [];
  for (const j of jobs) {
    const item_id = itemOf.get(j.card_id) || '', made = newId();
    if (j.type === 'Routine' && !item_id) { waiting++; continue; }
    if (j.type === 'Routine') routines.push({ id: made, item_id, title: j.text, pattern: ({ Daily: 'day', Weekly: 'week', Monthly: 'month', Annual: 'year' } as Record<string, string>)[j.rhythm] || 'week', calendar: today, owner_id: '' });
    else tasks.push({ id: made, title: j.text, item_id, owner_id: ownerOf(j.card_id), source: 'team', due_meeting: comesBack(1, today, day, false), done: 'no', times_missed: '0', personal: 'no', accepted: 'no', created: today });
    cardChange.push({ id: j.id, item_id: made });
  }
  await store.insertMany('Tasks', tasks); await store.insertMany('Recurrences', routines);

  // People go to the community database, with the level the directors gave them.
  const persons = cards.filter((x) => x.list === 'person');
  if (persons.length) {
    const members = await store.list('Community'), add: Row[] = [], change: Array<{ id: string } & Row> = [];
    for (const p of persons) {
      const m = members.find((x) => x.id === p.item_id || same(x.name, p.text));
      if (!m) { const made = { id: newId(), name: p.text, level: p.level || '0' }; add.push(made); cardChange.push({ id: p.id, item_id: made.id }); }
      else { if (p.level && p.level !== m.level) change.push({ id: m.id, level: p.level }); if (p.item_id !== m.id) cardChange.push({ id: p.id, item_id: m.id }); }
    }
    await store.insertMany('Community', add);
    if (change.length) await store.updateMany('Community', change);
  }
  if (cardChange.length) await store.updateMany('WorkshopCards', cardChange);
  return { items: newItems.length, updated: itemChange.length, roles: newRoles.length, departments: newDeps.length, positions: newPositions.length, tasks: tasks.length, routines: routines.length, people: persons.length, waiting };
}
