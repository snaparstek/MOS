import { useEffect, useMemo, useState } from 'react';
import { addDays, api, civil, hebrew, short, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { AddPersonal } from './Board';
import { FocusStep } from './Community';
import { Pivot, QuarterReview, ReadMission } from './Quarter';
import { CalendarStep, CommunityGoals, TeamStep, TenYear, ThreeYear } from './Summit';
import { IssueRank, IssueSolve } from './Tasks';
import { VisionFields } from './Vision';
import { AddTask, dueText, Empty, Err, inPlay, ItemTags, lookups, low, MEETING_NAMES, openMeeting, PersonSelect, Status, Steps, TaskLine, Trend } from './shared';

const STEPS: Record<string, string[]> = {
  weekly: ['Check-in', 'Track', 'Tasks', 'People', 'Issues', 'Your tasks', 'Close'],
  quarterly: ['Mission', 'Tracking', 'Issues', 'Pivot and set goals', 'People', 'Close'],
  summit: ['Vision and mission', '10-year plan', '3-year plan', 'Calendar', 'Community', 'Team', 'Close'],
};
const MINUTES: Record<string, number> = { weekly: 60, quarterly: 120, summit: 480 };
const ABOUT: Record<string, [string, string]> = {
  weekly: ['Tracking', 'Where everything stands, and what moves it forward. One hour, every week.'],
  quarterly: ['Pivoting', 'What we push, change and stop, and the number each item has to reach. Two hours, in the first week of the quarter.'],
  summit: ['Dates', 'What we are doing this year, and when. A full day in the summer.'],
};

export function Meetings() {
  const { snap, reload } = useSnap();
  const L = lookups(snap);
  const { busy, error, run } = useAction();
  const past = snap.meetings.filter((m) => m.closed === 'yes');
  const start = (type: string) => run(async () => { const r = await api('POST', '/meetings', { type }); await reload(); location.hash = `/meeting/${r.row.id}`; });
  const avg = (m: Row) => { const r = snap.meeting_ratings.filter((x) => x.meeting_id === m.id).map((x) => Number(x.rating)); return r.length ? (r.reduce((a, b) => a + b, 0) / r.length).toFixed(1).replace('.0', '') : ''; };
  return (
    <>
      <div className="head"><div><h1>Meetings</h1><span className="muted">Three meetings run the Mosed, and one thing defines each.</span></div></div>
      <Err>{error}</Err>
      <div className="three">
        {(['summit', 'quarterly', 'weekly'] as const).map((type) => {
          const running = openMeeting(snap, type), may = type === 'weekly' || snap.director;
          return (
            <section className="card col" key={type}>
              <h2>{MEETING_NAMES[type]}</h2>
              <div className="df-defines"><span><small>Defined by</small><strong>{ABOUT[type][0]}</strong></span></div>
              <p className="muted" style={{ margin: 0 }}>{ABOUT[type][1]}</p>
              {type === 'quarterly' && snap.calendar.dates[`q${snap.calendar.quarter}_meeting`] && <span className="small">This quarter: {civil(snap.calendar.dates[`q${snap.calendar.quarter}_meeting`])}</span>}
              {type === 'summit' && snap.calendar.dates.summit && <span className="small">Set for {civil(snap.calendar.dates.summit)}</span>}
              {running ? <a className="btn primary" style={{ marginTop: 'auto' }} href={`#/meeting/${running.id}`}>Join, started {short(running.date)}</a> : may ? <button className="btn" style={{ marginTop: 'auto' }} disabled={busy} onClick={() => start(type)}>Start</button> : <span className="small muted" style={{ marginTop: 'auto' }}>A director starts this one.</span>}
            </section>
          );
        })}
      </div>
      <section className="col" style={{ gap: 8 }}>
        <h2>On record</h2>
        {past.length ? <div className="list">{past.map((m) => { const c = snap.checkins.filter((x) => x.meeting_id === m.id); return <div className="item" key={m.id}><span className="grow"><strong>{MEETING_NAMES[m.type]}</strong> <span className="muted">· {civil(m.date)}</span><br /><span className="small muted">Led by {L.name(m.leader_id)}{c.length ? ` · ${c.filter((x) => x.status === 'on').length} on track, ${c.filter((x) => x.status === 'off').length} off track` : ''}</span></span>{avg(m) && <span className="small">{avg(m)} of 10</span>}</div>; })}</div> : <Empty>Your meetings will be listed here once they end.</Empty>}
      </section>
    </>
  );
}

export function Meeting({ id }: { id: string }) {
  const { snap, reload } = useSnap();
  const L = lookups(snap);
  const m = snap.meetings.find((x) => x.id === id);
  const { busy, error, run } = useAction();
  const [, tick] = useState(0);
  const skew = useMemo(() => snap.now - Date.now(), [snap.now]);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 20000); return () => clearInterval(t); }, []);
  if (!m) return <Empty>That meeting is no longer here. <a href="#/meetings">Go to Meetings</a></Empty>;
  const leads = snap.director || m.leader_id === snap.me.id, step = Number(m.step), names = STEPS[m.type];
  const go = (n: number) => run(async () => { await api('PATCH', `/meetings/${m.id}`, { step: n }); await reload(); scrollTo(0, 0); });
  const mins = Math.max(0, Math.floor((Date.now() + skew - Number(m.started_at)) / 60000));
  const props = { m, leads };
  const body = m.type === 'weekly'
    ? [<CheckIn {...props} />, <Track {...props} />, <TaskBoard {...props} />, <FocusStep />, <IssuesStep {...props} />, <YourTasks />, <Close {...props} />]
    : m.type === 'quarterly'
      ? [<ReadMission />, <QuarterReview />, <IssuesStep {...props} />, <Pivot />, <CommunityGoals behind />, <Close {...props} />]
      : [<VisionFields />, <TenYear />, <ThreeYear />, <CalendarStep />, <CommunityGoals />, <TeamStep />, <Close {...props} />];
  return (
    <>
      <div className="head"><div><h1>{MEETING_NAMES[m.type]}</h1><span className="muted">{civil(m.date)} · {hebrew(m.date)} · Quarter {m.quarter} · led by {L.name(m.leader_id)}</span></div>
        {m.closed !== 'yes' && leads && step === 1 && <button className="btn quiet" disabled={busy} onClick={() => confirm('Cancel this meeting? Its answers are removed.') && run(async () => { await api('DELETE', `/meetings/${m.id}`); location.hash = '/meetings'; await reload(); })}>Cancel meeting</button>}</div>
      <Steps names={names} at={m.closed === 'yes' ? 0 : step} go={leads && m.closed !== 'yes' ? go : undefined} right={m.closed !== 'yes' && m.date === snap.today ? <span className="small muted right">{mins} of {MINUTES[m.type]} min</span> : undefined} />
      <Err>{error}</Err>
      {m.closed === 'yes' ? <><div className="card col"><h2>This meeting has ended</h2><span className="muted">What was decided is in Tasks, on the Dashboard and on everyone’s board.</span><Rate m={m} /></div><YourTasks /></> : (
        <>
          {body[step - 1]}
          {leads && step < names.length && <div className="row"><button className="btn primary right" disabled={busy} onClick={() => go(step + 1)}>Next: {low(names[step])}</button></div>}
          {!leads && <span className="small muted">{L.name(m.leader_id)} moves the meeting on. Your page follows along.</span>}
        </>
      )}
    </>
  );
}

