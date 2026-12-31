import { useState } from 'react';
import { api, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { carriesGoal, Empty, Err, ItemTags, lookups, Mic, planningQuarter, Trend } from './shared';

export function ReadMission() {
  const { snap } = useSnap();
  const values = [...snap.values].sort((a, b) => Number(a.order) - Number(b.order));
  return (
    <section className="reading col">
      <span className="small">Read it out loud, together.</span>
      <div><h2>Our vision</h2><p>{snap.mosed.vision || 'Not written yet. A director can write it on the Vision and plans page.'}</p></div>
      <div><h2>Our mission</h2><p>{snap.mosed.mission || 'Not written yet.'}</p></div>
      {values.length > 0 && <div><h2>Our values</h2><p>{values.map((v) => v.text).join(' · ')}</p></div>}
    </section>
  );
}

/** How the last quarter came out, item by item. */
export function QuarterReview() {
  const { snap, reload } = useSnap();
  const L = lookups(snap), q = snap.calendar.quarter;
  const past = q === 1 ? { q: 4, y: snap.calendar.year - 1 } : { q: q - 1, y: snap.calendar.year };
  const { busy, error, run } = useAction();
  const goals = snap.goals.filter((g) => g.quarter === String(past.q) && g.year === String(past.y)).map((g) => ({ g, i: snap.items.find((x) => x.id === g.item_id) })).filter((x) => x.i) as Array<{ g: Row; i: Row }>;
  const reached = goals.filter((x) => x.g.result === 'reached').length, missed = goals.filter((x) => x.g.result === 'missed').length;
  return (
    <>
      <div className="row"><h2>How Quarter {past.q} came out</h2>{goals.length > 0 && <><span className="tag st on">{reached} reached</span><span className="tag st off">{missed} missed</span></>}</div>
      <Err>{error}</Err>
      {goals.length ? <div className="list">{goals.map(({ g, i }) => (
        <div className="item wraps" key={g.id}><span className="stripe" style={{ background: L.color(i) }} aria-hidden="true" /><span className="grow"><strong>{i.name}</strong> <span className="muted">· {L.name(i.owner_id)}</span><br /><span className="small muted">Goal: {g.target} {g.counts}</span></span><Trend itemId={i.id} />
          <span className="onoff small"><button className="btn on" aria-pressed={g.result === 'reached'} disabled={busy || !snap.director} onClick={() => run(async () => { await api('PATCH', `/rows/Goals/${g.id}`, { result: 'reached' }); await reload(); })}>Reached</button><button className="btn off" aria-pressed={g.result === 'missed'} disabled={busy || !snap.director} onClick={() => run(async () => { await api('PATCH', `/rows/Goals/${g.id}`, { result: 'missed' }); await reload(); })}>Missed</button></span></div>
      ))}</div> : <Empty>No goals were set for Quarter {past.q}, so there is nothing to go over. The goals you set today will show here next time.</Empty>}
      <span className="small muted">Should any item or role go to someone else? Change it in <a href="#/people">People and roles</a>.</span>
    </>
  );
}

const WORDS: Array<[RegExp, string[]]> = [
  [/school|class|jli|course|judaism|learn|torah|instruct|ckids|club|mommy/i, ['students', 'sign-ups', 'families']],
  [/dinner|seder|kiddush|shabbos|shabbat|farbrengen|party|walk|fair|carnival|lighting|parade|havdalah|cyp|cteen|women|israeli|purim|chanukah|beach|park|ballroom/i, ['guests', 'sponsors', 'new faces']],
  [/retreat|camp|trip/i, ['sign-ups', 'deposits', 'scholarships covered']],
  [/website|web/i, ['pages live', 'visits a week']], [/email|social|whatsapp|market|flyer|post/i, ['posts', 'new followers', 'replies']],
  [/crm|database|calendar/i, ['people entered', 'lists cleaned up']], [/build|roof|repair|clean|maint|mikvah/i, ['repairs finished', 'quotes in hand', 'rooms finished']],
  [/campaign|grant|donor|fund|charity/i, ['donors', 'applications sent', 'thank-you calls']], [/recruit|volunteer|hire/i, ['people signed up', 'interviews', 'conversations']],
  [/merch|book|yizkor|packet|product/i, ['copies given out', 'ads placed', 'pieces ready']], [/sponsor/i, ['sponsors']], [/phone|call/i, ['calls']], [/visit|home/i, ['visits']], [/speaker/i, ['speakers booked']],
];
/** Numbers an item could be counted by, from its name and from what the team says it should achieve. */
export function countBy(item: Row, said = '') {
  const hits = [said, item.name].flatMap((t) => WORDS.filter(([re]) => re.test(t)).flatMap(([, w]) => w));
  return [...new Set([...hits, ...({ Infrastructure: ['parts finished'], Product: ['copies given out'], Campaign: ['replies'], System: ['people trained'], Project: ['people taking part'] }[item.type] || [])])].slice(0, 5);
}

export function Pivot() {
  const { snap } = useSnap();
  const q = snap.calendar.quarter;
  const L = lookups(snap);
  const planned = (i: Row) => i.rhythm === 'Annual' && i.live_quarter && Number(i.live_quarter) !== q && planningQuarter(Number(i.live_quarter)) === q;
  const items = snap.items.filter((i) => (!i.live_quarter || Number(i.live_quarter) === q || planned(i)) && carriesGoal(i)).sort((a, b) => Number(b.active === 'yes') - Number(a.active === 'yes') || Number(planned(a)) - Number(planned(b)) || a.name.localeCompare(b.name));
  const set = items.filter((i) => L.goalOf(i.id)).length, prio = items.filter((i) => L.goalOf(i.id)?.priority === 'yes').length;
  return (
    <>
      <div className="row"><h2>Quarter {q}</h2><span className="muted">{items.filter((i) => i.active === 'yes').length} active · {set} with a goal · {prio} {prio === 1 ? 'priority' : 'priorities'}</span></div>
      <p className="lead">What do we push, what do we change, and what do we stop? Then give everything that runs its number.</p>
      {items.length ? <div className="list">{items.map((i) => <PivotRow key={i.id} item={i} planned={!!planned(i)} />)}</div> : <Empty>There are no items for this quarter yet. Add them in the Dashboard.</Empty>}
      <span className="small muted">Weekly and daily projects, and work that comes up as needed, run on their tasks and carry no number.</span>
    </>
  );
}

function PivotRow({ item, planned }: { item: Row; planned: boolean }) {
  const { snap, reload } = useSnap();
  const L = lookups(snap), goal = L.goalOf(item.id), q = snap.calendar.quarter, can = snap.director;
  const [f, setF] = useState({ target: goal?.target || '', counts: goal?.counts || '' }), [say, setSay] = useState<string | null>(null);
  const { busy, error, run, save: keep } = useAction();
  const on = item.active === 'yes';
  const save = (patch: Record<string, unknown> = {}) => {
    const next = { ...f, ...patch } as typeof f & { priority?: boolean };
    if (!next.target) { if (patch.priority !== undefined) return run(async () => { throw new Error('Set the number first.'); }); return; }
    return (patch.priority === undefined ? keep : run)(async () => { const b = { item_id: item.id, year: String(snap.calendar.year), quarter: String(q), kind: planned ? 'planning' : 'live', priority: goal?.priority === 'yes', ...next }; await api(goal ? 'PATCH' : 'POST', goal ? `/rows/Goals/${goal.id}` : '/rows/Goals', b); await reload(); });
  };
  return (
    <div style={{ opacity: on ? 1 : 0.6 }}>
      <div className="item wraps">
        <span className="stripe" style={{ background: L.color(item) }} aria-hidden="true" />
        <span className="grow" style={{ minWidth: 200 }}><strong>{item.name}</strong> <span className="muted">· {L.name(item.owner_id) || 'No owner yet'}</span><br /><span className="row" style={{ gap: 6 }}><ItemTags item={item} />{planned && <span className="small muted">Planning for Quarter {item.live_quarter}</span>}</span></span>
        {on && <span className="row" style={{ gap: 6 }}><input className="input" style={{ width: 70 }} inputMode="decimal" aria-label={`Goal for ${item.name}`} placeholder="0" value={f.target} disabled={!can} onChange={(e) => setF({ ...f, target: e.target.value })} onBlur={() => (f.target !== (goal?.target || '') || f.counts !== (goal?.counts || '')) && save()} /><input className="input" style={{ width: 140 }} aria-label={`What it counts for ${item.name}`} placeholder="of what?" value={f.counts} disabled={!can} onChange={(e) => setF({ ...f, counts: e.target.value })} onBlur={() => f.counts !== (goal?.counts || '') && save()} />{can && <button className="btn quiet" aria-expanded={say !== null} onClick={() => setSay(say === null ? '' : null)}>Ideas</button>}</span>}
        {on && <button className="pill" aria-pressed={goal?.priority === 'yes'} disabled={busy || !can} onClick={() => save({ priority: goal?.priority !== 'yes' })}>Priority</button>}
        <button className="pill" aria-pressed={on} disabled={busy || !can} onClick={() => run(async () => { await api('PATCH', `/rows/Items/${item.id}`, { active: !on }); await reload(); })}>{on ? 'Active' : 'Inactive'}</button>
      </div>
      {say !== null && on && <div className="more col"><span>What should {item.name} achieve this quarter? {planned && 'Count the preparation, not the event itself.'}</span><div className="row" style={{ flexWrap: 'nowrap' }}><input className="input grow" aria-label="What should it achieve?" placeholder="Such as: bring in new families" value={say} onChange={(e) => setSay(e.target.value)} /><Mic onText={(t) => setSay(t)} /></div><div className="row"><span className="small muted">Count it by</span>{countBy(item, say).map((c) => <button key={c} className="pill" onClick={() => { setF({ ...f, counts: c }); if (f.target) save({ counts: c }); }} aria-pressed={f.counts === c}>{c}</button>)}</div></div>}
      <Err>{error}</Err>
    </div>
  );
}
