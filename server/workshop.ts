// The workshop: a Mosed is set up here, and its team learns the definitions on its own work. The super director runs it and decides how it goes.

import { bad } from './http';
import { ITEM_TYPES, RHYTHMS, yes, yn, type Row } from './schema';
import { freshNames, newId, type Store } from './store';
import { quarterOn, quartersOf } from './calendar';
import { STEPS, type Step } from './workshop-steps';
import { STARTER, STARTER_ITEMS, TYPICAL } from './starter';
import { FEWEST_VALUES, MOST_VALUES, PICKS, VALUE_MEANING, VOTES } from './values-list';
import { comesBack, liveItems, meetingDay, type Ctx } from './work';

const text = (v: unknown, max = 600) => String(v ?? '').trim().slice(0, max);
const LISTS = ['thing', 'date', 'person', 'job', 'role', 'idea', 'value'];
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const settled = (card: Row, what: string) => (card.settled || '').split(' ').includes(what);
const COLORS = ['#2447C9', '#0B7285', '#B45309', '#6D3FB0', '#4A5464', '#14613A', '#8A1F3D', '#1F6F78', '#9A3412', '#3F3D9E', '#7A5C00'];

const TEXTS = ['prompts', 'examples', 'checks', 'notes'] as const;
/** A field the super director emptied is kept as "~", so it stays empty rather than going back to the original. */
const EMPTY = '~';
const own = (r: Row | undefined, k: string, was: string) => (r?.[k] === EMPTY ? '' : r?.[k] || was);

/** The steps as this Mosed has them, in order: the vision first, then the structure. */
export async function stepsOf(store: Store) {
  const kept = new Map((await store.list('WorkshopSteps')).map((r) => [r.id, r]));
  const make = (s: Omit<Step, 'id' | 'kind'> & { id: string; kind: Step['kind'] }, r: Row | undefined, order: number, mine: boolean) => ({
    id: s.id, kind: s.kind, phase: (Number(r?.phase) === 2 ? 2 : Number(r?.phase) === 1 ? 1 : s.phase) as 1 | 2, title: r?.title || s.title, text: own(r, 'text', s.text), minutes: Number(r?.minutes || s.minutes),
    ...(Object.fromEntries(TEXTS.map((k) => [k, own(r, k, s[k])])) as Record<(typeof TEXTS)[number], string>),
    order: Number(r?.order || order), on: r ? r.on !== 'no' : true, own: mine, changed: !!r,
  });
  const all = STEPS.map((s, i) => { const r = kept.get(s.id); kept.delete(s.id); return make(s, r, (i + 1) * 10, false); });
  for (const r of kept.values()) if (r.title) all.push(make({ id: r.id, kind: 'talk', phase: 1, title: r.title, text: '', minutes: 10, prompts: '', examples: '', checks: '', notes: '' }, r, 999, true));
  return all.sort((a, b) => a.phase - b.phase || a.order - b.order);
}
type LiveStep = Awaited<ReturnType<typeof stepsOf>>[number];
/** "A line | its answer", one on each line. */
export const samples = (text: string) => text.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((l) => l[0]);

/** Points: one for every answer that is what the team agreed on, or what the app knows is right. They count once the answers have been shown. */
function pointsOf(cards: Row[], answers: Row[], steps: LiveStep[], state: Record<string, string>) {
  const byId = new Map(cards.map((c) => [c.id, c])), points = new Map<string, number>();
  const datesShown = steps.some((s) => s.kind === 'dates' && state[`seen:${s.id}`] === 'yes');
  const right = (a: Row) => {
    const c = byId.get(a.card_id);
    if (c) {
      if (a.question === 'what') return c.list === 'job' ? c.type : settled(c, 'what') ? 'Item' : '';
      if (a.question === 'type') return c.list === 'thing' ? c.type : '';
      if (a.question === 'rhythm') return c.rhythm;
      if (a.question === 'quarter') return datesShown ? c.quarter : '';
      if (a.question === 'role') return settled(c, 'role') ? c.role : '';
      return '';
    }
    const [warm, step, n] = a.card_id.split(':');
    return warm === 'warm' && state[`seen:${step}`] === 'yes' ? samples(steps.find((s) => s.id === step)?.examples || '')[Number(n)]?.[1] || '' : '';
  };
  for (const a of answers) {
    if (!['what', 'type', 'rhythm', 'quarter', 'role', 'warm'].includes(a.question) || !a.value) continue;
    points.set(a.person_id, (points.get(a.person_id) || 0) + (right(a) === a.value ? 1 : 0));
  }
  return [...points].map(([person_id, n]) => ({ person_id, points: n })).sort((a, b) => b.points - a.points);
}