function CheckIn({ m, leads }: { m: Row; leads: boolean }) {
  const { snap, reload } = useSnap();
  const L = lookups(snap), q = snap.calendar.quarter;
  const { busy, error, run } = useAction();
  const all = snap.items.filter((i) => inPlay(i, q) && L.goalOf(i.id));
  const mine = all.filter((i) => i.owner_id === snap.me.id).sort((a, b) => Number(L.goalOf(b.id)?.priority === 'yes') - Number(L.goalOf(a.id)?.priority === 'yes'));
  const given = (id: string) => snap.checkins.find((c) => c.meeting_id === m.id && c.item_id === id)?.status || '';
  const [f, setF] = useState<Record<string, string>>({});
  const answer = (id: string) => f[id] || given(id);
  const owners = [...new Set(all.map((i) => i.owner_id))].filter(Boolean);
  const inAll = (p: string) => all.filter((i) => i.owner_id === p).every((i) => given(i.id));
  const unsaved = mine.some((i) => f[i.id] && f[i.id] !== given(i.id));
  return (
    <>
      <p className="lead">Is each item on track to reach its number by the end of Quarter {q}?</p>
      {mine.length ? <div className="checks">{mine.map((i) => { const g = L.goalOf(i.id)!; return (
        <div className="card col" key={i.id} style={{ gap: 10 }}>
          <div className="row" style={{ flexWrap: 'nowrap' }}><span className="stripe" style={{ background: L.color(i) }} aria-hidden="true" /><span className="grow"><strong style={{ fontSize: 16 }}>{i.name}</strong><br /><span className="row" style={{ gap: 6 }}><ItemTags item={i} priority={g.priority === 'yes'} /></span></span><span style={{ textAlign: 'right' }}><strong className="big">{g.target}</strong><br /><span className="small muted">{g.counts}</span></span></div>
          <div className="onoff" role="group" aria-label={i.name}><button className="btn on" aria-pressed={answer(i.id) === 'on'} onClick={() => setF({ ...f, [i.id]: 'on' })}>On track</button><button className="btn off" aria-pressed={answer(i.id) === 'off'} onClick={() => setF({ ...f, [i.id]: 'off' })}>Off track</button></div>
        </div>); })}</div> : <Empty>{all.length ? 'None of your items carries a goal this quarter, so there is nothing to answer.' : <>No item has a goal for Quarter {q} yet. Goals are set at the <a href="#/meetings">quarterly meeting</a>, or on the item itself in the <a href="#/dashboard">Dashboard</a>.</>}</Empty>}
      <Err>{error}</Err>
      {mine.length > 0 && <div className="row"><span className="muted">{mine.filter((i) => answer(i.id)).length} of {mine.length} answered</span><button className="btn primary right" disabled={busy || !unsaved} onClick={() => run(async () => { await api('POST', `/meetings/${m.id}/checkin`, { answers: f }); setF({}); await reload(); })}>{mine.every((i) => given(i.id)) && !unsaved ? 'Submitted' : 'Submit check-in'}</button></div>}
      {owners.length > 0 && <div className="row small">{owners.map((p) => <span key={p} className={`tag st ${inAll(p) ? 'on' : 'none'}`}>{L.name(p)}{inAll(p) ? ' is in' : ' is answering'}</span>)}{leads && <span className="muted">You can move on at any time.</span>}</div>}
    </>
  );
}

