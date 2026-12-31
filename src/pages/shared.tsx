import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { addDays, api, dateName, daysBetween, HEBREW_MONTHS, short, type Row, type Snapshot } from '../api';
import { useAction, useSnap } from '../App';

/** Quick look-ups over a snapshot. */
export function lookups(snap: Snapshot) {
  const by = (rows: Row[]) => new Map(rows.map((r) => [r.id, r]));
  const people = by(snap.people), roles = by(snap.roles), departments = by(snap.departments), items = by(snap.items);
  const goalOf = (itemId: string, quarter = snap.calendar.quarter, year = snap.calendar.year) =>
    snap.goals.find((g) => g.item_id === itemId && g.year === String(year) && g.quarter === String(quarter));
  return {
    people, roles, departments, items, goalOf,
    name: (id: string) => people.get(id)?.name || '',
    itemName: (id: string) => items.get(id)?.name || '',
    color: (item?: Row) => departments.get(item?.department_id || '')?.color || '#9AA3B2',
  };
}

export const TYPES = ['Project', 'Infrastructure', 'Product', 'Campaign', 'System'];
export const RHYTHMS = ['Daily', 'Weekly', 'Monthly', 'Seasonal', 'Annual', 'One-time', 'As needed'];
export const carriesGoal = (item: Row) => !(item.type === 'Project' && (item.rhythm === 'Weekly' || item.rhythm === 'Daily')) && !(item.rhythm === 'As needed' && item.type !== 'Campaign');
export const planningQuarter = (live: number) => (live === 1 ? 4 : live - 1);
/** What the weekly meeting asks about: active, with a number, and either happening or being planned this quarter. */
export const inPlay = (i: Row, q: number) => i.active === 'yes' && carriesGoal(i) && (!i.live_quarter || Number(i.live_quarter) === q || (i.rhythm === 'Annual' && planningQuarter(Number(i.live_quarter)) === q));

export function ItemTags({ item, priority }: { item: Row; priority?: boolean }) {
  return (
    <>
      <span className={`tag ${item.type}`}>{item.type}</span>
      <span className="tag plain">{item.rhythm}</span>
      {priority && <span className="tag priority">Priority</span>}
    </>
  );
}

export const openMeeting = (snap: Snapshot, type?: string) => snap.meetings.find((m) => m.closed !== 'yes' && (!type || m.type === type));
export const MEETING_NAMES: Record<string, string> = { weekly: 'Weekly meeting', quarterly: 'Quarterly meeting', summit: 'Annual summit' };
/** The next weekly meeting after today, by the day set in Settings. */
export function nextMeeting(snap: Snapshot) {
  const day = Number(snap.mosed.meeting_day || 1), from = addDays(snap.today, openMeeting(snap) ? 4 : 1);
  return addDays(from, (day - new Date(from + 'T12:00:00Z').getUTCDay() + 7) % 7);
}
export function dueText(snap: Snapshot, due: string) {
  if (!due) return '';
  const weeks = Math.round(daysBetween(nextMeeting(snap), due) / 7);
  return due <= snap.today ? 'Due now' : weeks <= 0 ? 'Next meeting' : `In ${weeks + 1} weeks`;
}

/** Speaking instead of typing, where the browser can listen. */
export function Mic({ onText, label = 'Speak' }: { onText: (t: string) => void; label?: string }) {
  const Rec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const [on, setOn] = useState(false);
  const rec = useRef<any>(null);
  useEffect(() => () => rec.current?.abort(), []);
  if (!Rec) return null;
  const start = () => {
    if (on) { rec.current?.stop(); return; }
    const r = new Rec();
    r.lang = 'en-US'; r.interimResults = false;
    r.onresult = (e: any) => onText(Array.from(e.results).map((x: any) => x[0].transcript).join(' ').trim());
    r.onend = r.onerror = () => setOn(false);
    rec.current = r; r.start(); setOn(true);
  };
  return <button type="button" className={`mic${on ? ' on' : ''}`} aria-label={on ? 'Stop listening' : label} title={on ? 'Stop listening' : label} onClick={start}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg></button>;
}

