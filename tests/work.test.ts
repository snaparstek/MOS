import { describe, expect, it } from 'vitest';
import { handle, type Env } from '../server/api';
import { MemoryStore } from '../server/store';
import { comesBack, meetingOnOrAfter, occurrences } from '../server/work';
import { suggestLevel } from '../server/community';

const env = { SESSION_SECRET: 'test-secret', SETUP_TOKEN: 'let-me-in' } as Env;

/** A Mosed with two directors and one staff member, and a clock that can be moved. */
async function open(starterSet = true) {
  const store = new MemoryStore();
  const clock = { now: new Date('2027-01-04T15:00:00Z') }; // a Monday
  const client = () => {
    let cookie = '';
    return async (method: string, path: string, body?: unknown) => {
      const res = await handle(new Request(`https://mos.test/api${path}`, { method, headers: { 'x-mos': '1', cookie }, body: body ? JSON.stringify(body) : undefined }), env, store, clock.now);
      const jar = new Map(cookie.split('; ').filter(Boolean).map((c) => c.split('=') as [string, string]));
      for (const c of res.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); jar.set(k, v); }
      cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
      return { status: res.status, body: (await res.json()) as any };
    };
  };
  const lead = client();
  await lead('POST', '/bootstrap', { token: 'let-me-in', name: 'Mendel', mosedName: 'Chabad House', pin: '1234', starterSet });
  const add = async (name: string, director = false) => { const r = (await lead('POST', '/people', { name, director })).body; const c = client(); await c('POST', '/join', { token: r.link.split('/join/')[1], pin: '5678' }); return Object.assign(c, { id: r.person.id as string }); };
  const chaya = await add('Chaya', true), yossi = await add('Yossi');
  const snap = async (c = lead as any) => (await c('GET', '/snapshot')).body;
  const day = (d: string) => { clock.now = new Date(`${d}T15:00:00Z`); };
  return { store, lead, chaya, yossi, snap, day };
}

describe('dates of work', () => {
  it('knows when a task comes back and a routine falls due', () => {
    expect(meetingOnOrAfter('2027-01-05', 1)).toBe('2027-01-11');
    expect(comesBack(1, '2027-01-04', 1, true)).toBe('2027-01-11');
    expect(comesBack(1, '2027-01-10', 1, true)).toBe('2027-01-18'); // held a day early: the next one is still a week off
    expect(comesBack(3, '2027-01-06', 1, false)).toBe('2027-01-25');
    expect(occurrences('week', '2027-01-06', '2027-01-04', '2027-01-17')).toEqual(['2027-01-06', '2027-01-13']);
    expect(occurrences('2weeks', '2027-01-06', '2027-01-07', '2027-01-31')).toEqual(['2027-01-20']);
    expect(occurrences('month', '2027-01-31', '2027-02-01', '2027-03-31')).toEqual(['2027-02-28', '2027-03-31']);
    expect(occurrences('year', '2026-03-05', '2027-03-01', '2027-03-07')).toEqual(['2027-03-05']);
  });
  it('suggests a level from the pattern of touches', () => {
    expect(suggestLevel([], '2027-01-04')).toBe(0);
    expect(suggestLevel(['2026-12-01'], '2027-01-04')).toBe(1);
    expect(suggestLevel(['2026-04-01', '2026-09-21', '2026-12-05'], '2027-01-04')).toBe(2);
    expect(suggestLevel(['2026-08-01', '2026-08-20', '2026-09-01', '2026-10-01', '2026-10-09', '2026-11-01', '2026-12-01', '2026-12-20'], '2027-01-04')).toBe(3);
  });
});