function Track({ m }: { m: Row }) {
  const { snap } = useSnap();
  const L = lookups(snap), q = snap.calendar.quarter;
  const status = (id: string) => snap.checkins.find((c) => c.meeting_id === m.id && c.item_id === id)?.status;
  const rank = (i: Row) => (status(i.id) === 'off' ? 0 : !status(i.id) ? 1 : 2);
  const items = snap.items.filter((i) => inPlay(i, q) && L.goalOf(i.id)).sort((a, b) => rank(a) - rank(b) || Number(L.goalOf(b.id)?.priority === 'yes') - Number(L.goalOf(a.id)?.priority === 'yes'));
  const [open, setOpen] = useState<string | null>(items.find((i) => status(i.id) === 'off')?.id || null);
  const n = (s?: string) => items.filter((i) => status(i.id) === s).length;
  return (
    <>
      <div className="row"><h2>{items.length} items</h2><span className="tag st on">{n('on')} on track</span><span className="tag st off">{n('off')} off track</span>{n(undefined) > 0 && <span className="tag st none">{n(undefined)} not reported</span>}</div>
      {items.length ? <div className="list">{items.map((i) => { const g = L.goalOf(i.id)!, tasks = snap.tasks.filter((t) => t.item_id === i.id && t.done !== 'yes' && t.personal !== 'yes'); return (
        <div key={i.id}>
          <button className="item" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? null : i.id)}>
            <span className="stripe" style={{ background: L.color(i) }} aria-hidden="true" />
            <span className="cells track"><span className="row" style={{ gap: 6 }}><strong>{i.name}</strong><ItemTags item={i} priority={g.priority === 'yes'} /></span><span>{L.name(i.owner_id)}</span><span><strong>{g.target}</strong> {g.counts}</span><span><Trend itemId={i.id} /></span><span><Status value={status(i.id)} /></span></span>
          </button>
          {open === i.id && <div className="more col">{status(i.id) === 'off' && <strong>What would put it back on track?</strong>}{tasks.map((t) => <TaskLine key={t.id} task={t} />)}{!tasks.length && <span className="small muted">No open tasks.</span>}<AddTask itemId={i.id} source="track" /></div>}
        </div>); })}</div> : <Empty>No item has a goal this quarter yet.</Empty>}
    </>
  );
}

