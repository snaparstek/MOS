import { useState, type FormEvent } from 'react';
import { api, civil, hebrew, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { carriesGoal, Empty, Err, inPlay, ItemSelect, ItemTags, lookups, MEETING_NAMES, Mic, nextMeeting, openMeeting, planningQuarter, TaskLine, Trend } from './shared';

export function Board() {
  const { snap, reload } = useSnap();
  const L = lookups(snap), q = snap.calendar.quarter, me = snap.me.id;
  const { run, error } = useAction();
  const meeting = openMeeting(snap), next = nextMeeting(snap);
  const mine = snap.items.filter((i) => i.owner_id === me && i.active === 'yes');
  const now = mine.filter((i) => !i.live_quarter || Number(i.live_quarter) === q), planning = mine.filter((i) => i.rhythm === 'Annual' && i.live_quarter && planningQuarter(Number(i.live_quarter)) === q && Number(i.live_quarter) !== q);
  const tasks = snap.tasks.filter((t) => t.owner_id === me && t.source !== 'daily' && t.personal !== 'yes' && (!t.start || t.start <= next));
  const due = tasks.filter((t) => t.due_meeting <= next), later = tasks.filter((t) => t.due_meeting > next && t.done !== 'yes');
  const personal = snap.tasks.filter((t) => t.personal === 'yes');
  const daily = snap.recurrences.filter((r) => r.pattern === 'day' && (r.owner_id || L.items.get(r.item_id)?.owner_id) === me && L.items.get(r.item_id)?.active === 'yes');
  const doneToday = (id: string) => snap.tasks.some((t) => t.source === 'daily' && t.routine_id === id);
  const row = (i: Row, note?: string) => {
    const goal = L.goalOf(i.id);
    return (
      <div className="item" key={i.id}>
        <span className="stripe" style={{ background: L.color(i) }} aria-hidden="true" />
        <span className="grow"><strong>{i.name}</strong><br /><span className="row" style={{ gap: 6, marginTop: 2 }}><ItemTags item={i} priority={goal?.priority === 'yes'} />{note && <span className="small muted">{note}</span>}</span></span>
        {carriesGoal(i) ? <span style={{ textAlign: 'right' }}>{goal ? <><strong style={{ font: "600 18px 'Space Grotesk', sans-serif" }}>{goal.target}</strong> <span className="small muted">{goal.counts}</span></> : <span className="small muted">No goal yet</span>}<br /><Trend itemId={i.id} /></span> : <span className="small muted">Runs on tasks</span>}
      </div>
    );
  };
  return (
    <>
      <div className="head"><div><span className="muted">{civil(snap.today)} · {hebrew(snap.today)} · Quarter {q}</span><h1>My board</h1></div>
        <div className="row">{meeting && <a className="btn primary" href={`#/meeting/${meeting.id}`}>Join the {MEETING_NAMES[meeting.type].toLowerCase()}</a>}</div></div>
      <Err>{error}</Err>
      <div className="two">
        <div className="col" style={{ gap: 18 }}>
          <section className="col" style={{ gap: 8 }}>
            <div className="row"><h2>Due at the meeting</h2><span className="small muted right">{civil(next).replace(/, \d+$/, '')}</span></div>
            {due.length ? <div className="list">{due.sort((a, b) => a.done.localeCompare(b.done)).map((t) => <TaskLine key={t.id} task={t} />)}</div> : <Empty>Nothing due. You’re all set for the next meeting.</Empty>}
            {later.length > 0 && <details className="peek"><summary>Later · {later.length}</summary><div className="list" style={{ marginTop: 8 }}>{later.map((t) => <TaskLine key={t.id} task={t} />)}</div></details>}
          </section>
          {daily.length > 0 && (
            <section className="col" style={{ gap: 8 }}>
              <div className="row"><h2>Today</h2><span className="small muted right">{daily.filter((r) => doneToday(r.id)).length} of {daily.length} done</span></div>
              <div className="list">{daily.map((r) => <label className="item" key={r.id}><input type="checkbox" className="tick" checked={doneToday(r.id)} onChange={(e) => run(async () => { await api('POST', `/routines/${r.id}/today`, { done: e.target.checked }); await reload(); })} /><span className="grow"><strong style={{ textDecoration: doneToday(r.id) ? 'line-through' : undefined }}>{r.title}</strong><br /><span className="small muted">{L.itemName(r.item_id)}</span></span></label>)}</div>
            </section>
          )}
          <section className="col" style={{ gap: 8 }}>
            <div className="row"><h2>Personal</h2><span className="small muted right">Only you see these</span></div>
            {personal.length > 0 && <div className="list">{personal.map((t) => <TaskLine key={t.id} task={t} />)}</div>}
            <AddPersonal />
          </section>
        </div>
        <div className="col" style={{ gap: 18 }}>
          <section className="col" style={{ gap: 8 }}>
            <h2>My items this quarter</h2>
            {now.length ? <div className="list">{now.sort((a, b) => Number(inPlay(b, q)) - Number(inPlay(a, q))).map((i) => row(i))}</div> : <Empty>Nothing on your list this quarter.</Empty>}
          </section>
          {planning.length > 0 && <section className="col" style={{ gap: 8 }}><h2>Planning this quarter</h2><div className="list">{planning.map((i) => row(i, `for Quarter ${i.live_quarter}`))}</div></section>}
          <section className="col" style={{ gap: 8 }}>
            <h2>For the next meeting</h2>
            <AddIssue />
            {snap.issues.filter((i) => i.open === 'yes' && i.raised_by === me).length > 0 && <div className="list">{snap.issues.filter((i) => i.open === 'yes' && i.raised_by === me).map((i) => <div className="item" key={i.id}><span className="grow">{i.text}<br /><span className="small muted">{[ISSUE_KINDS[i.kind], L.itemName(i.item_id)].filter(Boolean).join(' · ')}</span></span></div>)}</div>}
          </section>
        </div>
      </div>
    </>
  );
}

export function AddPersonal() {
  const { reload } = useSnap();
  const [title, setTitle] = useState('');
  const { busy, error, run } = useAction();
  const submit = (e: FormEvent) => { e.preventDefault(); run(async () => { await api('POST', '/tasks', { title, personal: true }); setTitle(''); await reload(); }); };
  return <><form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={submit}><input className="input grow" placeholder="Add a personal task" aria-label="Add a personal task" value={title} onChange={(e) => setTitle(e.target.value)} required /><Mic onText={(t) => setTitle((x) => `${x} ${t}`.trim())} /><button className="btn" disabled={busy}>Add</button></form><Err>{error}</Err></>;
}

export const ISSUE_KINDS: Record<string, string> = { issue: 'Issue', feedback: 'For next year', template: 'Routine to add' };
/** Something to bring to the meeting: an issue, a note for next year, or a routine worth adding. */
export function AddIssue({ onlyIssue }: { onlyIssue?: boolean }) {
  const { reload } = useSnap();
  const [f, setF] = useState({ kind: 'issue', text: '', item_id: '' });
  const { busy, error, run } = useAction();
  const submit = (e: FormEvent) => { e.preventDefault(); run(async () => { await api('POST', '/issues', f); setF({ ...f, text: '' }); await reload(); }); };
  return (
    <form className="col" style={{ gap: 8 }} onSubmit={submit}>
      {!onlyIssue && <div className="row" role="group" aria-label="What is it?">{Object.entries(ISSUE_KINDS).map(([k, l]) => <button type="button" key={k} className="pill" aria-pressed={f.kind === k} onClick={() => setF({ ...f, kind: k })}>{l}</button>)}</div>}
      <div className="row" style={{ flexWrap: 'nowrap' }}><input className="input grow" placeholder={f.kind === 'issue' ? 'What needs to be talked through?' : f.kind === 'feedback' ? 'What should we do differently next year?' : 'What should happen every time?'} aria-label={ISSUE_KINDS[f.kind]} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} required /><Mic onText={(t) => setF((x) => ({ ...x, text: `${x.text} ${t}`.trim() }))} /></div>
      <div className="row"><span className="grow" style={{ minWidth: 160 }}><ItemSelect value={f.item_id} empty={f.kind === 'issue' ? 'About an item (optional)' : 'Choose the item'} onChange={(item_id) => setF({ ...f, item_id })} /></span><button className="btn" disabled={busy}>Add</button></div>
      <Err>{error}</Err>
    </form>
  );
}