describe('the weekly meeting', () => {
  it('runs from check-in to close: tasks roll over, and the third miss becomes an issue', async () => {
    const { lead, yossi, snap, day } = await open();
    let s = await snap();
    const purim = s.items.find((i: any) => i.name === 'Purim party');
    await lead('POST', `/items/${purim.id}/owner`, { person_id: yossi.id, mode: 'split', new_role_name: 'Purim' });
    const task = (await yossi('POST', '/tasks', { title: 'Book the hall', item_id: purim.id, owner_id: yossi.id })).body.row;
    expect(task.due_meeting).toBe('2027-01-11');
    await yossi('POST', '/tasks', { title: 'Fix my bike', personal: true });
    expect((await snap()).tasks.map((t: any) => t.title)).toEqual(['Book the hall']); // a personal task is nobody else's business
    for (const [i, d] of ['2027-01-11', '2027-01-18', '2027-01-25'].entries()) {
      day(d);
      expect((await yossi('POST', '/meetings', { type: 'quarterly' })).status).toBe(403);
      const m = (await lead('POST', '/meetings', { type: 'weekly' })).body.row;
      expect((await lead('POST', '/meetings', { type: 'weekly' })).body.row.id).toBe(m.id); // one at a time
      expect((await yossi('POST', `/meetings/${m.id}/checkin`, { answers: { [purim.id]: 'off' } })).status).toBe(200);
      const other = s.items.find((x: any) => x.name === 'Pesach Seder').id;
      expect((await yossi('POST', `/meetings/${m.id}/checkin`, { answers: { [other]: 'on' } })).status).toBe(403);
      expect((await yossi('PATCH', `/meetings/${m.id}`, { step: 2 })).status).toBe(403);
      await lead('PATCH', `/meetings/${m.id}`, { step: 7 });
      expect((await yossi('POST', `/meetings/${m.id}/rate`, { rating: 9 })).status).toBe(200);
      expect((await lead('POST', `/meetings/${m.id}/close`)).status).toBe(200);
      const t = (await snap()).tasks.find((x: any) => x.id === task.id);
      expect(t.times_missed).toBe(String(i + 1));
    }
    s = await snap();
    expect(s.issues.map((i: any) => i.text)).toEqual(['“Book the hall” has been missed 3 times']);
    expect(s.checkins).toHaveLength(3);
    const issue = s.issues[0];
    await yossi('PATCH', `/issues/${issue.id}`, { problem: 'No answer from the hall', open: false });
    expect((await snap()).issues[0]).toMatchObject({ open: 'no', problem: 'No answer from the hall' });
  });
  it('brings routines up as tasks in their week, once each', async () => {
    const { lead, yossi, snap, day } = await open();
    const s = await snap();
    const id = (n: string) => s.items.find((i: any) => i.name === n).id;
    await lead('POST', '/routines', { title: 'Order challah', item_id: id('Friday night dinner'), pattern: 'week', start: '2027-01-06' });
    await lead('POST', '/routines', { title: 'Order the matzah', item_id: id('Pesach Seder'), offset_days: -100 }); // Pesach is April 22: January 12
    await lead('POST', '/routines', { title: 'Open the shul', item_id: id('Morning minyan'), pattern: 'day', owner_id: yossi.id });
    let m = (await lead('POST', '/meetings', { type: 'weekly' })).body.row;
    expect((await snap()).tasks.map((t: any) => t.title)).toEqual(['Order challah']);
    await lead('DELETE', `/meetings/${m.id}`);
    m = (await lead('POST', '/meetings', { type: 'weekly' })).body.row;
    expect((await snap()).tasks).toHaveLength(1);
    await lead('POST', `/meetings/${m.id}/close`);
    day('2027-01-11');
    await lead('POST', '/meetings', { type: 'weekly' });
    expect((await snap()).tasks.map((t: any) => t.title).sort()).toEqual(['Order challah', 'Order challah', 'Order the matzah']);
    const daily = (await snap()).recurrences.find((r: any) => r.pattern === 'day');
    await yossi('POST', `/routines/${daily.id}/today`, { done: true });
    expect((await snap()).tasks.filter((t: any) => t.source === 'daily')).toHaveLength(1);
    day('2027-01-12');
    expect((await snap()).tasks.filter((t: any) => t.source === 'daily')).toHaveLength(0);
  });
});