export const PersonSelect = ({ value, onChange, label, empty = 'Choose', width }: { value: string; onChange: (v: string) => void; label: string; empty?: string; width?: number }) => {
  const { snap } = useSnap();
  return <select className="input" style={{ width }} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}><option value="">{empty}</option>{snap.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>;
};
export const ItemSelect = ({ value, onChange, label = 'Item', empty = 'No item' }: { value: string; onChange: (v: string) => void; label?: string; empty?: string }) => {
  const { snap } = useSnap();
  return (
    <select className="input" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}><option value="">{empty}</option>
      {snap.departments.map((d) => { const mine = snap.items.filter((i) => i.department_id === d.id && i.active === 'yes'); return mine.length ? <optgroup key={d.id} label={d.name}>{mine.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup> : null; })}
    </select>
  );
};
export const WhenSelect = ({ value, onChange }: { value: number; onChange: (v: number) => void }) => (
  <select className="input" style={{ width: 150 }} aria-label="Comes back" value={value} onChange={(e) => onChange(Number(e.target.value))}><option value={1}>Next meeting</option>{[2, 3, 4, 6, 8, 12].map((n) => <option key={n} value={n}>In {n} weeks</option>)}</select>
);

/** A Hebrew or an English date, kept the way items keep it. */
export function DateField({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const heb = /^H:(\d+) (.+)$/.exec(value);
  const [kind, setKind] = useState(heb ? 'hebrew' : value ? 'civil' : 'none');
  const day = heb?.[1] || '1', month = heb?.[2] || 'Tishri';
  return (
    <div className="row">
      <select className="input" style={{ width: 140 }} aria-label="Kind of date" value={kind} disabled={disabled} onChange={(e) => { setKind(e.target.value); onChange(e.target.value === 'hebrew' ? 'H:1 Tishri' : ''); }}><option value="none">No date</option><option value="hebrew">Hebrew date</option><option value="civil">English date</option></select>
      {kind === 'hebrew' && <><input className="input" style={{ width: 66 }} type="number" min={1} max={30} aria-label="Day" value={day} disabled={disabled} onChange={(e) => onChange(`H:${e.target.value || 1} ${month}`)} /><select className="input" style={{ width: 120 }} aria-label="Month" value={month} disabled={disabled} onChange={(e) => onChange(`H:${day} ${e.target.value}`)}>{HEBREW_MONTHS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></>}
      {kind === 'civil' && <input className="input" style={{ width: 160 }} type="date" aria-label="Date" value={heb ? '' : value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}

const PATTERNS: Array<[string, string]> = [['day', 'Every day'], ['week', 'Every week'], ['2weeks', 'Every 2 weeks'], ['month', 'Every month'], ['year', 'Every year']];
export const patternText = (p: string) => PATTERNS.find((x) => x[0] === p)?.[1] || '';
export function offsetText(days: number) {
  if (!days) return 'On the day';
  const n = Math.abs(days), unit = n % 7 === 0 ? [n / 7, 'week'] : [n, 'day'];
  return `${unit[0]} ${unit[1]}${unit[0] === 1 ? '' : 's'} ${days < 0 ? 'before' : 'after'}`;
}

/** Writing a task or a routine. A task is done once; a routine keeps coming back. */
export function AddTask({ itemId = '', source = 'team', pickItem, onDone, placeholder = 'What needs to be done?' }: { itemId?: string; source?: string; pickItem?: boolean; onDone?: () => void; placeholder?: string }) {
  const { snap, reload } = useSnap();
  const [f, setF] = useState({ title: '', item_id: itemId, owner_id: snap.me.id, weeks: 1, kind: 'task', pattern: 'week', before: '14' });
  const { busy, error, run } = useAction();
  const item = snap.items.find((i) => i.id === (itemId || f.item_id));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (f.kind === 'task') await api('POST', '/tasks', { title: f.title, item_id: itemId || f.item_id, owner_id: f.owner_id, weeks: f.weeks, source });
      else await api('POST', '/routines', { title: f.title, item_id: itemId || f.item_id, owner_id: f.owner_id, ...(f.pattern === 'before' ? { offset_days: -Number(f.before || 0) } : { pattern: f.pattern }) });
      setF({ ...f, title: '' }); await reload(); onDone?.();
    });
  };
  return (
    <form className="col addtask" style={{ gap: 8 }} onSubmit={submit}>
      <div className="row" style={{ flexWrap: 'nowrap' }}><input className="input grow" placeholder={placeholder} aria-label={placeholder} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required /><Mic label="Say the task" onText={(t) => setF((x) => ({ ...x, title: `${x.title} ${t}`.trim() }))} /></div>
      <div className="row">
        {pickItem && !itemId && <span className="grow" style={{ minWidth: 150 }}><ItemSelect value={f.item_id} onChange={(item_id) => setF({ ...f, item_id })} /></span>}
        <PersonSelect width={130} label="Owner" value={f.owner_id} onChange={(owner_id) => setF({ ...f, owner_id })} />
        <select className="input" style={{ width: 110 }} aria-label="Task or routine" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="task">Task</option><option value="routine">Routine</option></select>
        {f.kind === 'task' ? <WhenSelect value={f.weeks} onChange={(weeks) => setF({ ...f, weeks })} /> : (
          <>
            <select className="input" style={{ width: 150 }} aria-label="How often" value={f.pattern} onChange={(e) => setF({ ...f, pattern: e.target.value })}>{PATTERNS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}{item?.key_date && <option value="before">Before {dateName(item.key_date)}</option>}</select>
            {f.pattern === 'before' && <label className="row small"><input className="input" style={{ width: 66 }} type="number" min={0} aria-label="Days before" value={f.before} onChange={(e) => setF({ ...f, before: e.target.value })} />days before</label>}
          </>
        )}
        <button className="btn primary" disabled={busy}>Add</button>
      </div>
      {error && <div className="err" role="alert">{error}</div>}
    </form>
  );
}

export function TaskLine({ task, children, check = true }: { task: Row; children?: ReactNode; check?: boolean }) {
  const { snap, reload } = useSnap();
  const L = lookups(snap), item = L.items.get(task.item_id), missed = Number(task.times_missed || 0), done = task.done === 'yes';
  const [open, setOpen] = useState(false);
  const { busy, error, run } = useAction();
  const subs = snap.subtasks.filter((s) => s.task_id === task.id);
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  return (
    <div className="task">
      <div className="item">
        {check && <input type="checkbox" className="tick" aria-label={`Done: ${task.title}`} checked={done} disabled={busy} onChange={(e) => act(() => api('PATCH', `/tasks/${task.id}`, { done: e.target.checked }))} />}
        <button className="grow bare" aria-expanded={open} onClick={() => setOpen(!open)}>
          <strong style={{ textDecoration: done ? 'line-through' : undefined, opacity: done ? 0.6 : 1 }}>{task.title}</strong><br />
          <span className="small muted">{[item?.name || (task.personal === 'yes' ? 'Personal' : ''), task.personal === 'yes' ? '' : L.name(task.owner_id) || 'No owner yet', task.day ? short(task.day) : dueText(snap, task.due_meeting), subs.length ? `${subs.filter((s) => s.done === 'yes').length} of ${subs.length} parts` : ''].filter(Boolean).join(' · ')}</span>{missed > 0 && !done && <span className="small late"> · missed {missed === 1 ? 'once' : missed === 2 ? 'twice' : `${missed} times`}</span>}
        </button>
        {children}
      </div>
      {open && <TaskMore task={task} subs={subs} act={act} busy={busy} />}
      {error && <div className="err" role="alert">{error}</div>}
    </div>
  );
}

function TaskMore({ task, subs, act, busy }: { task: Row; subs: Row[]; act: (fn: () => Promise<unknown>) => unknown; busy: boolean }) {
  const { snap, reload } = useSnap();
  const quiet = useAction();
  const [part, setPart] = useState({ title: '', time_frame: '' });
  const [split, setSplit] = useState<null | string[]>(null);
  const [title, setTitle] = useState(task.title);
  const personal = task.personal === 'yes';
  return (
    <div className="more col">
      <div className="row"><input className="input grow" aria-label="Task" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title.trim() && title !== task.title && quiet.save(async () => { await api('PATCH', `/tasks/${task.id}`, { title }); await reload(); })} />
        {!personal && <PersonSelect width={130} label="Owner" value={task.owner_id} onChange={(owner_id) => owner_id && act(() => api('PATCH', `/tasks/${task.id}`, { owner_id }))} />}
        {!personal && <select className="input" style={{ width: 160 }} aria-label="Comes back" value="" onChange={(e) => act(() => api('PATCH', `/tasks/${task.id}`, { weeks: Number(e.target.value) }))}><option value="">{dueText(snap, task.due_meeting) || 'Set time'}</option><option value={1}>Next meeting</option>{[2, 3, 4, 6, 8].map((n) => <option key={n} value={n}>In {n} weeks</option>)}</select>}
      </div>
      {subs.map((s) => <label className="row small" key={s.id}><input type="checkbox" className="tick" checked={s.done === 'yes'} onChange={(e) => act(() => api('PATCH', `/subtasks/${s.id}`, { done: e.target.checked }))} /><span>{s.title}{s.time_frame && <span className="muted"> · {s.time_frame}</span>}</span><button className="x" aria-label={`Remove ${s.title}`} onClick={() => act(() => api('DELETE', `/subtasks/${s.id}`))}>×</button></label>)}
      {split ? (
        <form className="col" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); act(() => api('POST', `/tasks/${task.id}/split`, { parts: split.map((t) => ({ title: t })) })); }}>
          <span className="small muted">Two tasks or more take the place of this one. Each gets its own owner.</span>
          {split.map((t, i) => <input className="input" key={i} aria-label={`Task ${i + 1}`} value={t} onChange={(e) => setSplit(split.map((x, j) => (j === i ? e.target.value : x)))} />)}
          <div className="row"><button className="btn primary" disabled={busy}>Split</button><button type="button" className="btn quiet" onClick={() => setSplit([...split, ''])}>Add another</button><button type="button" className="btn quiet" onClick={() => setSplit(null)}>Cancel</button></div>
        </form>
      ) : (
        <form className="row" onSubmit={(e) => { e.preventDefault(); act(() => api('POST', `/tasks/${task.id}/subtasks`, part)); setPart({ title: '', time_frame: '' }); }}>
          <input className="input grow" style={{ minWidth: 140 }} placeholder="Add a subtask" aria-label="Add a subtask" value={part.title} onChange={(e) => setPart({ ...part, title: e.target.value })} required /><input className="input" style={{ width: 130 }} placeholder="By when" aria-label="By when" value={part.time_frame} onChange={(e) => setPart({ ...part, time_frame: e.target.value })} /><button className="btn" disabled={busy}>Add</button>
          {!personal && <button type="button" className="btn quiet" onClick={() => setSplit([task.title, ''])}>Split</button>}
          {(snap.director || task.owner_id === snap.me.id) && <button type="button" className="btn danger" onClick={() => act(() => api('DELETE', `/tasks/${task.id}`))}>Delete</button>}
        </form>
      )}
    </div>
  );
}

