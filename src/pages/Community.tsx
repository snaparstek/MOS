import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { addDays, api, civil, short, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { TERMS } from '../../server/terms';
import { Empty, Err, ItemSelect, lookups, Mic, PersonSelect } from './shared';

export const LEVELS = ['Lead', 'Unaffiliated', 'Annual', 'Engaged', 'Educated', 'Ambassador'];
const TINT: Array<[string, string]> = [['#E9ECF1', '#3D4654'], ['#FBE6EC', '#5E1638'], ['#F6C3D1', '#4A0F2B'], ['#D98BA5', '#2E0719'], ['#8A2E55', '#FFFFFF'], ['#4A0F2B', '#FFFFFF']];
const KINDS = ['Event', 'Call', 'Meeting', 'Visit', 'Class', 'Campaign', 'Message'];
export const LevelTag = ({ level }: { level: string }) => { const n = Number(level || 0); return <span className="tag" style={{ background: TINT[n][0], color: TINT[n][1] }}>{LEVELS[n]} ({n})</span>; };

export interface CommunityData { week: string; touches_this_week: number; touches_last_week: number; members: Row[]; touches: Row[] }
export function useCommunity() {
  const [data, setData] = useState<CommunityData | null>(null), [error, setError] = useState('');
  const load = useCallback(async () => { try { setData(await api('GET', '/community?fresh=1')); setError(''); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } }, []);
  useEffect(() => { load(); }, [load]);
  return { data, error, load };
}

export function Community() {
  const { snap } = useSnap();
  const { data, error, load } = useCommunity();
  const [tab, setTab] = useState<'people' | 'charts' | 'log'>(snap.director ? 'people' : 'log');
  const [q, setQ] = useState(''), [level, setLevel] = useState(''), [open, setOpen] = useState<string | null>(null), [add, setAdd] = useState(false);
  if (error) return <Err>{error}</Err>;
  if (!data) return <span className="muted">Loading…</span>;
  const start = snap.calendar.quarters[0].start, count = (id: string) => data.touches.filter((t) => t.member_id === id && t.date >= start).length;
  const last = (id: string) => data.touches.filter((t) => t.member_id === id).map((t) => t.date).sort().pop() || '';
  const shown = data.members.filter((m) => m.name.toLowerCase().includes(q.toLowerCase()) && (!level || (m.level || '0') === level)).sort((a, b) => a.name.localeCompare(b.name));
  const moving = data.members.filter((m) => m.suggested !== undefined && Number(m.suggested) > Number(m.level || 0));
  const person = data.members.find((m) => m.id === open);
  return (
    <>
      <div className="head"><div><h1>Community advancement</h1><span className="muted">{data.members.length} people · {data.touches_this_week} touches this week · {data.touches_last_week} last week</span></div>{snap.director && <button className="btn primary" onClick={() => setAdd(!add)}>{add ? 'Close' : 'Add people'}</button>}</div>
      {add && <AddPeople onDone={() => { setAdd(false); load(); }} />}
      <div className="row" role="group" aria-label="Show">{snap.director && <button className="pill" aria-pressed={tab === 'people'} onClick={() => setTab('people')}>People</button>}<button className="pill" aria-pressed={tab === 'log'} onClick={() => setTab('log')}>Log touches</button>{snap.director && <button className="pill" aria-pressed={tab === 'charts'} onClick={() => setTab('charts')}>Charts</button>}</div>
      {tab === 'log' && <LogTouch data={data} onDone={load} />}
      {tab === 'charts' && <Charts data={data} />}
      {tab === 'people' && (
        <>
          <div className="levels">{LEVELS.map((l, n) => <button key={l} className="level" aria-pressed={level === String(n)} onClick={() => setLevel(level === String(n) ? '' : String(n))} title={TERMS[`level${n}`]?.text}><span style={{ background: TINT[n][0], color: TINT[n][1] }}>{l} ({n})</span><strong>{data.members.filter((m) => Number(m.level || 0) === n).length}</strong></button>)}</div>
          {moving.length > 0 && !level && !q && <section className="card col" style={{ gap: 8 }}><div><h2>Ready to move up</h2><span className="small muted">Their touches point to a higher level. You decide.</span></div>{moving.slice(0, 6).map((m) => <Suggest key={m.id} m={m} onDone={load} />)}</section>}
          <div className="row"><input className="input grow" style={{ maxWidth: 340 }} placeholder="Find a person" aria-label="Find a person" value={q} onChange={(e) => setQ(e.target.value)} />{data.members.length > 0 && <Spread onDone={load} />}</div>
          {shown.length ? <div className="list">{shown.map((m) => <button className="item" key={m.id} onClick={() => setOpen(m.id)}><span className="cells comm"><strong>{m.name}</strong><span><LevelTag level={m.level} /></span><span>{count(m.id)}{m.goal_touches ? ` of ${m.goal_touches}` : ''} <span className="muted">{count(m.id) === 1 && !m.goal_touches ? 'touch' : 'touches'} this year</span></span><span className="muted">{last(m.id) ? `Last: ${short(last(m.id))}` : 'No touches yet'}</span></span></button>)}</div> : <Empty>{data.members.length ? 'Nobody matches.' : 'Add the Jews in your community you already know about. Everyone starts as a Lead, and the first touch moves them up.'}</Empty>}
        </>
      )}
      {person && <Member member={person} data={data} reload={load} onClose={() => setOpen(null)} />}
    </>
  );
}

function Suggest({ m, onDone }: { m: Row; onDone: () => void }) {
  const { busy, run } = useAction();
  return <div className="row"><span className="grow"><strong>{m.name}</strong> <span className="muted">is {LEVELS[Number(m.level || 0)]} ({m.level || 0})</span></span><button className="btn" disabled={busy} onClick={() => run(async () => { await api('PATCH', `/community/${m.id}`, { level: m.suggested }); onDone(); })}>Move to {LEVELS[Number(m.suggested)]} ({m.suggested})</button></div>;
}

function AddPeople({ onDone }: { onDone: () => void }) {
  const [names, setNames] = useState('');
  const { busy, error, run } = useAction();
  const list = names.split('\n').map((n) => n.trim()).filter(Boolean);
  return <form className="card col" onSubmit={(e) => { e.preventDefault(); run(async () => { await api('POST', '/community', { names: list }); onDone(); }); }}><label className="field"><span>One name on each line. You can paste a whole list.</span><textarea rows={6} value={names} onChange={(e) => setNames(e.target.value)} required /></label><Err>{error}</Err><div className="row"><button className="btn primary" disabled={busy || !list.length}>Add {list.length || ''} {list.length === 1 ? 'person' : 'people'}</button><span className="small muted">Everyone starts as a Lead (0). Names you already have are skipped.</span></div></form>;
}

function Spread({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false), [f, setF] = useState({ per_week: 5, only_goals: false }), [said, setSaid] = useState('');
  const { busy, error, run } = useAction();
  if (!open) return <button className="btn quiet right" onClick={() => setOpen(true)}>Spread over the weeks</button>;
  return <div className="card row grow"><span>Bring up</span><input className="input" style={{ width: 66 }} type="number" min={1} max={30} aria-label="People a week" value={f.per_week} onChange={(e) => setF({ ...f, per_week: Number(e.target.value) })} /><span>people at each weekly meeting</span><label className="row small"><input type="checkbox" checked={f.only_goals} onChange={(e) => setF({ ...f, only_goals: e.target.checked })} />only those with a goal</label><button className="btn primary" disabled={busy} onClick={() => run(async () => { const r = await api('POST', '/community/spread', f); setSaid(`Done. Everyone comes up over the next ${r.weeks} weeks.`); onDone(); })}>Spread</button><button className="btn quiet" onClick={() => setOpen(false)}>Close</button>{said && <span className="small" role="status">{said}</span>}<Err>{error}</Err></div>;
}

/** One person, for the directors. */
export function Member({ member: m, data, reload, onClose }: { member: Row; data: CommunityData; reload: () => Promise<void>; onClose: () => void }) {
  const { snap } = useSnap();
  const L = lookups(snap);
  const [f, setF] = useState({ name: m.name, contact: m.contact, notes: m.notes, goal_level: m.goal_level, goal_touches: m.goal_touches });
  const { busy, error, run } = useAction();
  const touches = data.touches.filter((t) => t.member_id === m.id).sort((a, b) => b.date.localeCompare(a.date)), year = touches.filter((t) => t.date >= snap.calendar.quarters[0].start).length;
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  return (
    <div className="overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="drawer" role="dialog" aria-modal="true" aria-label={m.name}>
        <div className="row"><h1 className="grow">{m.name}</h1><button className="btn quiet" onClick={onClose}>Close</button></div>
        <section className="live col" style={{ gap: 8 }}><div className="row"><span className="grow"><span className="muted small">Kamus, this year</span><br /><strong className="big">{year}</strong>{m.goal_touches && <span className="muted"> of {m.goal_touches}</span>}</span><span className="grow"><span className="muted small">Eichus</span><br /><LevelTag level={m.level} />{m.goal_level && <span className="muted small"> goal {m.goal_level}</span>}</span></div></section>
        <section className="card col"><h2>Level</h2><div className="ladder">{LEVELS.map((l, n) => <button key={l} aria-pressed={Number(m.level || 0) === n} disabled={busy} onClick={() => act(() => api('PATCH', `/community/${m.id}`, { level: n }))}><strong>{l} ({n})</strong><span>{TERMS[`level${n}`]?.text}</span></button>)}</div></section>
        <section className="card col"><h2>Log a touch</h2><Quick ids={[m.id]} onDone={reload} /></section>
        <section className="card col"><h2>Goal for the year</h2><div className="row"><label className="field grow"><span>Level to reach</span><select value={f.goal_level} onChange={(e) => setF({ ...f, goal_level: e.target.value })}><option value="">No goal</option>{LEVELS.map((l, n) => <option key={l} value={n}>{l} ({n})</option>)}</select></label><label className="field" style={{ width: 130 }}><span>Touches</span><input inputMode="numeric" value={f.goal_touches} onChange={(e) => setF({ ...f, goal_touches: e.target.value.replace(/\D/g, '') })} /></label></div>
          <label className="field"><span>Name</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label><label className="field"><span>Phone, email, address</span><input value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></label><label className="field"><span>Notes, for the directors only</span><textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label><Err>{error}</Err><div className="row"><button className="btn primary" disabled={busy} onClick={() => act(() => api('PATCH', `/community/${m.id}`, f))}>Save</button><button className="btn danger right" disabled={busy} onClick={() => confirm(`Remove ${m.name} and every touch? This cannot be undone.`) && run(async () => { await api('DELETE', `/community/${m.id}`); onClose(); await reload(); })}>Remove</button></div></section>
        <section className="col" style={{ gap: 8 }}><h2>Touches</h2>{touches.length ? <div className="list">{touches.map((t) => <div className="item" key={t.id}><span className="grow"><strong>{t.kind}</strong>{L.itemName(t.item_id) && ` · ${L.itemName(t.item_id)}`}<br /><span className="small muted">{civil(t.date)} · {L.name(t.logged_by)}</span></span><button className="x" aria-label="Remove this touch" onClick={() => act(() => api('DELETE', `/touches/${t.id}`))}>×</button></div>)}</div> : <span className="muted">None yet.</span>}</section>
      </div>
    </div>
  );
}

/** Kind, date and event of a touch, for one person or many. */
function Quick({ ids, onDone, label = 'Log touch' }: { ids: string[]; onDone: () => void; label?: string }) {
  const { snap } = useSnap();
  const [f, setF] = useState({ kind: 'Call', date: snap.today, item_id: '' }), [ok, setOk] = useState('');
  const { busy, error, run } = useAction();
  const submit = (e: FormEvent) => { e.preventDefault(); run(async () => { await api('POST', '/touches', { ...f, member_ids: ids }); setOk(ids.length === 1 ? 'Logged' : `${ids.length} logged`); onDone(); }); };
  return (
    <form className="col" style={{ gap: 10 }} onSubmit={submit}>
      <div className="row" role="group" aria-label="What kind of touch?" style={{ gap: 6 }}>{KINDS.map((k) => <button type="button" key={k} className="pill" aria-pressed={f.kind === k} onClick={() => { setF({ ...f, kind: k }); setOk(''); }}>{k}</button>)}</div>
      <div className="row"><input className="input" style={{ width: 160 }} type="date" aria-label="Date" max={snap.today} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />{['Event', 'Class', 'Campaign'].includes(f.kind) && <span className="grow" style={{ minWidth: 160 }}><ItemSelect value={f.item_id} empty="Which one?" onChange={(item_id) => setF({ ...f, item_id })} /></span>}<button className="btn primary" disabled={busy || !ids.length}>{label}</button>{ok && <span className="small" role="status" style={{ color: 'var(--on)' }}>{ok}</span>}</div>
      <Err>{error}</Err>
    </form>
  );
}

/** Ticking off everyone who came, or everyone you called. */
function LogTouch({ data, onDone }: { data: CommunityData; onDone: () => void }) {
  const [q, setQ] = useState(''), [picked, setPicked] = useState<string[]>([]);
  const shown = data.members.filter((m) => m.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
  if (!data.members.length) return <Empty>There is nobody in the community list yet. A director adds people first.</Empty>;
  return (
    <div className="two">
      <section className="col" style={{ gap: 8 }}><div className="row" style={{ flexWrap: 'nowrap' }}><input className="input grow" placeholder="Find a person" aria-label="Find a person" value={q} onChange={(e) => setQ(e.target.value)} /><Mic onText={setQ} /></div><div className="list tall">{shown.map((m) => <label className="item" key={m.id}><input type="checkbox" className="tick" checked={picked.includes(m.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, m.id] : picked.filter((x) => x !== m.id))} /><span className="grow">{m.name}</span>{String(m.touched) === 'true' && <span className="tag st on">This week</span>}</label>)}</div></section>
      <section className="card col" style={{ alignSelf: 'start' }}><h2>{picked.length ? `${picked.length} ${picked.length === 1 ? 'person' : 'people'}` : 'Choose who you were in touch with'}</h2>{picked.length > 0 && <span className="small muted">{picked.map((id) => data.members.find((m) => m.id === id)?.name).join(', ')}</span>}<Quick ids={picked} onDone={() => { setPicked([]); onDone(); }} label={picked.length > 1 ? `Log ${picked.length} touches` : 'Log touch'} /></section>
    </div>
  );
}

/** Weekly meeting: the few people to focus on this week. Names only on this screen. */
export function FocusStep() {
  const { snap, reload } = useSnap();
  const { data, error, load } = useCommunity();
  const [extra, setExtra] = useState<string[]>([]);
  const act = useAction();
  if (error) return <Err>{error}</Err>;
  if (!data) return <span className="muted">Loading…</span>;
  const people = data.members.filter((m) => String(m.focus) === 'true' || extra.includes(m.id));
  const task = (name: string) => snap.tasks.find((t) => t.source === 'people' && t.done !== 'yes' && t.title.includes(name));
  return (
    <div className="two">
      <section className="live col" style={{ alignSelf: 'start' }}><span className="muted">Touches this week</span><strong style={{ font: "600 48px/1 'Space Grotesk', sans-serif" }}>{data.touches_this_week}</strong><span className="muted">Last week: {data.touches_last_week}. This is the only number read out here.</span><a className="btn" href="#/community">Log touches</a></section>
      <section className="col" style={{ gap: 8 }}>
        <div><h2>People to focus on this week</h2><span className="small muted">Who reaches out to each? This step is optional.</span></div>
        {people.length ? <div className="list">{people.map((m) => { const t = task(m.name); return <div className="item wraps" key={m.id}><span className="grow"><strong>{m.name}</strong></span>{String(m.touched) === 'true' ? <span className="tag st on">In touch</span> : t ? <span className="small muted">{t.title.replace(m.name, '').trim()} · {snap.people.find((p) => p.id === t.owner_id)?.name}</span> : <PersonSelect width={160} label={`Who reaches out to ${m.name}`} empty="Who reaches out?" value="" onChange={(owner_id) => owner_id && act.run(async () => { await api('POST', '/tasks', { title: `Reach out to ${m.name}`, owner_id, weeks: 1, source: 'people' }); await reload(); })} />}</div>; })}</div> : <Empty>Nobody is set for this week.</Empty>}
        {data.members.length > 0 && <select className="input" style={{ maxWidth: 260 }} aria-label="Add a person" value="" onChange={(e) => { setExtra([...extra, e.target.value]); }}><option value="">Add a person</option>{data.members.filter((m) => !people.includes(m)).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>}
        <Err>{act.error}</Err><button className="link" style={{ alignSelf: 'flex-start' }} onClick={load}>Refresh</button>
      </section>
    </div>
  );
}

function Charts({ data }: { data: CommunityData }) {
  const { snap } = useSnap();
  const weeks = Array.from({ length: 12 }, (_, i) => addDays(data.week, -7 * (11 - i)));
  const per = weeks.map((w) => data.touches.filter((t) => t.date >= w && t.date < addDays(w, 7)).length), top = Math.max(1, ...per);
  const levels = LEVELS.map((_, n) => data.members.filter((m) => Number(m.level || 0) === n).length), most = Math.max(1, ...levels);
  const year = data.touches.filter((t) => t.date >= snap.calendar.quarters[0].start), people = new Set(year.map((t) => t.member_id)).size;
  const kinds = KINDS.map((k) => [k, year.filter((t) => t.kind === k).length] as const).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
  if (!data.touches.length) return <Empty>The charts fill in as touches are logged.</Empty>;
  return (
    <>
      <div className="stats">{([['Touches this year', year.length], ['People reached', people], ['Touches each', people ? (year.length / people).toFixed(1).replace('.0', '') : 0], ['Engaged and up', levels[3] + levels[4] + levels[5]]] as const).map(([l, v]) => <div className="card" key={l}><span className="small muted">{l}</span><br /><strong className="big">{v}</strong></div>)}</div>
      <div className="two">
        <section className="card col"><h2>Touches each week</h2><div className="bars" role="img" aria-label={per.map((v, i) => `${short(weeks[i])}: ${v}`).join(', ')}>{per.map((v, i) => <div key={i}><span className="small">{v || ''}</span><i style={{ height: `${(v / top) * 100}%`, background: i === 11 ? 'var(--accent)' : 'var(--accent-tag)' }} /><span className="small muted">{i % 2 ? '' : short(weeks[i])}</span></div>)}</div></section>
        <section className="card col"><h2>People on each level</h2><div className="hbars">{[...LEVELS.keys()].reverse().map((n) => <div key={n}><span className="small">{LEVELS[n]} ({n})</span><span><i style={{ width: `${(levels[n] / most) * 100}%`, background: n ? TINT[n][0] : '#C9CED6' }} /></span><strong>{levels[n]}</strong></div>)}</div>{kinds.length > 0 && <span className="small muted">Most of this year’s touches: {kinds.slice(0, 3).map(([k, n]) => `${k.toLowerCase()} (${n})`).join(', ')}</span>}</section>
      </div>
    </>
  );
}
