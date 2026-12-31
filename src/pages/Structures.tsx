import { useState } from 'react';
import { api, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { Empty, Err, lookups } from './shared';

const Tabs = ({ at }: { at: string }) => { const { snap } = useSnap(); return <div className="row" role="group" aria-label="People">{[['structures', 'Visual structures'], ['people', 'People and roles'], ['alignment', 'Alignment'], ...(snap.director ? [['hiring', 'Hiring']] : [])].map(([k, l]) => <a key={k} className="pill" aria-current={at === k ? 'page' : undefined} href={`#/${k}`}>{l}</a>)}</div>; };
export { Tabs as PeopleTabs };

/** Who holds what, seen two ways: by department, and by position. */
export function Structures() {
  const { snap } = useSnap();
  const [view, setView] = useState<'department' | 'position'>('department');
  return (
    <>
      <div className="head"><div><h1>Visual structures</h1><span className="muted">{snap.roles.length} roles · {snap.positions.length} {snap.positions.length === 1 ? 'position' : 'positions'} · {snap.departments.length} departments</span></div></div>
      <Tabs at="structures" />
      <div className="row" role="group" aria-label="View"><button className="pill" aria-pressed={view === 'department'} onClick={() => setView('department')}>By department</button><button className="pill" aria-pressed={view === 'position'} onClick={() => setView('position')}>By position</button></div>
      {!snap.roles.length ? <Empty>Add departments and roles first, in <a href="#/people">People and roles</a>.</Empty> : view === 'department' ? <ByDepartment /> : <ByPosition />}
    </>
  );
}

function ByDepartment() {
  const { snap, reload } = useSnap();
  const L = lookups(snap), can = snap.director;
  const { error, run } = useAction();
  const [drag, setDrag] = useState<string | null>(null), [over, setOver] = useState<string | null>(null), [open, setOpen] = useState<string | null>(null);
  const directors = snap.people.filter((p) => p.director === 'yes');
  const drop = (target: Row, isDep: boolean) => { const role = snap.roles.find((r) => r.id === drag); setDrag(null); setOver(null); if (!role || role.id === target.id) return; run(async () => { await api('PATCH', `/rows/Roles/${role.id}`, isDep ? { department_id: target.id, reports_to: '' } : { department_id: target.department_id, reports_to: target.id }); await reload(); }); };
  const zone = (t: Row, isDep: boolean) => (can ? { onDragOver: (e: React.DragEvent) => { if (drag) { e.preventDefault(); e.stopPropagation(); setOver(t.id); } }, onDrop: (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); drop(t, isDep); } } : {});
  const node = (r: Row, depth = 0): React.ReactNode => {
    const under = snap.roles.filter((x) => x.reports_to === r.id), items = snap.items.filter((i) => i.role_id === r.id && i.active === 'yes');
    if (depth > 12) return null;
    return (
      <li key={r.id}>
        <div className={`node${over === r.id ? ' over' : ''}${r.holder_id ? '' : ' vacant'}`} draggable={can} onDragStart={(e) => { e.stopPropagation(); setDrag(r.id); }} onDragEnd={() => { setDrag(null); setOver(null); }} {...zone(r, false)}>
          <button className="bare" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}><strong>{r.name}</strong><br /><span className="small">{L.name(r.holder_id) || 'Open'}{items.length ? ` · ${items.length} ${items.length === 1 ? 'item' : 'items'}` : ''}</span></button>{r.temporary === 'yes' && <span className="tag temp">↪ Temporary</span>}
          {open === r.id && items.length > 0 && <ul className="small">{items.map((i) => <li key={i.id}>{i.name}</li>)}</ul>}
        </div>
        {under.length > 0 && <ul>{under.map((x) => node(x, depth + 1))}</ul>}
      </li>
    );
  };
  return (
    <>
      <Err>{error}</Err>
      <div className="chart">
        <div className="live top"><strong style={{ font: "600 17px 'Space Grotesk', sans-serif" }}>Directors</strong><br /><span className="muted">{directors.map((p) => p.name).join(' and ')}</span></div>
        <div className="branches">{snap.departments.map((d) => { const ids = new Set(snap.roles.filter((r) => r.department_id === d.id).map((r) => r.id)), roots = snap.roles.filter((r) => r.department_id === d.id && !ids.has(r.reports_to)); return (
          <div className={`branch${over === d.id ? ' over' : ''}`} key={d.id} style={{ ['--dept' as any]: d.color }} {...zone(d, true)}><div className="dept"><strong>{d.name}</strong><br /><span className="small muted">{L.name(d.owner_id)}</span></div><ul>{roots.map((r) => node(r))}</ul></div>); })}</div>
      </div>
      <span className="small muted">{can ? 'Drag a role onto another to change who it reports to, or onto a department to put it there. Tap a role to see its items.' : 'Tap a role to see its items.'} When two people disagree, the final call belongs to whoever sits higher.</span>
    </>
  );
}

function ByPosition() {
  const { snap } = useSnap();
  const L = lookups(snap);
  const chip = (r: Row) => <span className="rolechip plain" key={r.id}><span className="stripe" style={{ background: L.departments.get(r.department_id)?.color, minHeight: 16 }} aria-hidden="true" />{r.name}{r.temporary === 'yes' && <span className="tag temp">↪</span>}</span>;
  const vacant = snap.positions.filter((p) => !p.holder_id);
  return (
    <div className="col">{[...snap.people.map((p) => ({ id: p.id, name: p.name, positions: snap.positions.filter((x) => x.holder_id === p.id), loose: snap.roles.filter((r) => r.holder_id === p.id && !snap.positions.some((x) => x.id === r.position_id)) })), ...(vacant.length || snap.roles.some((r) => !r.holder_id && !r.position_id) ? [{ id: '', name: 'Open', positions: vacant, loose: snap.roles.filter((r) => !r.holder_id && !r.position_id) }] : [])].filter((x) => x.positions.length || x.loose.length).map((p) => (
      <section className="card pos" key={p.id}><div className="live who"><strong>{p.name}</strong><br /><span className="small muted">{p.positions.length === 1 ? '1 position' : p.positions.length ? `${p.positions.length} positions` : 'No position yet'}</span></div>
        <div className="col grow" style={{ gap: 10 }}>{p.positions.map((x) => <div className="posrow" key={x.id}><strong className="posname">{x.name}</strong><span className="df-arrow" aria-hidden="true">→</span><span className="row" style={{ gap: 6 }}>{snap.roles.filter((r) => r.position_id === x.id).map(chip)}</span></div>)}
          {p.loose.length > 0 && <div className="posrow"><span className="posname loose">Roles outside a position</span><span className="df-arrow" aria-hidden="true">→</span><span className="row" style={{ gap: 6 }}>{p.loose.map(chip)}</span></div>}</div></section>))}</div>
  );
}