const SOURCES: Record<string, string> = { track: 'Off-track discussion', system: 'Routine, due now', team: 'Added by the team', issue: 'An issue', people: 'People to focus on' };
function TaskBoard({ m }: { m: Row }) {
  const { snap, reload } = useSnap();
  const L = lookups(snap), limit = addDays(m.date, 3);
  const { busy, error, run } = useAction();
  const team = snap.tasks.filter((t) => t.personal !== 'yes' && t.source !== 'daily');
  const back = team.filter((t) => t.due_meeting && t.due_meeting <= limit && (t.done !== 'yes' || t.done_at === snap.today)), fresh = team.filter((t) => t.created >= m.date && t.due_meeting > limit && t.done !== 'yes' && !Number(t.times_missed));
  const moved = team.filter((t) => Number(t.times_missed) > 0 && t.done !== 'yes' && t.due_meeting > limit);
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  const need = fresh.filter((t) => !t.owner_id).length;
  return (
    <>
      <section className="col" style={{ gap: 8 }}>
        <h2>Due back today</h2>
        {back.length ? <div className="list">{back.map((t) => <TaskLine key={t.id} task={t} check={false}><span className="onoff small"><button className="btn on" aria-pressed={t.done === 'yes'} disabled={busy} onClick={() => act(() => api('PATCH', `/tasks/${t.id}`, { done: t.done !== 'yes' }))}>Done</button><button className="btn off" disabled={busy} onClick={() => act(() => api('POST', `/tasks/${t.id}/missed`))}>Not done</button></span></TaskLine>)}</div> : <Empty>Nothing left to go over.</Empty>}
        {moved.length > 0 && <span className="small muted">Moved to next week: {moved.map((t) => t.title).join(', ')}. After three misses a task is put on the issues list.</span>}
      </section>
      <section className="col" style={{ gap: 8 }}>
        <div className="row"><h2>New this week</h2><span className="small muted right">Every task leaves with an owner and a time frame</span></div>
        {fresh.length > 0 && <div className="list">{fresh.map((t) => <TaskLine key={t.id} task={t} check={false}><span className="small muted wide-only">{SOURCES[t.source] || ''}</span>{!t.owner_id && <PersonSelect width={120} label={`Owner of ${t.title}`} empty="Assign" value="" onChange={(owner_id) => owner_id && act(() => api('PATCH', `/tasks/${t.id}`, { owner_id }))} />}<span className="tag plain">{dueText(snap, t.due_meeting)}</span></TaskLine>)}</div>}
        <div className="card"><AddTask pickItem /></div>
        {need > 0 && <span className="small late">{need} {need === 1 ? 'task needs' : 'tasks need'} an owner.</span>}
        <span className="small muted">Open a task to split it, add subtasks or change when it comes back.</span>
      </section>
      <Err>{error}</Err>
    </>
  );
}