const stateOf = async (store: Store) => Object.fromEntries((await store.list('Workshop')).map((r) => [r.id, r.value])) as Record<string, string>;

export async function workshopSnapshot(store: Store, me: Row, director: boolean, superDirector: boolean, civil: (key: string) => string | null, quarters: Array<{ quarter: number; start: string; end: string }>) {
  const state = await stateOf(store), steps = await stepsOf(store);
  const open = state.reveal === 'yes' || state.status === 'done' || steps.find((s) => s.id === state.step)?.kind === 'agreed';
  const when = (c: Row): Row => { const on = c.date ? civil(c.date) || '' : ''; return { ...c, civil: on, quarter: String(quarters.find((q) => q.start <= on && on <= q.end)?.quarter || '') }; };
  const cards = (await store.list('WorkshopCards')).map(when), answers = await store.list('WorkshopAnswers');
  return {
    // The notes are for the one who leads.
    steps: steps.map((s) => (superDirector ? s : { ...s, notes: '' })), state, points: pointsOf(cards, answers, steps, state),
    cards: cards.map((c) => (director ? c : { ...c, level: '' })),
    // Until the answers are shown, everyone sees who has answered but not what.
    answers: answers.map((a) => (open || a.person_id === me.id || ['star', 'take', 'hands'].includes(a.question) ? a : { ...a, value: '' })),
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
    const p: Record<string, string> = {}, had = await stateOf(store);
    if (['running', 'paused', 'done'].includes(body.status)) { p.status = body.status; if (body.status === 'running' && !had.started) p.started = today; if (body.status === 'done') p.finished = today; }
    if (body.finished_phase === 1 || body.finished_phase === 2) p[`phase${body.finished_phase}`] = today;
    const clear = () => { p.reveal = 'no'; p.until = ''; };
    if (typeof body.step === 'string') { if (!(await stepsOf(store)).some((s) => s.id === body.step)) throw bad('No such step.'); p.step = body.step; p.part = ''; p.card = ''; p.step_at = String(c.now.getTime()); clear(); }
    if (typeof body.part === 'string') { p.part = text(body.part, 20); p.card = ''; clear(); }
    if (typeof body.card === 'string') { p.card = text(body.card, 80); clear(); }
    if (body.seconds !== undefined) { const n = Math.min(300, Math.max(0, Math.round(Number(body.seconds)) || 0)); p.until = n ? String(c.now.getTime() + n * 1000) : ''; }
    if (typeof body.reveal === 'boolean') { p.reveal = yn(body.reveal); p.until = ''; const at = p.step || had.step; if (body.reveal && at) p[`seen:${at}`] = 'yes'; }
    await setState(p);
    return { ok: true };
  }

  if (area === 'steps') {
    needSuper();
    const steps = await stepsOf(store);
    if (method === 'PUT' && id === 'order') {
      const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
      if (ids.length !== steps.length || steps.some((s) => !ids.includes(s.id))) throw bad('The steps have changed. Try again.', 409);
      const phases: unknown[] = Array.isArray(body.phases) ? body.phases : [];
      await saveSteps(store, ids.map((x, i) => ({ id: x, order: String((i + 1) * 10), ...(phases[i] === 1 || phases[i] === 2 ? { phase: String(phases[i]) } : {}) })));
      return { ok: true };
    }
    const fields = () => {
      const p: Row = {};
      if (body.title !== undefined) { p.title = text(body.title, 80); if (!p.title) throw bad('A step needs a name.'); }
      for (const k of ['text', ...TEXTS] as const) if (body[k] !== undefined) p[k] = text(body[k], 4000) || EMPTY;
      if (body.phase === 1 || body.phase === 2) p.phase = String(body.phase);
      if (body.minutes !== undefined) { const n = Math.round(Number(body.minutes)); if (!(n >= 1 && n <= 180)) throw bad('Give the step between 1 and 180 minutes.'); p.minutes = String(n); }
      if (typeof body.on === 'boolean') p.on = yn(body.on);
      return p;
    };
    if (method === 'POST' && !id) {
      if (!text(body.title)) throw bad('A step needs a name.');
      return { row: await store.insert('WorkshopSteps', { kind: 'talk', minutes: '10', on: 'yes', phase: '1', order: String(Math.max(0, ...steps.filter((s) => s.phase === (body.phase === 2 ? 2 : 1)).map((s) => s.order)) + 5), ...fields() }) };
    }
    if (!steps.some((s) => s.id === id)) throw bad('No such step.', 404);
    if (method === 'PATCH') { await saveSteps(store, [{ id, ...fields() }]); return { ok: true }; }
    // A step of your own goes away; a step MOS comes with goes back to how it was.
    if (method === 'DELETE') { await store.remove('WorkshopSteps', id); return { ok: true }; }
  }

  if (area === 'cards') {
    if (method === 'POST' && !id) {
      const list = text(body.list, 40), long = list === 'idea' ? 600 : 200;
      const lines = (Array.isArray(body.texts) ? body.texts : [body.text]).map((t: unknown) => text(t, long)).filter(Boolean);
      if (!lines.length) throw bad('Write something first.');
      if (!LISTS.includes(list)) throw bad('No such list.');
      const card_id = ['job', 'idea'].includes(list) ? text(body.card_id, 40) : '', note = list === 'idea' ? text(body.note, 300) : '';
      // What is already on the list goes on once. Two people may well have the same idea, so ideas only need to differ within their question.
      const kin = (x: Row) => (list === 'idea' ? x.list === 'idea' && x.card_id === card_id && x.note === note && x.by === me.id : ['thing', 'job'].includes(list) ? ['thing', 'job'].includes(x.list) : x.list === list);
      const fresh = freshNames(lines, (await store.list('WorkshopCards')).filter(kin).map((x) => x.text)).slice(0, 200);
      const rows = await store.insertMany('WorkshopCards', fresh.map((l: string) => ({ list, text: l, by: me.id, created: today, date: list === 'date' ? text(body.date, 30) : '', card_id, note, ...(list === 'date' ? { type: 'Project', rhythm: 'Annual' } : {}) })));
      return { added: fresh.length, rows };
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
      for (const k of ['text', 'note'] as const) if (body[k] !== undefined) { if (!superDirector && card.by !== me.id) throw bad('Only the person who added it can change it.', 403); p[k] = text(body[k], 600); }
      if (body.text !== undefined && !p.text) throw bad('Write something first.');
      if (body.date !== undefined) { if (body.date && !c.civil(quarterOn(today).year, body.date)) throw bad('Enter a date like March 23, 2027 or 14 Adar.'); p.date = body.date; }
      const settle = ['type', 'rhythm', 'owner_id', 'role', 'department', 'position', 'card_id'].filter((k) => body[k] !== undefined);
      if (settle.length || body.what !== undefined) { needSuper(); for (const k of settle) p[k] = text(body[k], 120); }
      const mark = (what: string) => { p.settled = [...new Set([...(p.settled ?? card.settled ?? '').split(' '), what])].filter(Boolean).join(' '); };
      // An item stays on the list of things; a task or a routine moves to the jobs, under the item it is part of.
      if (body.what === 'Item') { p.list = 'thing'; if (card.list === 'job') { p.type = ''; p.card_id = ''; } mark('what'); }
      if (body.what === 'Task' || body.what === 'Routine') { p.list = 'job'; p.type = body.what; mark('what'); }
      // An item takes its owner, department and position from its role.
      if (body.role !== undefined && ['thing', 'date'].includes(card.list)) {
        mark('role');
        const home = cards.find((x) => x.list === 'role' && same(x.text, p.role));
        if (home) for (const k of ['owner_id', 'department', 'position'] as const) if (body[k] === undefined) p[k] = home[k];
      }
      if (body.level !== undefined) { if (!director) throw bad('Only the directors give levels.', 403); if (!/^[0-5]?$/.test(String(body.level))) throw bad('Choose a level.'); p.level = String(body.level); }
      return { row: await store.update('WorkshopCards', card.id, p) };
    }
  }

  // One answer, or everything a phone collected in the last moment. An empty value takes an answer back.
  if (area === 'answers' && method === 'POST') {
    const asked = new Map<string, { card_id: string; question: string; value: string }>();
    for (const a of (Array.isArray(body.answers) ? body.answers : [body]).slice(0, 60)) {
      const one = { card_id: text(a?.card_id, 80), question: text(a?.question, 30), value: text(a?.value, 600) };
      if (one.question) asked.set(`${one.question}|${one.card_id}`, one);
    }
    const all = [...asked.values()], mine = (await store.list('WorkshopAnswers')).filter((a) => a.person_id === me.id);
    if (all.some((a) => a.question === 'hands')) needSuper();
    for (const [q, most, why] of [['pick', PICKS, 'Ten is the most. Take one off first.'], ['vote', VOTES, `That’s all ${VOTES} of your votes. Take one back first.`]] as const) {
      const on = new Set(mine.filter((a) => a.question === q).map((a) => a.card_id));
      for (const a of all) if (a.question === q) { if (a.value) on.add(a.card_id); else on.delete(a.card_id); }
      if (on.size > most && all.some((a) => a.question === q && a.value)) throw bad(why);
    }
    const old = (a: { card_id: string; question: string }) => mine.find((m) => m.card_id === a.card_id && m.question === a.question);
    for (const a of all) if (!a.value && old(a)) await store.remove('WorkshopAnswers', old(a)!.id);
    const change = all.filter((a) => a.value && old(a) && old(a)!.value !== a.value).map((a) => ({ id: old(a)!.id, value: a.value }));
    if (change.length) await store.updateMany('WorkshopAnswers', change);
    await store.insertMany('WorkshopAnswers', all.filter((a) => a.value && !old(a)).map((a) => ({ ...a, person_id: me.id })));
    return { ok: true };
  }

  // A role with everything in it: who holds it, where it sits, what it is called.
  if (area === 'roles' && method === 'PUT') {
    needSuper();
    const role = text(body.role, 120), to = body.to === undefined ? role : text(body.to, 120);
    if (!role || !to) throw bad('A role needs a name.');
    const cards = await store.list('WorkshopCards'), p: Row = {};
    for (const k of ['owner_id', 'department', 'position'] as const) if (body[k] !== undefined) p[k] = text(body[k], 120);
    const home = cards.find((x) => x.list === 'role' && same(x.text, role)), inIt = cards.filter((x) => ['thing', 'date'].includes(x.list) && same(x.role, role));
    await store.updateMany('WorkshopCards', [...(home ? [{ id: home.id, ...p, text: to }] : []), ...inIt.map((x) => ({ id: x.id, ...p, role: to }))]);
    if (!home) await store.insert('WorkshopCards', { list: 'role', text: to, by: me.id, created: today, owner_id: inIt[0]?.owner_id || '', department: inIt[0]?.department || '', position: inIt[0]?.position || '', ...p });
    return { ok: true };
  }

  if (area === 'values' && method === 'POST') {
    needSuper();
    // Everything anyone chose goes up once, ready to be joined and cut.
    if (id === 'gather') {
      const picks = (await store.list('WorkshopAnswers')).filter((a) => ['pick', 'hands'].includes(a.question) && a.card_id.startsWith('v:') && a.value && a.value !== '0').map((a) => a.card_id.slice(2));
      const ours = await store.list('Values'), meant = (t: string) => ours.find((v) => same(v.text, t))?.meaning || VALUE_MEANING.get(t.toLowerCase()) || ''; // the values we already have are on the table too
      const fresh = freshNames([...picks, ...ours.map((v) => v.text)], (await store.list('WorkshopCards')).filter((x) => x.list === 'value').map((x) => x.text));
      await store.insertMany('WorkshopCards', fresh.map((t) => ({ list: 'value', text: t, by: me.id, created: today, note: meant(t) })));
      return { added: fresh.length };
    }
    if (id === 'save') {
      const list = (Array.isArray(body.values) ? body.values : []).map((v: any) => ({ text: text(v?.text, 80), meaning: text(v?.meaning, 300) })).filter((v: { text: string }) => v.text) as Array<{ text: string; meaning: string }>;
      if (list.length < FEWEST_VALUES) throw bad('Choose at least three.');
      if (list.length > MOST_VALUES) throw bad('Seven is the most.');
      const had = await store.list('Values');
      // A value that stays keeps its place in the scores already given to people.
      const keep = list.map((v, i) => ({ ...v, order: String(i + 1), id: had.find((h) => same(h.text, v.text))?.id || '' }));
      for (const h of had) if (!keep.some((k) => k.id === h.id)) await store.remove('Values', h.id);
      await store.updateMany('Values', keep.filter((k) => k.id));
      await store.insertMany('Values', keep.filter((k) => !k.id).map(({ id: _, ...k }) => k));
      return { ok: true };
    }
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
    const names = freshNames(pick.map((i) => roles.get(i.role_id)?.name || '').filter(Boolean), cards.filter((x) => x.list === 'role').map((x) => x.text));
    await store.insertMany('WorkshopCards', names.map((n) => { const r = [...roles.values()].find((x) => x.name === n)!; return { list: 'role', text: n, by: me.id, created: today, owner_id: r.holder_id, department: deps.get(r.department_id) || '', position: positions.get(r.position_id) || '' }; }));
    return { added: pick.length };
  }
  // From a typical Chabad House: everything in it, or only what was chosen. `known` says what each one is, so it need not be played.
  if (area === 'starter' && method === 'POST') {
    needSuper();
    const cards = await store.list('WorkshopCards'), had = new Set(cards.filter((x) => ['thing', 'job', 'date'].includes(x.list)).map((x) => x.text.toLowerCase()));
    const chosen = Array.isArray(body.items) ? new Set(body.items.map((x: unknown) => String(x).toLowerCase())) : null, known = !!body.known;
    const all = (chosen ? STARTER : TYPICAL).flatMap(([department, , roles]) => roles.flatMap(([role, items]) => items.map(([name, type, rhythm, date]) => ({ name, type, rhythm, date: date || '', role, department }))));
    const pick = all.filter((x) => (!chosen || chosen.has(x.name.toLowerCase())) && !had.has(x.name.toLowerCase()));
    const homes = cards.filter((x) => x.list === 'role');
    await store.insertMany('WorkshopCards', pick.map((x) => {
      const home = homes.find((h) => same(h.text, x.role));
      return { list: x.date ? 'date' : 'thing', text: x.name, by: me.id, created: today, date: x.date, type: x.date || known ? x.type : '', rhythm: x.date || known ? x.rhythm : '', role: x.role, department: home?.department || x.department, owner_id: home?.owner_id || '', position: home?.position || '', settled: known ? 'what role' : '' };
    }));
    const names = freshNames(pick.map((x) => x.role), homes.map((x) => x.text));
    await store.insertMany('WorkshopCards', names.map((n) => ({ list: 'role', text: n, by: me.id, created: today, department: pick.find((x) => x.role === n)!.department })));
    return { added: pick.length, roles: names.length };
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
  const itemOf = new Map<string, string>(); // card -> item
  let waiting = 0;
  /** The department and the role something goes to, made if they aren't there yet. */
  const place = (card: Row, roleName: string) => {
    const depName = card.department || 'General';
    let dep = [...deps, ...newDeps].find((d) => same(d.name, depName));
    if (!dep) { dep = { id: newId(), name: depName, owner_id: card.owner_id, color: STARTER.find(([n]) => same(n, depName))?.[1] || COLORS[(deps.length + newDeps.length) % COLORS.length] }; newDeps.push(dep); }
    let pos = card.position ? [...positions, ...newPositions].find((p) => same(p.name, card.position) && p.holder_id === card.owner_id) : undefined;
    if (card.position && !pos) { pos = { id: newId(), name: card.position, holder_id: card.owner_id }; newPositions.push(pos); }
    let role = [...roles, ...newRoles].find((r) => same(r.name, roleName) && r.department_id === dep!.id && (r.holder_id === card.owner_id || !cards.some((o) => o.id !== card.id && same(o.role || o.text, roleName) && same(o.department || 'General', depName) && o.owner_id && o.owner_id !== card.owner_id)));
    if (!role) { role = { id: newId(), name: roleName, department_id: dep.id, reports_to: '', holder_id: card.owner_id, temporary: 'no', position_id: pos?.id || '' }; newRoles.push(role); }
    else if (role.holder_id !== card.owner_id || (pos && role.position_id !== pos.id)) {
      const change = { holder_id: card.owner_id, position_id: pos?.id || (role.holder_id === card.owner_id ? role.position_id : '') };
      Object.assign(role, change);
      if (!newRoles.includes(role) && !roleChange.some((r) => r.id === role!.id)) roleChange.push({ id: role.id, ...change });
    }
    return { dep, role };
  };
  for (const card of cards.filter((x) => x.list === 'thing' || x.list === 'date')) {
    const had = items.find((i) => i.id === card.item_id);
    if (!card.owner_id) { waiting++; if (had) itemOf.set(card.id, had.id); continue; } // nothing goes in without an owner
    const { dep, role } = place(card, card.role || card.text);
    const typical = STARTER_ITEMS.get(card.text.toLowerCase());
    const type = ITEM_TYPES.includes(card.type as any) ? card.type : had?.type || typical?.type || 'Project';
    const rhythm = RHYTHMS.includes(card.rhythm as any) ? card.rhythm : had?.rhythm || typical?.rhythm || (card.list === 'date' ? 'Annual' : 'Monthly');
    const civil = card.date ? c.civil(year, card.date) : null;
    const live = civil ? String(quarters.find((q) => q.start <= civil && civil <= q.end)?.quarter || '') : had?.live_quarter || '';
    const row = { name: card.text, type, rhythm, department_id: dep.id, role_id: role.id, key_date: card.date || had?.key_date || '', live_quarter: live };
    if (had) { itemOf.set(card.id, had.id); if (Object.entries(row).some(([k, v]) => (had as any)[k] !== v)) itemChange.push({ id: had.id, ...row }); }
    else { const made = { id: newId(), year: String(year), active: 'yes', ...row }; newItems.push(made); itemOf.set(card.id, made.id); cardChange.push({ id: card.id, item_id: made.id }); }
  }
  // A role someone took goes in, even with nothing in it yet.
  for (const card of cards.filter((x) => x.list === 'role' && x.owner_id)) place(card, card.text);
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