/** The last answers an item gave at the weekly meeting, oldest first. */
export function trend(snap: Snapshot, itemId: string, n = 6) {
  const at = new Map(snap.meetings.map((m) => [m.id, m.date]));
  return snap.checkins.filter((x) => x.item_id === itemId && at.has(x.meeting_id)).sort((a, b) => at.get(a.meeting_id)!.localeCompare(at.get(b.meeting_id)!)).slice(-n).map((x) => x.status);
}
export const Trend = ({ itemId }: { itemId: string }) => {
  const { snap } = useSnap();
  const t = trend(snap, itemId);
  return t.length ? <span className="trend" role="img" aria-label={`Last ${t.length}: ${t.map((x) => (x === 'on' ? 'on track' : 'off track')).join(', ')}`}>{t.map((x, i) => <i key={i} className={x} />)}</span> : <span className="small muted">Not tracked yet</span>;
};
export const Status = ({ value }: { value?: string }) => <span className={`tag st ${value || 'none'}`}>{value === 'on' ? 'On track' : value === 'off' ? 'Off track' : 'Not reported'}</span>;

export function Steps({ names, at, go, right }: { names: string[]; at: number; go?: (n: number) => void; right?: ReactNode }) {
  return (
    <div className="steps">
      <ol>{names.map((n, i) => <li key={n}><button className="pill" aria-current={at === i + 1 ? 'step' : undefined} disabled={!go} onClick={() => go?.(i + 1)}>{i + 1} {n}</button></li>)}</ol>
      {right}
    </div>
  );
}
/** Lower case at the start only, so "Our Mosed" becomes "our Mosed". */
export const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const Err = ({ children }: { children: string }) => (children ? <div className="err" role="alert">{children}</div> : null);
export const Empty = ({ children }: { children: ReactNode }) => <div className="card muted">{children}</div>;
