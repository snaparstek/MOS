import { useEffect, useRef, useState } from 'react';
import { api, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { Err, Mic, TYPES } from './shared';

const WIDTH = [0, 150, 200, 270];
const MARK = ['', 'One day', 'Matters', 'Matters most'];

/** A free board: notes go anywhere, come in three sizes, and can be joined with a line. */
export function DreamBoard({ compact }: { compact?: boolean }) {
  const { snap, reload } = useSnap();
  const { busy, error, run } = useAction();
  const [text, setText] = useState(''), [at, setAt] = useState<string | null>(null), [join, setJoin] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; dx: number; dy: number; moved: boolean } | null>(null);
  const [placed, setPlaced] = useState<Record<string, { x: number; y: number }>>({});
  const board = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  const live = snap.dreams.filter((d) => !d.promoted_item || d.promoted_item === 'plan');
  const pos = (d: Row) => (drag?.id === d.id ? { x: drag.x, y: drag.y } : placed[d.id] || { x: Number(d.x) || 0, y: Number(d.y) || 0 });
  const w = (d: Row) => WIDTH[Number(d.size) || 2];
  useEffect(() => { // note heights, so the lines meet the middle of a note
    const out: Record<string, number> = {};
    board.current?.querySelectorAll<HTMLElement>('[data-dream]').forEach((n) => { out[n.dataset.dream!] = n.offsetHeight; });
    setSizes((old) => (Object.keys(out).length === Object.keys(old).length && Object.entries(out).every(([k, v]) => old[k] === v) ? old : out));
  });
  const height = Math.max(compact ? 360 : 520, ...live.map((d) => pos(d).y + (sizes[d.id] || 90) + 40)), width = Math.max(300, ...live.map((d) => pos(d).x + w(d) + 20));
  const add = () => act(async () => { const n = live.length; await api('POST', '/dreams', { text, x: 24 + (n % 4) * 225, y: 24 + Math.floor(n / 4) * 150 }); setText(''); });
  const down = (e: React.PointerEvent, d: Row) => { if ((e.target as HTMLElement).closest('button, input, select, textarea')) return; const p = pos(d); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setDrag({ id: d.id, x: p.x, y: p.y, dx: e.clientX - p.x, dy: e.clientY - p.y, moved: false }); };
  const move = (e: React.PointerEvent) => drag && setDrag({ ...drag, x: Math.max(0, e.clientX - drag.dx), y: Math.max(0, e.clientY - drag.dy), moved: drag.moved || Math.abs(e.clientX - drag.dx - drag.x) + Math.abs(e.clientY - drag.dy - drag.y) > 3 });
  const up = (d: Row) => {
    if (!drag) return;
    const { moved, x, y } = drag; setDrag(null);
    if (moved) { setPlaced({ ...placed, [d.id]: { x, y } }); act(() => api('PATCH', `/dreams/${d.id}`, { x, y })); return; }
    if (join && join !== d.id) { const from = live.find((z) => z.id === join)!, has = from.links.split(',').filter(Boolean); act(() => api('PATCH', `/dreams/${join}`, { links: has.includes(d.id) ? has.filter((z) => z !== d.id) : [...has, d.id] })); setJoin(null); return; }
    setAt(at === d.id ? null : d.id);
  };
  const pick = live.find((d) => d.id === at);
  return (
    <>
      <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); add(); }}><input className="input grow" placeholder="Something you want to see in the Mosed one day" aria-label="New dream" value={text} onChange={(e) => setText(e.target.value)} required /><Mic onText={(t) => setText((x) => `${x} ${t}`.trim())} /><button className="btn primary" disabled={busy}>Add dream</button></form>
      <Err>{error}</Err>
      {join && <div className="note">Tap the dream it goes with. <button className="link" onClick={() => setJoin(null)}>Cancel</button></div>}
      {pick && <DreamTools key={pick.id} dream={pick} onJoin={() => { setJoin(pick.id); setAt(null); }} onClose={() => setAt(null)} act={act} busy={busy} />}
      <div className="dreams"><div ref={board} style={{ position: 'relative', height, minWidth: width }}>
        <svg width={width} height={height} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>{live.flatMap((d) => d.links.split(',').filter(Boolean).map((to) => { const o = live.find((x) => x.id === to); if (!o) return null; const a = pos(d), b = pos(o); return <line key={d.id + to} x1={a.x + w(d) / 2} y1={a.y + (sizes[d.id] || 80) / 2} x2={b.x + w(o) / 2} y2={b.y + (sizes[o.id] || 80) / 2} stroke="var(--line2)" strokeWidth={2} />; }))}</svg>
        {live.map((d) => { const p = pos(d); return (
          <div key={d.id} data-dream={d.id} role="button" tabIndex={0} aria-pressed={at === d.id} className={`dream s${d.size || 2} i${d.importance || 2}`} style={{ left: p.x, top: p.y, width: w(d) }} onPointerDown={(e) => down(e, d)} onPointerMove={move} onPointerUp={() => up(d)} onPointerCancel={() => setDrag(null)} onKeyDown={(e) => { if (e.key === 'Enter') setAt(at === d.id ? null : d.id); }}>
            <strong>{d.text}</strong><span className="small">{[MARK[Number(d.importance) || 2], d.target_year].filter(Boolean).join(' · ')}</span>{d.promoted_item === 'plan' && <span className="tag priority">In the 10-year plan</span>}
          </div>); })}
        {!live.length && <p className="muted" style={{ padding: 20, margin: 0 }}>The board is empty. What would you love to see here one day?</p>}
      </div></div>
      <span className="small muted">Drag a dream to move it. Tap it to change its size, how much it matters and when, or to join it to another.</span>
    </>
  );
}