describe('the quarter and the year', () => {
  it('raises what stayed off track, and locks next year', async () => {
    const { lead, snap, day } = await open();
    let s = await snap();
    const purim = s.items.find((i: any) => i.name === 'Purim party'), lag = s.items.find((i: any) => i.name === 'Lag BaOmer barbecue');
    const m = (await lead('POST', '/meetings', { type: 'weekly' })).body.row;
    await lead('POST', `/meetings/${m.id}/checkin`, { answers: { [purim.id]: 'off', [lag.id]: 'on' } });
    await lead('POST', `/meetings/${m.id}/close`);
    day('2027-01-20'); // Quarter 3 has opened
    s = await snap();
    expect(s.calendar.quarter).toBe(3);
    await lead('POST', '/meetings', { type: 'quarterly' });
    expect((await snap()).issues.map((i: any) => i.text)).toEqual(['Purim party stayed off track to the end of Quarter 2']);
    await lead('POST', '/routines', { title: 'Order masks', item_id: purim.id, offset_days: -30 });
    expect((await lead('PUT', '/calendar/5788', { dates: { q2_start: '2027-07-01' } })).status).toBe(400);
    expect((await lead('POST', '/summit/lock', { off: [lag.id] })).body).toMatchObject({ copied: s.items.filter((i: any) => i.rhythm === 'Annual').length - 1, year: 5788 });
    expect((await lead('POST', '/summit/lock', { off: [lag.id] })).body.copied).toBe(0);
    s = await snap();
    expect(s.items.some((i: any) => i.year === '5788')).toBe(false); // next year waits for its year
    expect(s.next_items.find((i: any) => i.name === 'Purim party')).toMatchObject({ key_date_civil: '2028-03-12', live_quarter: '3', root: purim.id });
    day('2027-07-20');
    await lead('POST', '/login', { pin: '1234' });
    s = await snap();
    expect(s.calendar.year).toBe(5788);
    expect(s.items.filter((i: any) => i.name === 'Purim party')).toHaveLength(1);
    expect(s.items.some((i: any) => i.name === 'Lag BaOmer barbecue')).toBe(false);
    expect(s.items.some((i: any) => i.name === 'Friday night dinner')).toBe(true);
    expect(s.templates.filter((t: any) => t.title === 'Order masks')).toHaveLength(2);
  });
});

describe('who sees what', () => {
  it('keeps scores and the community with the directors', async () => {
    const { lead, chaya, yossi, snap } = await open();
    const s = await snap();
    const item = s.items[0].id;
    await yossi('PUT', `/ratings/${item}`, { passion: 50, competence: 20 });
    await lead('PUT', `/ratings/${item}`, { passion: 40, competence: 40 });
    expect((await snap(yossi)).ratings).toHaveLength(1);
    expect((await snap(chaya)).ratings.map((r: any) => r.zone).sort()).toEqual(['Aligned', 'Passion']);
    expect((await yossi('PUT', `/ratings/${item}`, { passion: 45, competence: 20 })).status).toBe(400);
    expect((await yossi('POST', '/candidates', { name: 'Someone' })).status).toBe(403);

    expect((await lead('POST', '/community', { names: ['Sarah Levine', 'Mark Feldman', 'sarah levine'] })).body.added).toBe(3 - 1);
    const mark = (await lead('GET', '/community')).body.members.find((m: any) => m.name === 'Mark Feldman');
    expect(mark.level).toBe('0');
    expect((await yossi('POST', '/touches', { member_ids: [mark.id], kind: 'Call' })).status).toBe(200);
    expect((await lead('GET', '/community')).body.members.find((m: any) => m.id === mark.id)).toMatchObject({ level: '1', suggested: 1, touched: true });
    const seen = (await yossi('GET', '/community')).body;
    expect(Object.keys(seen.members[0]).sort()).toEqual(['focus', 'id', 'name', 'touched']);
    expect(seen.touches_this_week).toBe(1);
    expect((await yossi('PATCH', `/community/${mark.id}`, { level: '5' })).status).toBe(403);
  });
  it('gives the workshop to the super director alone', async () => {
    const { lead, chaya, yossi, snap } = await open();
    expect((await snap()).super_director).toBe(true);
    expect((await snap(chaya)).super_director).toBe(false);
    expect((await chaya('PUT', '/workshop/state', { status: 'running', step: 'list' })).status).toBe(403);
    expect((await chaya('PATCH', '/workshop/steps/list', { title: 'Mine' })).status).toBe(403);
    const me = (await snap()).me.id;
    expect((await chaya('PATCH', `/people/${me}`, { director: false })).status).toBe(403);
    expect((await chaya('PATCH', `/people/${chaya.id}`, { super: true })).status).toBe(403);
    expect((await lead('PATCH', `/people/${me}`, { super: false })).status).toBe(400);
    await lead('PATCH', `/people/${yossi.id}`, { super: true });
    expect((await snap(yossi)).super_director).toBe(true);
    expect((await snap()).super_director).toBe(true);
  });
});