function IssuesStep({ m }: { m: Row; leads: boolean }) {
  const { snap } = useSnap();
  const [ranked, setRanked] = useState(false), [at, setAt] = useState<string | null>(null);
  const open = snap.issues.filter((i) => i.open === 'yes').sort((a, b) => Number(a.rank) - Number(b.rank));
  const issue = open.find((i) => i.id === at);
  const next = () => { const i = open.findIndex((x) => x.id === at); setAt(open[i + 1]?.id || null); };
  const L = lookups(snap);
  const finished = m.type === 'weekly' ? snap.items.filter((i) => i.key_date_civil && i.key_date_civil < m.date && i.key_date_civil >= addDays(m.date, -21) && i.rhythm === 'Annual') : [];
  return (
    <div className="two">
      <section className="col" style={{ gap: 8 }}><h2>Issues</h2><IssueRank current={at || undefined} onPick={(id) => { setRanked(true); setAt(id); }} /></section>
      <section className="col" style={{ gap: 12 }}>
        {!open.length ? null : !ranked ? <div className="card col"><h2>First, put them in order</h2><span className="muted">The most important goes on top. Then we take them one at a time, for as long as there is time. The rest wait for next week.</span><button className="btn primary" onClick={() => { setRanked(true); setAt(open[0].id); }}>Start with number 1</button></div>
          : issue ? <IssueSolve key={issue.id} issue={issue} onNext={next} /> : <Empty>That’s the end of the list.</Empty>}
        {finished.map((i) => <Debrief key={i.id} item={i} owner={L.name(i.owner_id)} />)}
      </section>
    </div>
  );
}

export function Debrief({ item, owner }: { item: Row; owner: string }) {
  const { snap, reload } = useSnap();
  const old = snap.debriefs.find((d) => d.item_id === item.id), notes = snap.issues.filter((i) => i.kind !== 'issue' && i.item_id === item.id && i.open === 'yes');
  const [f, setF] = useState({ worked: old?.worked || '', change: old?.change || '' });
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  return (
    <section className="card col">
      <div><h2>Debrief: {item.name}</h2><span className="small muted">{civil(item.key_date_civil)} · {owner}</span></div>
      {notes.length > 0 && <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{notes.map((n) => <li key={n.id}>{n.text}</li>)}</ul>}
      <label className="field"><span>What worked</span><textarea value={f.worked} onChange={(e) => { setF({ ...f, worked: e.target.value }); setSaved(false); }} /></label>
      <label className="field"><span>What to change</span><textarea value={f.change} onChange={(e) => { setF({ ...f, change: e.target.value }); setSaved(false); }} /></label>
      <div className="field"><span>What should happen every time?</span><AddTask itemId={item.id} placeholder="Add a routine for next year" /></div>
      <Err>{error}</Err>
      <div className="row"><button className="btn" disabled={busy} onClick={() => run(async () => { await api('POST', '/debriefs', { item_id: item.id, ...f }); for (const n of notes) await api('PATCH', `/issues/${n.id}`, { open: false }); await reload(); setSaved(true); })}>Save the debrief</button>{saved && <span className="small" role="status" style={{ color: 'var(--on)' }}>Saved</span>}</div>
    </section>
  );
}

function YourTasks() {
  const { snap, reload } = useSnap();
  const L = lookups(snap);
  const { busy, error, run } = useAction();
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  const mine = snap.tasks.filter((t) => t.owner_id === snap.me.id && t.done !== 'yes' && t.source !== 'daily' && t.personal !== 'yes'), personal = snap.tasks.filter((t) => t.personal === 'yes' && t.done !== 'yes');
  const days = Array.from({ length: 7 }, (_, i) => addDays(snap.today, i)).filter((d) => new Date(d + 'T12:00:00Z').getUTCDay() !== 6);
  const line = (t: Row) => `• ${t.title}${L.itemName(t.item_id) ? ` (${L.itemName(t.item_id)})` : ''}${t.day ? `, ${short(t.day)}` : ''}`;
  const mail = `mailto:${snap.me.email || ''}?subject=${encodeURIComponent('My tasks this week')}&body=${encodeURIComponent([...mine, ...personal].map(line).join('\n'))}`;
  const cal = (t: Row) => `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(t.title)}&dates=${t.day.replaceAll('-', '')}/${addDays(t.day, 1).replaceAll('-', '')}&details=${encodeURIComponent(L.itemName(t.item_id))}`;
  const Day = ({ t }: { t: Row }) => <div className="days" role="group" aria-label={`Day for ${t.title}`}>{days.map((d) => <button key={d} className="day" aria-pressed={t.day === d} disabled={busy} onClick={() => act(() => api('PATCH', `/tasks/${t.id}`, { day: t.day === d ? '' : d }))}>{new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })}</button>)}{t.day && <a className="small" href={cal(t)} target="_blank" rel="noreferrer">Add to Google Calendar</a>}</div>;
  return (
    <div className="two">
      <section className="col" style={{ gap: 8 }}>
        <div className="row"><h2>Your tasks this week</h2><span className="small muted right">{mine.filter((t) => t.accepted === 'yes').length} of {mine.length} accepted</span></div>
        {mine.length ? <div className="list">{mine.map((t) => <div key={t.id} className="pad col" style={{ gap: 8 }}><div className="row" style={{ flexWrap: 'nowrap' }}><span className="grow"><strong>{t.title}</strong><br /><span className="small muted">{[L.itemName(t.item_id), dueText(snap, t.due_meeting)].filter(Boolean).join(' · ')}</span></span><button className={`btn${t.accepted === 'yes' ? ' primary' : ''}`} aria-pressed={t.accepted === 'yes'} disabled={busy} onClick={() => act(() => api('PATCH', `/tasks/${t.id}`, { accepted: t.accepted !== 'yes' }))}>{t.accepted === 'yes' ? 'Accepted' : 'Accept'}</button></div><Day t={t} /></div>)}</div> : <Empty>No tasks for you this week.</Empty>}
        <Err>{error}</Err>
      </section>
      <section className="col" style={{ gap: 8 }}>
        <div className="row"><h2>Personal</h2><span className="small muted right">Only you see these</span></div>
        {personal.length > 0 && <div className="list">{personal.map((t) => <div key={t.id} className="pad col" style={{ gap: 8 }}><strong>{t.title}</strong><Day t={t} /></div>)}</div>}
        <AddPersonal />
        <a className="btn" href={mail}>Email me my list</a>
      </section>
    </div>
  );
}