function DreamTools({ dream, onJoin, onClose, act, busy }: { dream: Row; onJoin: () => void; onClose: () => void; act: (fn: () => Promise<unknown>) => unknown; busy: boolean }) {
  const { snap, reload } = useSnap();
  const quiet = useAction(), keep = (patch: object) => quiet.save(async () => { await api('PATCH', `/dreams/${dream.id}`, patch); await reload(); });
  const [f, setF] = useState({ text: dream.text, target_year: dream.target_year });
  const [make, setMake] = useState<null | { type: string; role_id: string }>(null);
  const set = (patch: object) => act(() => api('PATCH', `/dreams/${dream.id}`, patch));
  return (
    <section className="card col" style={{ gap: 10 }}>
      <div className="row"><input className="input grow" aria-label="Dream" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} onBlur={() => f.text !== dream.text && keep({ text: f.text })} /><button className="btn quiet" onClick={onClose}>Done</button></div>
      <div className="row">
        <span className="row small" role="group" aria-label="Size">Size{['S', 'M', 'L'].map((s, i) => <button key={s} className="day" aria-pressed={Number(dream.size || 2) === i + 1} onClick={() => set({ size: i + 1 })}>{s}</button>)}</span>
        <select className="input" style={{ width: 150 }} aria-label="How much it matters" value={dream.importance || '2'} onChange={(e) => set({ importance: Number(e.target.value) })}>{MARK.slice(1).map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
        <input className="input" style={{ width: 150 }} placeholder="When? Such as 5790" aria-label="When" value={f.target_year} onChange={(e) => setF({ ...f, target_year: e.target.value })} onBlur={() => f.target_year !== dream.target_year && keep({ target_year: f.target_year })} />
        <button className="btn" onClick={onJoin}>Join to another</button>
        {snap.director && dream.promoted_item !== 'plan' && <button className="btn" disabled={busy} onClick={() => act(() => api('POST', `/dreams/${dream.id}/promote`, { to: 'plan' }))}>To the 10-year plan</button>}
        {snap.director && !make && <button className="btn" onClick={() => setMake({ type: 'Project', role_id: '' })}>Make it an item</button>}
        <button className="btn danger" disabled={busy} onClick={() => confirm('Take this dream off the board?') && act(async () => { await api('DELETE', `/dreams/${dream.id}`); onClose(); })}>Delete</button>
      </div>
      {make && <div className="row"><select className="input" style={{ width: 150 }} aria-label="Type" value={make.type} onChange={(e) => setMake({ ...make, type: e.target.value })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select><select className="input grow" style={{ minWidth: 160 }} aria-label="Role" value={make.role_id} onChange={(e) => setMake({ ...make, role_id: e.target.value })}><option value="">Whose role does it go to?</option>{snap.roles.map((r) => <option key={r.id} value={r.id}>{r.name} · {snap.people.find((p) => p.id === r.holder_id)?.name || 'nobody yet'}</option>)}</select><button className="btn primary" disabled={busy || !make.role_id} onClick={() => act(async () => { const r = await api('POST', '/rows/Items', { name: dream.text, type: make.type, rhythm: 'One-time', role_id: make.role_id }); await api('POST', `/dreams/${dream.id}/promote`, { item_id: r.row.id }); onClose(); })}>Add to the dashboard</button></div>}
    </section>
  );
}

export function Dreams() {
  const { snap } = useSnap();
  const made = snap.dreams.filter((d) => d.promoted_item && d.promoted_item !== 'plan').length;
  return <><div className="head"><div><h1>Dream board</h1><span className="muted">{snap.dreams.length - made} dreams{made ? ` · ${made} came true as items` : ''}. We go over the whole board at every annual summit.</span></div></div><DreamBoard /></>;
}
