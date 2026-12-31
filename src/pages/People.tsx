import { useState } from 'react';
import { api, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { PeopleTabs } from './Structures';
import { lookups } from './shared';

const KINDS = ['staff', 'volunteer', 'lay leader', 'donor'];
const kindLabel = (k: string) => k.charAt(0).toUpperCase() + k.slice(1);
const DEPT_COLORS = ['#2447C9', '#0B7285', '#B45309', '#6D3FB0', '#4A5464', '#14613A', '#8A1F3D'];

export function People() {
  const { snap, reload } = useSnap();
  const L = lookups(snap);
  const can = snap.director;
  const { busy, error, run } = useAction();
  const [link, setLink] = useState<{ name: string; url: string } | null>(null);
  const [np, setNp] = useState({ name: '', kind: 'staff', director: false });
  const [nd, setNd] = useState({ name: '', color: DEPT_COLORS[0] });
  const [npos, setNpos] = useState({ name: '', holder_id: snap.me.id });
  const [newRole, setNewRole] = useState<Record<string, string>>({});
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  const patchRole = (r: Row, patch: Record<string, unknown>) => act(() => api('PATCH', `/rows/Roles/${r.id}`, patch));

  return (
    <>
      <div className="head"><div><h1>People and roles</h1><span className="muted">{snap.people.length} people · {snap.positions.length} {snap.positions.length === 1 ? 'position' : 'positions'} · {snap.roles.length} roles · {snap.roles.filter((r) => !r.holder_id).length} open</span></div></div>
      <PeopleTabs at="people" />
      {error && <div className="err" role="alert">{error}</div>}
      {link && (
        <div className="note col" style={{ gap: 6 }}>
          <strong>Sign-in link for {link.name}</strong>
          <span>Send {link.name} this link. It works once and expires in 7 days.</span>
          <div className="row"><input className="input grow" readOnly value={link.url} onFocus={(e) => e.target.select()} aria-label="Sign-in link" /><button className="btn" onClick={() => navigator.clipboard?.writeText(link.url)}>Copy</button><button className="btn quiet" onClick={() => setLink(null)}>Done</button></div>
        </div>
      )}

      <section className="col" style={{ gap: 8 }}>
        <h2>People</h2>
        <div className="list">
          {snap.people.map((p) => (
            <div className="item wraps" key={p.id}>
              <span className="grow"><strong>{p.name}</strong> <span className="muted">· {kindLabel(p.kind)}</span> {p.super === 'yes' ? <span className="tag super">Super director</span> : p.director === 'yes' && <span className="tag priority">Director</span>}<br />{snap.positions.some((x) => x.holder_id === p.id) && <><span className="small"><strong>{snap.positions.filter((x) => x.holder_id === p.id).map((x) => x.name).join(', ')}</strong></span><br /></>}<span className="small muted">{snap.roles.filter((r) => r.holder_id === p.id).map((r) => r.name).join(', ') || 'No roles yet'}</span></span>
              <span className="small muted">{p.has_pin === 'yes' ? 'Joined' : p.invited === 'yes' ? 'Invited' : 'Not invited yet'}</span>
              {(can && p.super !== 'yes' && p.id !== snap.me.id || snap.super_director && p.id !== snap.me.id) && <select className="input" style={{ width: 150 }} aria-label={`Access for ${p.name}`} disabled={busy} value={p.super === 'yes' ? 'super' : p.director === 'yes' ? 'director' : 'team'} onChange={(e) => act(() => api('PATCH', `/people/${p.id}`, { director: e.target.value !== 'team', ...(snap.super_director ? { super: e.target.value === 'super' } : {}) }))}><option value="team">Team member</option><option value="director">Director</option>{snap.super_director && <option value="super">Super director</option>}</select>}
              {can && <button className="btn quiet" disabled={busy} onClick={() => run(async () => { const r = await api('POST', `/people/${p.id}/invite`); setLink({ name: p.name, url: r.link }); await reload(); })}>New sign-in link</button>}
            </div>
          ))}
        </div>
        {can && (
          <form className="card row" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await api('POST', '/people', np); setLink({ name: np.name, url: r.link }); setNp({ name: '', kind: 'staff', director: false }); await reload(); }); }}>
            <label className="field grow"><span>Add a person</span><input value={np.name} placeholder="Name" onChange={(e) => setNp({ ...np, name: e.target.value })} required /></label>
            <label className="field" style={{ width: 140 }}><span>Type</span><select value={np.kind} onChange={(e) => setNp({ ...np, kind: e.target.value })}>{KINDS.map((k) => <option key={k} value={k}>{kindLabel(k)}</option>)}</select></label>
            <label className="row" style={{ minHeight: 40, alignSelf: 'flex-end' }}><input type="checkbox" checked={np.director} onChange={(e) => setNp({ ...np, director: e.target.checked })} style={{ width: 18, height: 18 }} /><span>Director</span></label>
            <button className="btn primary" style={{ alignSelf: 'flex-end' }} disabled={busy}>Add person</button>
          </form>
        )}
      </section>

      <section className="col" style={{ gap: 8 }}>
        <div><h2>Positions</h2><span className="muted">A position groups the roles one person holds, under a name of its own.</span></div>
        {snap.positions.length > 0 && (
          <div className="list">
            {snap.positions.map((x) => {
              const roles = snap.roles.filter((r) => r.position_id === x.id);
              const free = snap.roles.filter((r) => r.position_id !== x.id);
              return (
                <div className="item wraps" key={x.id} style={{ background: x.holder_id ? undefined : '#FFF6DB' }}>
                  <span className="grow" style={{ minWidth: 220 }}><strong>{x.name}</strong> {!x.holder_id && <span className="tag open">Open</span>}
                    <span className="row" style={{ gap: 6, marginTop: 6 }}>
                      {roles.map((r) => <span className={`rolechip${can ? '' : ' plain'}`} key={r.id}>{r.name}{can && <button aria-label={`Take ${r.name} out of ${x.name}`} title="Take out" disabled={busy} onClick={() => patchRole(r, { position_id: '' })}>×</button>}</span>)}
                      {!roles.length && !can && <span className="small muted">No roles yet</span>}
                      {can && free.length > 0 && <select className="input" style={{ width: 150, minHeight: 32 }} aria-label={`Add a role to ${x.name}`} value="" disabled={busy} onChange={(e) => { const r = free.find((f) => f.id === e.target.value); if (r) patchRole(r, { position_id: x.id }); }}>
                        <option value="">Add a role</option>
                        {snap.departments.map((d) => <optgroup key={d.id} label={d.name}>{free.filter((r) => r.department_id === d.id).map((r) => <option key={r.id} value={r.id}>{r.name}{r.holder_id && r.holder_id !== x.holder_id ? ` (now ${L.name(r.holder_id)})` : ''}</option>)}</optgroup>)}
                      </select>}
                    </span>
                  </span>
                  {can ? <label className="row small muted">Held by<select className="input" style={{ width: 140 }} aria-label={`${x.name} is held by`} value={x.holder_id} onChange={(e) => act(() => api('PATCH', `/rows/Positions/${x.id}`, { holder_id: e.target.value }))}><option value="">Nobody yet</option>{snap.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label> : <span className="muted">{L.name(x.holder_id)}</span>}
                  {can && <button className="btn danger" onClick={() => act(() => api('DELETE', `/rows/Positions/${x.id}`))} disabled={busy}>Delete</button>}
                </div>
              );
            })}
          </div>
        )}
        {can && (
          <form className="card row" onSubmit={(e) => { e.preventDefault(); act(async () => { await api('POST', '/rows/Positions', npos); setNpos({ ...npos, name: '' }); }); }}>
            <label className="field grow"><span>Add a position</span><input value={npos.name} placeholder="Such as Program director" onChange={(e) => setNpos({ ...npos, name: e.target.value })} required /></label>
            <label className="field" style={{ width: 160 }}><span>Held by</span><select value={npos.holder_id} onChange={(e) => setNpos({ ...npos, holder_id: e.target.value })}>{snap.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <button className="btn primary" style={{ alignSelf: 'flex-end' }} disabled={busy}>Add position</button>
          </form>
        )}
        {!can && !snap.positions.length && <span className="muted">No positions yet.</span>}
      </section>

      <section className="col" style={{ gap: 8 }}>
        <h2>Departments and roles</h2>
        {snap.departments.map((d) => {
          const roles = snap.roles.filter((r) => r.department_id === d.id);
          return (
            <div className="list" key={d.id}>
              <div className="item" style={{ borderTop: `5px solid ${d.color}` }}>
                <span className="grow"><h3>{d.name}</h3></span>
                {can ? <label className="row small muted">Owner<select className="input" style={{ width: 150 }} value={d.owner_id} onChange={(e) => act(() => api('PATCH', `/rows/Departments/${d.id}`, { owner_id: e.target.value }))}>{snap.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label> : <span className="muted">Owner: {L.name(d.owner_id)}</span>}
                {can && !roles.length && <button className="btn danger" onClick={() => act(() => api('DELETE', `/rows/Departments/${d.id}`))}>Delete</button>}
              </div>
              {roles.map((r) => {
                const items = snap.items.filter((i) => i.role_id === r.id);
                return (
                  <div className="item wraps" key={r.id} style={{ background: r.holder_id ? undefined : '#FFF6DB' }}>
                    <span className="grow"><strong>{r.name}</strong> {r.temporary === 'yes' && <span className="tag temp">↪ Temporary</span>} {!r.holder_id && <span className="tag open">Open</span>}<br /><span className="small muted">{items.map((i) => i.name).join(', ') || 'No items yet'}</span></span>
                    {can ? (
                      <>
                        <label className="row small muted">Held by<select className="input" style={{ width: 140 }} value={r.holder_id} onChange={(e) => patchRole(r, { holder_id: e.target.value, temporary: false })}><option value="">Nobody yet</option>{snap.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
                        <label className="row small muted">Reports to<select className="input" style={{ width: 150 }} value={r.reports_to} onChange={(e) => patchRole(r, { reports_to: e.target.value })}><option value="">{d.name}</option>{roles.filter((x) => x.id !== r.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
                      </>
                    ) : <span className="muted">{L.name(r.holder_id)}</span>}
                    {(can || r.holder_id === snap.me.id) && r.holder_id && <label className="row small"><input type="checkbox" checked={r.temporary === 'yes'} onChange={(e) => act(() => api('POST', `/roles/${r.id}/temporary`, { temporary: e.target.checked }))} style={{ width: 18, height: 18 }} />Mark as temporary</label>}
                    {can && !items.length && <button className="btn danger" onClick={() => act(() => api('DELETE', `/rows/Roles/${r.id}`))}>Delete</button>}
                  </div>
                );
              })}
              {can && (
                <form className="item" onSubmit={(e) => { e.preventDefault(); act(async () => { await api('POST', '/rows/Roles', { name: newRole[d.id], department_id: d.id, holder_id: d.owner_id }); setNewRole({ ...newRole, [d.id]: '' }); }); }}>
                  <input className="input grow" placeholder={`New role in ${d.name}`} aria-label={`New role in ${d.name}`} value={newRole[d.id] || ''} onChange={(e) => setNewRole({ ...newRole, [d.id]: e.target.value })} required />
                  <button className="btn" disabled={busy}>Add role</button>
                </form>
              )}
            </div>
          );
        })}
        {can && (
          <form className="card row" onSubmit={(e) => { e.preventDefault(); act(async () => { await api('POST', '/rows/Departments', { ...nd, owner_id: snap.me.id }); setNd({ name: '', color: DEPT_COLORS[(snap.departments.length + 1) % DEPT_COLORS.length] }); }); }}>
            <label className="field grow"><span>Add a department</span><input value={nd.name} placeholder="Name" onChange={(e) => setNd({ ...nd, name: e.target.value })} required /></label>
            <div className="field"><span>Color</span><div className="row" style={{ gap: 6 }}>{DEPT_COLORS.map((c) => <button type="button" key={c} className="swatch" style={{ background: c, width: 32, height: 32 }} aria-label={`Color ${c}`} aria-pressed={nd.color === c} onClick={() => setNd({ ...nd, color: c })} />)}</div></div>
            <button className="btn primary" style={{ alignSelf: 'flex-end' }} disabled={busy}>Add department</button>
          </form>
        )}
      </section>
    </>
  );
}