describe('the workshop', () => {
  it('can be reworded, reordered and added to, and put back', async () => {
    const { lead, snap } = await open(false);
    await lead('PATCH', '/workshop/steps/list', { title: 'What we do', minutes: 20 });
    await lead('POST', '/workshop/steps', { title: 'Why we are here', text: 'Each person says it in a sentence.' });
    let steps = (await snap()).workshop.steps;
    expect(steps.find((s: any) => s.id === 'list')).toMatchObject({ title: 'What we do', minutes: 20, changed: true, kind: 'list' });
    const own = steps.find((s: any) => s.own);
    expect(own).toMatchObject({ kind: 'talk', on: true, phase: 1 });
    expect(steps.map((s: any) => s.phase)).toEqual([...steps.map((s: any) => s.phase)].sort()); // the vision, and then the structure
    await lead('PUT', '/workshop/steps/order', { ids: [own.id, ...steps.filter((s: any) => !s.own).map((s: any) => s.id)] });
    await lead('PATCH', '/workshop/steps/dates', { on: false });
    steps = (await snap()).workshop.steps;
    expect(steps[0].id).toBe(own.id);
    expect(steps.find((s: any) => s.id === 'dates')).toMatchObject({ on: false, title: 'Which quarter?' });
    await lead('DELETE', '/workshop/steps/list');
    expect((await snap()).workshop.steps.find((s: any) => s.id === 'list').title).toBe('Ten, ten and ten');
  });
  it('sets the Mosed up from what the team agrees on', async () => {
    const { lead, chaya, yossi, snap } = await open(false);
    expect((await snap()).items).toHaveLength(0);
    await lead('PUT', '/workshop/state', { status: 'running', step: 'list' });
    await yossi('POST', '/workshop/cards', { list: 'thing', texts: ['Hebrew School', 'Welcome packet', 'hebrew school'] });
    await chaya('POST', '/workshop/cards', { list: 'date', text: 'Purim party', date: 'H:14 Adar' });
    await yossi('POST', '/workshop/cards', { list: 'person', text: 'Sarah Levine' });
    const card = async (t: string) => (await snap()).workshop.cards.find((c: any) => c.text === t);
    const school = await card('Hebrew School'), packet = await card('Welcome packet'), purim = await card('Purim party'), sarah = await card('Sarah Levine');
    expect((await snap()).workshop.cards).toHaveLength(4);
    await yossi('POST', '/workshop/answers', { card_id: packet.id, question: 'type', value: 'Product' });
    expect((await snap()).workshop.answers).toEqual([expect.objectContaining({ person_id: yossi.id, value: '' })]);
    await lead('PUT', '/workshop/state', { reveal: true });
    expect((await snap()).workshop.answers[0].value).toBe('Product');
    expect((await yossi('PATCH', `/workshop/cards/${packet.id}`, { type: 'Product' })).status).toBe(403);
    await lead('PATCH', `/workshop/cards/${packet.id}`, { type: 'Product', rhythm: 'One-time', owner_id: chaya.id, role: 'Newcomers', department: 'Development' });
    await lead('PATCH', `/workshop/cards/${school.id}`, { type: 'Project', rhythm: 'Weekly', owner_id: yossi.id, role: 'School director', department: 'Education', position: 'Education director' });
    await lead('POST', '/workshop/cards', { list: 'job', text: 'Set up the classroom', card_id: school.id });
    await lead('PATCH', `/workshop/cards/${(await card('Set up the classroom')).id}`, { type: 'Routine', rhythm: 'Weekly' });
    expect((await lead('POST', '/workshop/apply')).body).toMatchObject({ items: 2, roles: 2, departments: 2, positions: 1, routines: 1, people: 1, waiting: 1 });
    await lead('PATCH', `/workshop/cards/${purim.id}`, { owner_id: yossi.id, role: 'School director', department: 'Education', position: 'Education director' });
    await chaya('PATCH', `/workshop/cards/${sarah.id}`, { level: '2' });
    expect((await snap(yossi)).workshop.cards.find((c: any) => c.id === sarah.id).level).toBe('');
    expect((await lead('POST', '/workshop/apply')).body).toMatchObject({ items: 1, roles: 0, departments: 0, positions: 0, routines: 0, waiting: 0 });
    const s = await snap();
    expect(s.items.find((i: any) => i.name === 'Purim party')).toMatchObject({ owner_id: yossi.id, rhythm: 'Annual', live_quarter: '3', key_date_civil: '2027-03-23' });
    expect(s.roles).toHaveLength(2);
    expect((await lead('GET', '/community')).body.members[0]).toMatchObject({ name: 'Sarah Levine', level: '2' });
    // Coming back to it later changes what is there, rather than doubling it.
    await lead('PATCH', `/workshop/cards/${school.id}`, { owner_id: chaya.id, position: '' });
    await lead('PATCH', `/workshop/cards/${purim.id}`, { owner_id: chaya.id, position: '' });
    expect((await lead('POST', '/workshop/apply')).body).toMatchObject({ items: 0, roles: 0 });
    expect((await snap()).items.find((i: any) => i.name === 'Hebrew School').owner_id).toBe(chaya.id);
  });
  it('moves a step to the other phase, and keeps a field that was emptied empty', async () => {
    const { lead, yossi, snap } = await open(false);
    const steps = (await snap()).workshop.steps, team = steps.find((s: any) => s.id === 'team'), rest = steps.filter((s: any) => s.id !== 'team');
    await lead('PUT', '/workshop/steps/order', { ids: [team, ...rest].map((s: any) => s.id), phases: [1, ...rest.map((s: any) => s.phase)] });
    expect((await snap()).workshop.steps[0]).toMatchObject({ id: 'team', phase: 1, title: 'Get the app' });
    await lead('PATCH', '/workshop/steps/vision', { checks: '', notes: 'Breathe.' });
    expect((await snap()).workshop.steps.find((s: any) => s.id === 'vision')).toMatchObject({ checks: '', notes: 'Breathe.' });
    // The notes are for the one who leads.
    expect((await snap(yossi)).workshop.steps.every((s: any) => s.notes === '')).toBe(true);
    expect((await snap(yossi)).workshop.steps.find((s: any) => s.id === 'mission').prompts).toContain('We exist so that');
  });
  it('gets from everything we could say to the three to seven we live by', async () => {
    const { lead, chaya, yossi, snap } = await open(false);
    const warm = (await lead('POST', '/rows/Values', { text: 'Warmth', order: '1' })).body.row;
    await lead('PUT', '/workshop/state', { status: 'running', step: 'values' });
    await yossi('POST', '/workshop/cards', { list: 'idea', card_id: 'values', note: 'people', text: 'Always says yes' });
    const pick = (who: any, w: string, value = 'yes') => who('POST', '/workshop/answers', { card_id: `v:${w}`, question: 'pick', value });
    for (const w of ['Warmth', 'Kindness', 'Simcha', 'Always says yes', 'Courage', 'Focus', 'Growth', 'Trust', 'Unity', 'Calm']) expect((await pick(yossi, w)).status).toBe(200);
    expect((await pick(yossi, 'Humor')).status).toBe(400); // ten is the most
    await pick(yossi, 'Calm', ''); // taken back
    await pick(chaya, 'Kindness'); await pick(chaya, 'Simcha');
    expect((await yossi('POST', '/workshop/values/gather')).status).toBe(403);
    expect((await lead('POST', '/workshop/values/gather')).body.added).toBe(9);
    expect((await lead('POST', '/workshop/values/gather')).body.added).toBe(0);
    const word = async (t: string) => (await snap()).workshop.cards.find((c: any) => c.list === 'value' && c.text === t);
    expect((await word('Kindness')).note).toBe('We go out of our way');
    await lead('PATCH', `/workshop/cards/${(await word('Warmth')).id}`, { card_id: (await word('Kindness')).id });
    const vote = async (who: any, w: string) => (await who('POST', '/workshop/answers', { card_id: (await word(w)).id, question: 'vote', value: 'yes' })).status;
    for (const w of ['Kindness', 'Simcha', 'Courage', 'Focus', 'Growth']) expect(await vote(yossi, w)).toBe(200);
    expect(await vote(yossi, 'Trust')).toBe(400);
    const save = (...v: string[]) => lead('POST', '/workshop/values/save', { values: v.map((text) => ({ text, meaning: `${text} here` })) });
    expect((await save('Warmth', 'Simcha')).status).toBe(400);
    expect((await save('1', '2', '3', '4', '5', '6', '7', '8')).status).toBe(400);
    expect((await save('Simcha', 'Warmth', 'Courage')).status).toBe(200);
    const values = (await snap()).values;
    expect(values).toHaveLength(3);
    expect(values.find((v: any) => v.text === 'Warmth')).toMatchObject({ id: warm.id, order: '2', meaning: 'Warmth here' }); // scores already given to it still count
    for (const text of ['a', 'b', 'c', 'd']) expect((await lead('POST', '/rows/Values', { text })).status).toBe(200);
    expect((await lead('POST', '/rows/Values', { text: 'e' })).status).toBe(400);
  });
  it('is played for points, which count once the answers are shown', async () => {
    const { lead, chaya, yossi, snap } = await open(false);
    await lead('PUT', '/workshop/state', { status: 'running', step: 'list' });
    await lead('POST', '/workshop/starter', { items: ['Hebrew School', 'Welcome packet', 'Purim party'] });
    await lead('POST', '/workshop/cards', { list: 'thing', text: 'Buy cups' });
    const card = async (t: string) => (await snap()).workshop.cards.find((c: any) => c.text === t && c.list !== 'role');
    expect((await snap()).workshop.cards.filter((c: any) => c.list === 'role').map((c: any) => c.text)).toEqual(['Chanukah and Purim', 'School director', 'Newcomers']);
    expect(await card('Hebrew School')).toMatchObject({ type: '', role: 'School director', department: 'Hebrew School', settled: '' }); // still to be played
    const cups = await card('Buy cups'), school = await card('Hebrew School'), purim = await card('Purim party');
    const say = (who: any, card_id: string, question: string, value: string) => who('POST', '/workshop/answers', { card_id, question, value });
    await say(yossi, cups.id, 'what', 'Task'); await say(chaya, cups.id, 'what', 'Routine');
    const points = async () => Object.fromEntries((await snap()).workshop.points.map((p: any) => [p.person_id, p.points]));
    expect(await points()).toEqual({ [yossi.id]: 0, [chaya.id]: 0 });
    await lead('PATCH', `/workshop/cards/${cups.id}`, { what: 'Task', card_id: purim.id });
    expect(await card('Buy cups')).toMatchObject({ list: 'job', type: 'Task', card_id: purim.id });
    expect(await points()).toEqual({ [yossi.id]: 1, [chaya.id]: 0 });
    await say(chaya, school.id, 'role', 'School director');
    await lead('PATCH', `/workshop/cards/${school.id}`, { role: 'School director' });
    expect((await points())[chaya.id]).toBe(1);
    // Dates and sample lines have a right answer of their own; it counts from when it is shown.
    await lead('PUT', '/workshop/state', { step: 'dates' });
    await say(chaya, purim.id, 'quarter', '3');
    expect((await points())[chaya.id]).toBe(1);
    await lead('PUT', '/workshop/state', { reveal: true });
    expect((await points())[chaya.id]).toBe(2);
    await lead('PUT', '/workshop/state', { step: 'levels' });
    await say(yossi, 'warm:levels:0', 'warm', 'Lead');
    await lead('PUT', '/workshop/state', { seconds: 30 });
    expect(Number((await snap()).workshop.state.until)).toBeGreaterThan(0);
    await lead('PUT', '/workshop/state', { reveal: true });
    expect((await snap()).workshop.state.until).toBe('');
    expect((await points())[yossi.id]).toBe(2);
  });
  it('gives a role its owner, and everything in the role follows', async () => {
    const { lead, chaya, yossi, snap } = await open(false);
    await lead('POST', '/workshop/starter', { items: ['Hospital visits', 'Counseling', 'Website'], known: true });
    await lead('POST', '/workshop/cards', { list: 'role', text: 'Gabbai' });
    expect((await yossi('PUT', '/workshop/roles', { role: 'Gabbai', owner_id: yossi.id })).status).toBe(403);
    await yossi('POST', '/workshop/answers', { card_id: 'role:Gabbai', question: 'take', value: 'yes' });
    expect((await snap()).workshop.answers).toEqual([expect.objectContaining({ person_id: yossi.id, question: 'take', value: 'yes' })]); // everyone sees who wants it
    await lead('PUT', '/workshop/roles', { role: 'Visits and counseling', owner_id: chaya.id, position: 'Rebbetzin' });
    await lead('PUT', '/workshop/roles', { role: 'Gabbai', owner_id: yossi.id, department: 'Shul' });
    expect((await lead('POST', '/workshop/apply')).body).toMatchObject({ items: 2, roles: 2, departments: 2, positions: 1, waiting: 1 });
    const s = await snap();
    expect(s.items.find((i: any) => i.name === 'Hospital visits')).toMatchObject({ owner_id: chaya.id, type: 'System', rhythm: 'As needed' });
    expect(s.departments.find((d: any) => d.name === 'Rabbi Services').color).toBe('#3F3D9E');
    expect(s.roles.find((r: any) => r.name === 'Gabbai').holder_id).toBe(yossi.id); // a role with nothing in it yet
  });
});
