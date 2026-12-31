import { useState } from 'react';
import { api, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { Empty, Err, ItemSelect, lookups, Mic } from './shared';

const steps = (s: Row) => s.steps.split('\n').filter((x) => x.trim());

export function Systems() {
  const { snap } = useSnap();
  const L = lookups(snap);
  const [q, setQ] = useState(''), [open, setOpen] = useState<string | null>(null), [edit, setEdit] = useState<string | null>(null);
  const place = (s: Row) => (s.attached_kind === 'department' ? L.departments.get(s.attached_id)?.name : s.attached_kind === 'item' ? snap.items.find((i) => i.root === s.attached_root)?.name : '') || 'The whole Mosed';
  const shown = snap.systems.filter((s) => `${s.title} ${s.steps}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.title.localeCompare(b.title));
  const s = snap.systems.find((x) => x.id === open) || (edit === 'new' ? undefined : shown[0]);
  const unwritten = snap.items.filter((i) => i.type === 'System' && i.active === 'yes' && !snap.systems.some((x) => x.attached_kind === 'item' && x.attached_root === i.root));
  return (
    <>
      <div className="head"><div><h1>Systems library</h1><span className="muted">How we do things, written step by step so anyone can do them the same way.</span></div>{snap.director && <button className="btn primary" onClick={() => { setOpen(null); setEdit('new'); }}>New system</button>}</div>
      <div className="two side">
        <section className="col" style={{ gap: 8 }}><input className="input" placeholder="Find a system" aria-label="Find a system" value={q} onChange={(e) => setQ(e.target.value)} />{shown.length ? <div className="list">{shown.map((x) => <button className={`item${x.id === s?.id ? ' now' : ''}`} key={x.id} onClick={() => { setOpen(x.id); setEdit(null); }}><span className="grow"><strong>{x.title}</strong><br /><span className="small muted">{place(x)}</span></span><span className="small muted">{steps(x).length} steps</span></button>)}</div> : <Empty>{snap.systems.length ? 'Nothing matches.' : 'No systems written yet.'}</Empty>}
          {unwritten.length > 0 && snap.director && <div className="card small"><strong>Still to be written</strong><div className="row" style={{ gap: 6, marginTop: 8 }}>{unwritten.map((i) => <button key={i.id} className="pill" onClick={() => { setOpen(null); setEdit(`item:${i.id}`); }}>{i.name}</button>)}</div></div>}</section>
        {edit ? <EditSystem key={edit} system={edit === 'new' || edit.startsWith('item:') ? undefined : snap.systems.find((x) => x.id === edit)} item={edit.startsWith('item:') ? L.items.get(edit.slice(5)) : undefined} onDone={(id) => { setEdit(null); setOpen(id); }} /> : s && <section className="card col" style={{ alignSelf: 'start' }}><div className="row"><div className="grow"><h2>{s.title}</h2><span className="small muted">{place(s)}</span></div>{snap.director && <button className="btn quiet" onClick={() => setEdit(s.id)}>Edit</button>}</div><SystemSteps system={s} /></section>}
      </div>
    </>
  );
}
export const SystemSteps = ({ system }: { system: Row }) => <ol className="stepslist">{steps(system).map((t, i) => <li key={i}>{t}</li>)}</ol>;

function EditSystem({ system, item, onDone }: { system?: Row; item?: Row; onDone: (id: string | null) => void }) {
  const { snap, reload } = useSnap();
  const [f, setF] = useState({ title: system?.title || item?.name || '', steps: system?.steps || '', attached_kind: system?.attached_kind || (item ? 'item' : 'mosed'), attached_id: system?.attached_id || item?.id || '' });
  const { busy, error, run } = useAction();
  return (
    <form className="card col" style={{ alignSelf: 'start' }} onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await api(system ? 'PATCH' : 'POST', system ? `/rows/Systems/${system.id}` : '/rows/Systems', { ...f, attached_id: f.attached_kind === 'mosed' ? '' : f.attached_id }); await reload(); onDone(r.row.id); }); }}>
      <label className="field"><span>What is it called?</span><input value={f.title} placeholder="Such as Booking a hall" onChange={(e) => setF({ ...f, title: e.target.value })} required /></label>
      <div className="field"><span>Steps, one on each line</span><div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}><textarea className="input" rows={8} style={{ padding: 10 }} aria-label="Steps" value={f.steps} onChange={(e) => setF({ ...f, steps: e.target.value })} required /><Mic label="Say the next step" onText={(t) => setF((x) => ({ ...x, steps: `${x.steps}${x.steps ? '\n' : ''}${t}` }))} /></div></div>
      <div className="row"><label className="field" style={{ width: 170 }}><span>Belongs to</span><select value={f.attached_kind} onChange={(e) => setF({ ...f, attached_kind: e.target.value, attached_id: '' })}><option value="mosed">The whole Mosed</option><option value="department">A department</option><option value="item">An item</option></select></label>
        {f.attached_kind === 'department' && <label className="field grow"><span>Department</span><select value={f.attached_id} onChange={(e) => setF({ ...f, attached_id: e.target.value })} required><option value="">Choose</option>{snap.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
        {f.attached_kind === 'item' && <div className="field grow"><span>Item</span><ItemSelect value={f.attached_id} empty="Choose" onChange={(attached_id) => setF({ ...f, attached_id })} /></div>}</div>
      <Err>{error}</Err>
      <div className="row"><button className="btn primary" disabled={busy}>Save</button><button type="button" className="btn quiet" onClick={() => onDone(system?.id || null)}>Cancel</button>{system && <button type="button" className="btn danger right" onClick={() => confirm(`Delete “${system.title}”?`) && run(async () => { await api('DELETE', `/rows/Systems/${system.id}`); await reload(); onDone(null); })}>Delete</button>}</div>
    </form>
  );
}
