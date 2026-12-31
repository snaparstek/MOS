import { useState } from 'react';
import { api, civil, dateName, hebrew, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { useCommunity, LevelTag, Member } from './Community';
import { DreamBoard } from './Dreams';
import { PlanList } from './Vision';
import { DateField, Empty, Err, lookups } from './shared';

export const TenYear = () => <><p className="lead">Go over every dream. The ones we choose move up into the 10-year plan.</p><DreamBoard compact /><PlanList horizon="10" /></>;
export const ThreeYear = () => <><p className="lead">What on the 10-year plan is now within reach? Draw it down.</p><div className="two"><PlanList horizon="10" down="3" /><PlanList horizon="3" down="1" /></div></>;

const CLOSES = ['', 'closes after Tishrei', 'closes after Yud Shevat', 'closes after Pesach', 'closes after Gimmel Tammuz'];

/** What we are doing next year, and when. Locking it copies every event that stays into the new year. */
export function CalendarStep() {
  const { snap, reload } = useSnap();
  const L = lookups(snap), next = snap.calendar.year + 1, can = snap.director;
  const { busy, error, run } = useAction();
  const [off, setOff] = useState<string[]>(snap.items.filter((i) => i.ends === 'yes').map((i) => i.id)), [done, setDone] = useState('');
  const annual = snap.items.filter((i) => i.rhythm === 'Annual').sort((a, b) => (a.key_date_civil || '9').localeCompare(b.key_date_civil || '9'));
  const copyOf = (i: Row) => snap.next_items.find((n) => n.copied_from === i.id);
  const infra = snap.items.filter((i) => i.type === 'Infrastructure' && i.rhythm !== 'Annual' && i.active === 'yes');
  const set = (key: string, date: string) => run(async () => { await api('PUT', `/calendar/${next}`, { dates: { [key]: date } }); await reload(); });
  const setItem = (i: Row, key_date: string) => run(async () => { await api('PATCH', `/rows/Items/${i.id}`, { key_date }); await reload(); });
  return (
    <>
      <div className="row"><div className="grow"><h2>Calendar for {next}</h2><span className="muted">What we are doing, and when</span></div>{can && <button className="btn primary" disabled={busy} onClick={() => run(async () => { const r = await api('POST', '/summit/lock', { off }); await reload(); setDone(r.copied ? `Locked. ${r.copied} ${r.copied === 1 ? 'event is' : 'events are'} set for ${r.year}, with their routines.` : `The calendar for ${r.year} is up to date.`); })}>Lock the 1-year plan</button>}</div>
      <Err>{error}</Err>{done && <div className="note" role="status">{done}</div>}
      <section className="card col">
        <div><h2>Quarters and quarterly meetings</h2><span className="small muted">Each quarter closes after a big event. Change any date.</span></div>
        <div className="quarters">{snap.calendar.next.map((q) => (
          <div className="col" key={q.quarter} style={{ gap: 6 }}><strong>Quarter {q.quarter}</strong><span className="small muted">{CLOSES[q.quarter]}</span>
            <label className="field"><span>Opens · {hebrew(q.start)}</span><input type="date" value={q.start} disabled={!can || busy} onChange={(e) => e.target.value && set(`q${q.quarter}_start`, e.target.value)} /></label>
            <label className="field"><span>Quarterly meeting</span><input type="date" min={q.start} max={q.end} value={snap.calendar.next_dates[`q${q.quarter}_meeting`] || ''} disabled={!can || busy} onChange={(e) => set(`q${q.quarter}_meeting`, e.target.value)} /></label></div>))}
          <div className="col" style={{ gap: 6 }}><strong>Annual summit</strong><span className="small muted">Sometime in the summer</span><label className="field"><span>Next summit</span><input type="date" value={snap.calendar.next_dates.summit || ''} disabled={!can || busy} onChange={(e) => set('summit', e.target.value)} /></label></div>
        </div>
      </section>
      <section className="col" style={{ gap: 8 }}>
        <div className="row"><h2>Events and dates</h2><span className="small muted right">{annual.length} this year · {annual.length - off.length} stay · {off.length} come off</span></div>
        {annual.length ? <div className="list">{annual.map((i) => { const out = off.includes(i.id), copy = copyOf(i); return (
          <div className="item wraps" key={i.id}><span className="stripe" style={{ background: L.color(i) }} aria-hidden="true" /><span className="grow" style={{ minWidth: 180 }}><strong style={{ textDecoration: out ? 'line-through' : undefined }}>{i.name}</strong><br /><span className="small muted">{copy ? `Set for ${dateName(copy.key_date) || 'a date to choose'}${copy.key_date_civil ? ` · ${civil(copy.key_date_civil)}` : ''}` : L.name(i.owner_id)}</span></span>
            {copy ? <DateField value={copy.key_date} disabled={!can} onChange={(d) => setItem(copy, d)} /> : <span className="muted">{dateName(i.key_date) || 'No date yet'}</span>}
            {copy ? <span className="tag st on">Set</span> : <button className="pill" aria-pressed={!out} disabled={!can} onClick={() => setOff(out ? off.filter((x) => x !== i.id) : [...off, i.id])}>{out ? 'Comes off' : 'Stays'}</button>}</div>); })}</div> : <Empty>No annual events yet.</Empty>}
        <span className="small muted">Something new for {next}? Add it in the <a href="#/dashboard">Dashboard</a>, or turn a dream into an item on the <a href="#/dreams">Dream board</a>.</span>
      </section>
      {infra.length > 0 && <section className="col" style={{ gap: 8 }}><div><h2>Infrastructure</h2><span className="small muted">The date each must be done by</span></div><div className="list">{infra.map((i) => <div className="item wraps" key={i.id}><span className="stripe" style={{ background: L.color(i) }} aria-hidden="true" /><span className="grow" style={{ minWidth: 180 }}><strong>{i.name}</strong><br /><span className="small muted">{L.name(i.owner_id)}</span></span><DateField value={i.key_date} disabled={!can} onChange={(d) => setItem(i, d)} /></div>)}</div></section>}
    </>
  );
}

/** Goals for people. At the summit everyone is gone over; at a quarterly meeting, only those not on the way to their goal. */
export function CommunityGoals({ behind }: { behind?: boolean }) {
  const { snap } = useSnap();
  const { data, error, load } = useCommunity();
  const [open, setOpen] = useState<string | null>(null), [q, setQ] = useState('');
  if (!snap.director) return <Empty>The directors go over this part together.</Empty>;
  if (error) return <Err>{error}</Err>;
  if (!data) return <span className="muted">Loading…</span>;
  const start = snap.calendar.quarters[0].start, end = snap.calendar.quarters[3].end;
  const part = Math.min(1, Math.max(0, (Date.parse(snap.today) - Date.parse(start)) / (Date.parse(end) - Date.parse(start))));
  const n = (m: Row) => data.touches.filter((t) => t.member_id === m.id && t.date >= start).length;
  const late = (m: Row) => (m.goal_touches && n(m) < Math.floor(Number(m.goal_touches) * part)) || (m.goal_level && Number(m.level) < Number(m.goal_level) && part > 0.5);
  const list = data.members.filter((m) => (behind ? late(m) : true) && m.name.toLowerCase().includes(q.toLowerCase()));
  const person = data.members.find((m) => m.id === open);
  return (
    <>
      <div className="row"><h2>{behind ? 'People not reaching their goal' : 'A goal for the year'}</h2><span className="muted">{behind ? `${list.length} of ${data.members.filter((m) => m.goal_level || m.goal_touches).length} with a goal` : `${data.members.filter((m) => m.goal_level || m.goal_touches).length} of ${data.members.length} have one`}</span></div>
      {!behind && <input className="input" style={{ maxWidth: 320 }} placeholder="Find a person" aria-label="Find a person" value={q} onChange={(e) => setQ(e.target.value)} />}
      {list.length ? <div className="list">{list.map((m) => <button className="item" key={m.id} onClick={() => setOpen(m.id)}><span className="grow"><strong>{m.name}</strong></span><LevelTag level={m.level} /><span className="small muted" style={{ width: 170, textAlign: 'right' }}>{m.goal_level || m.goal_touches ? `Goal: ${[m.goal_level && `level ${m.goal_level}`, m.goal_touches && `${n(m)} of ${m.goal_touches} touches`].filter(Boolean).join(', ')}` : 'No goal yet'}</span></button>)}</div> : <Empty>{behind ? 'Everyone with a goal is on the way to it.' : 'No one here yet. Add people under Community advancement.'}</Empty>}
      {person && <Member member={person} data={data} reload={load} onClose={() => setOpen(null)} />}
    </>
  );
}

export function TeamStep() {
  const { snap } = useSnap();
  const mine = (pid: string) => snap.items.filter((i) => i.owner_id === pid && i.active === 'yes');
  const score = (i: Row) => { const r = snap.ratings.find((x) => x.root === i.root && x.person_id === i.owner_id); return r ? Number(r.passion) + Number(r.competence) : null; };
  return (
    <>
      <p className="lead">{snap.director ? 'Where does the work fit the person, and where should it move? If someone is overwhelmed, it’s time to hire.' : 'Go over your own scores. The directors see everyone’s.'}</p>
      <div className="three">{snap.people.filter((p) => mine(p.id).length && (snap.director || p.id === snap.me.id)).map((p) => { const all = mine(p.id), s = all.map((i) => ({ i, s: score(i) })).filter((x) => x.s !== null) as Array<{ i: Row; s: number }>, low = s.filter((x) => x.s < 60).sort((a, b) => a.s - b.s); return (
        <section className="card col" key={p.id} style={{ gap: 8 }}><div className="row"><h2>{p.name}</h2><strong className="right big">{s.length ? `${Math.round(s.reduce((a, b) => a + b.s, 0) / s.length)}%` : '—'}</strong></div><span className="small muted">{all.length} items · {snap.roles.filter((r) => r.holder_id === p.id).length} roles · {s.length} scored</span>
          {low.length > 0 && <ul className="plan">{low.slice(0, 6).map((x) => <li key={x.i.id}><span className="grow">{x.i.name}</span><span className="small late">{x.s}%</span></li>)}</ul>}
          {snap.roles.some((r) => r.holder_id === p.id && r.temporary === 'yes') && <span className="small">Looking to hand over: {snap.roles.filter((r) => r.holder_id === p.id && r.temporary === 'yes').map((r) => r.name).join(', ')}</span>}</section>); })}</div>
      <div className="row"><a className="btn" href="#/alignment">Alignment, item by item</a>{snap.director && <a className="btn" href="#/people">Move roles</a>}{snap.director && <a className="btn" href="#/hiring">Hiring</a>}</div>
    </>
  );
}
