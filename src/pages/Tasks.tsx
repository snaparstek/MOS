import { useState } from 'react';
import { api, short, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { AddIssue, ISSUE_KINDS } from './Board';
import { AddTask, Empty, Err, lookups, offsetText, patternText, TaskLine } from './shared';

export function Tasks() {
  const { snap, reload } = useSnap();
  const L = lookups(snap);
  const [who, setWho] = useState(''), [tab, setTab] = useState<'tasks' | 'routines' | 'done'>('tasks'), [add, setAdd] = useState(false);
  const { run, error } = useAction();
  const team = snap.tasks.filter((t) => t.personal !== 'yes' && t.source !== 'daily' && (!who || t.owner_id === who));
  const open = team.filter((t) => t.done !== 'yes').sort((a, b) => a.due_meeting.localeCompare(b.due_meeting)), done = team.filter((t) => t.done === 'yes');
  const routines = [...snap.recurrences.map((r) => ({ ...r, owner: r.owner_id, when: patternText(r.pattern) })), ...snap.templates.map((r) => ({ ...r, owner: r.usual_owner_id, when: offsetText(Number(r.offset_days)) }))].filter((r) => L.items.has((r as Row).item_id)) as Row[];
  return (
    <>
      <div className="head"><div><h1>Tasks</h1><span className="muted">{open.length} open · {routines.length} routines</span></div><button className="btn primary" onClick={() => setAdd(!add)}>{add ? 'Close' : 'New task'}</button></div>
      {add && <div className="card"><AddTask pickItem onDone={() => setAdd(false)} /></div>}
      <div className="row" role="group" aria-label="Show"><button className="pill" aria-pressed={tab === 'tasks'} onClick={() => setTab('tasks')}>Open</button><button className="pill" aria-pressed={tab === 'routines'} onClick={() => setTab('routines')}>Routines</button><button className="pill" aria-pressed={tab === 'done'} onClick={() => setTab('done')}>Done lately</button>
        {tab !== 'routines' && <select className="pill" aria-label="Owner" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Owner: all</option>{snap.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}</div>
      <Err>{error}</Err>
      {tab === 'routines' ? (
        routines.length ? <div className="list">{routines.map((r) => <div className="item" key={r.id}><span className="stripe" style={{ background: L.color(L.items.get(r.item_id)) }} aria-hidden="true" /><span className="grow"><strong>{r.title}</strong><br /><span className="small muted">{L.itemName(r.item_id)} · {L.name(r.owner) || L.name(L.items.get(r.item_id)!.owner_id) || 'No owner yet'}</span></span><span className="tag plain">{r.when}</span><button className="x" aria-label={`Remove ${r.title}`} onClick={() => confirm(`Remove the routine “${r.title}”?`) && run(async () => { await api('DELETE', `/routines/${r.id}`); await reload(); })}>×</button></div>)}</div> : <Empty>No routines yet. Add a task and choose Routine, and it will come back by itself.</Empty>
      ) : (tab === 'done' ? done : open).length ? <div className="list">{(tab === 'done' ? done : open).map((t) => <TaskLine key={t.id} task={t} />)}</div> : <Empty>{tab === 'done' ? 'Nothing finished in the last three weeks.' : 'No open tasks.'}</Empty>}
    </>
  );
}

export function Issues() {
  const { snap } = useSnap();
  const closed = snap.issues.filter((i) => i.open !== 'yes');
  return (
    <>
      <div className="head"><div><h1>Issues</h1><span className="muted">Add one any time. The team ranks them and solves them from the top at the weekly meeting.</span></div></div>
      <div className="card"><AddIssue /></div>
      <IssueRank />
      {closed.length > 0 && <details className="peek"><summary>Solved · {closed.length}</summary><div className="list" style={{ marginTop: 8 }}>{closed.map((i) => <div className="item" key={i.id}><span className="grow"><strong>{i.text}</strong>{i.problem && <><br /><span className="small muted">{i.problem}</span></>}</span><span className="small muted">{short(i.created)}</span></div>)}</div></details>}
    </>
  );
}

/** The open issues in order. Drag a row, or use the arrows. */
export function IssueRank({ current, onPick }: { current?: string; onPick?: (id: string) => void }) {
  const { snap, reload } = useSnap();
  const L = lookups(snap);
  const { run, error } = useAction();
  const open = snap.issues.filter((i) => i.open === 'yes').sort((a, b) => Number(a.rank) - Number(b.rank));
  const [drag, setDrag] = useState<string | null>(null);
  const [order, setOrder] = useState<string[] | null>(null);
  const shown = order ? (order.map((id) => open.find((i) => i.id === id)).filter(Boolean) as Row[]) : open;
  const save = (ids: string[]) => { setOrder(ids); run(async () => { await api('PUT', '/issues/rank', { ids }); await reload(); }).then(() => setOrder(null)); };
  const move = (id: string, to: number) => { const ids = shown.map((i) => i.id).filter((x) => x !== id); ids.splice(to, 0, id); return ids; };
  if (!open.length) return <Empty>No open issues.</Empty>;
  return (
    <>
      <Err>{error}</Err>
      <div className="list">
        {shown.map((i, n) => (
          <div className={`item${current === i.id ? ' now' : ''}`} key={i.id} draggable onDragStart={() => setDrag(i.id)} onDragEnd={() => { if (order) save(order); setDrag(null); }} onDragOver={(e) => { if (!drag) return; e.preventDefault(); if (drag !== i.id) setOrder(move(drag, n)); }} style={{ opacity: drag === i.id ? 0.5 : 1 }}>
            <span className="num" aria-hidden="true">{n + 1}</span>
            <button className="grow bare" onClick={() => onPick?.(i.id)} disabled={!onPick}><strong>{i.text}</strong><br /><span className="small muted">{[i.kind !== 'issue' ? ISSUE_KINDS[i.kind] : '', L.itemName(i.item_id), i.raised_by ? `Raised by ${L.name(i.raised_by)}` : 'Suggested by the app', short(i.created)].filter(Boolean).join(' · ')}</span></button>
            <button className="x" aria-label={`Move up: ${i.text}`} disabled={!n} onClick={() => save(move(i.id, n - 1))}>↑</button><button className="x" aria-label={`Move down: ${i.text}`} disabled={n === shown.length - 1} onClick={() => save(move(i.id, n + 1))}>↓</button>
          </div>
        ))}
      </div>
    </>
  );
}

/** One issue at a time: name it, list ways to solve it, decide what gets done. */
export function IssueSolve({ issue, onNext }: { issue: Row; onNext: () => void }) {
  const { snap, reload } = useSnap();
  const [f, setF] = useState({ problem: issue.problem, ideas: issue.ideas });
  const { busy, error, run, save: keep } = useAction();
  const save = (patch: object) => api('PATCH', `/issues/${issue.id}`, { ...f, ...patch });
  const made = snap.tasks.filter((t) => t.source === 'issue' && t.created === snap.today && (!issue.item_id || t.item_id === issue.item_id));
  return (
    <section className="card col">
      <h2>{issue.text}</h2>
      <label className="field"><span>1. Name the problem</span><textarea value={f.problem} placeholder="What is really going on?" onChange={(e) => setF({ ...f, problem: e.target.value })} onBlur={() => keep(() => save({}))} /></label>
      <label className="field"><span>2. Ways to solve it</span><textarea value={f.ideas} placeholder="One on each line" onChange={(e) => setF({ ...f, ideas: e.target.value })} onBlur={() => keep(() => save({}))} /></label>
      <div className="field"><span>3. What will be done about it?</span>{made.map((t) => <TaskLine key={t.id} task={t} check={false} />)}<AddTask itemId={issue.item_id} pickItem source="issue" placeholder="Add a task, if it needs one" /></div>
      <Err>{error}</Err>
      <div className="row"><button className="btn primary" disabled={busy} onClick={() => run(async () => { await save({ open: false }); await reload(); onNext(); })}>Solved</button><button className="btn quiet" disabled={busy} onClick={() => run(async () => { await save({}); await reload(); onNext(); })}>Leave it for next week</button></div>
    </section>
  );
}