function Rate({ m }: { m: Row }) {
  const { snap, reload } = useSnap();
  const mine = snap.meeting_ratings.find((r) => r.meeting_id === m.id && r.person_id === snap.me.id)?.rating;
  const { busy, error, run } = useAction();
  return (
    <div className="col" style={{ gap: 8 }}>
      <span>How well did today’s meeting run? 1 is poor, 10 is excellent.</span>
      <div className="days big" role="group" aria-label="Rate the meeting">{Array.from({ length: 10 }, (_, i) => String(i + 1)).map((n) => <button key={n} className="day" aria-pressed={mine === n} disabled={busy} onClick={() => run(async () => { await api('POST', `/meetings/${m.id}/rate`, { rating: n }); await reload(); })}>{n}</button>)}</div>
      {mine && <span className="small" role="status" style={{ color: 'var(--on)' }}>Your rating is in.</span>}
      <Err>{error}</Err>
    </div>
  );
}

function Close({ m, leads }: { m: Row; leads: boolean }) {
  const { snap, reload } = useSnap();
  const { busy, error, run } = useAction();
  const tasks = snap.tasks.filter((t) => t.personal !== 'yes' && t.source !== 'daily' && t.done !== 'yes'), rated = snap.meeting_ratings.filter((r) => r.meeting_id === m.id).length;
  const undone = m.type === 'weekly' ? tasks.filter((t) => t.due_meeting && t.due_meeting <= addDays(m.date, 3)) : [];
  return (
    <div className="two">
      <section className="col" style={{ gap: 8 }}>
        <h2>Who does what</h2>
        <div className="list">{snap.people.map((p) => { const mine = tasks.filter((t) => t.owner_id === p.id); return <div className="item" key={p.id}><span className="grow"><strong>{p.name}</strong><br /><span className="small muted">{mine.map((t) => t.title).join(', ') || 'Nothing this week'}</span></span><span className="num">{mine.length}</span></div>; })}</div>
      </section>
      <section className="card col">
        <h2>Rate the meeting</h2>
        <Rate m={m} />
        <span className="small muted">{rated} of {snap.people.length} rated</span>
        {undone.length > 0 && <span className="small late">{undone.length} {undone.length === 1 ? 'task that was' : 'tasks that were'} due will move to next week.</span>}
        {leads && <button className="btn primary" disabled={busy} onClick={() => run(async () => { await api('POST', `/meetings/${m.id}/close`); await reload(); })}>End the meeting</button>}
        <Err>{error}</Err>
      </section>
    </div>
  );
}
