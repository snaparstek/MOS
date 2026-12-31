import { useState } from 'react';
import { api, HEBREW_MONTHS, keyDateText, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { Debrief } from './Meeting';
import { SystemSteps } from './Systems';
import { AddTask, carriesGoal, ItemTags, lookups, offsetText, patternText, planningQuarter, RHYTHMS, TaskLine, Trend, TYPES } from './shared';


export function Dashboard() {
  const { snap } = useSnap();
  const L = lookups(snap);
  const q = snap.calendar.quarter;
  const [f, setF] = useState({ quarter: true, type: '', dept: '', owner: '', inactive: false });
  const [open, setOpen] = useState<string | null>(null); // an item id, or "new"

  const shown = snap.items
    .filter((i) => f.inactive || i.active === 'yes')
    .filter((i) => !f.quarter || !i.live_quarter || Number(i.live_quarter) === q || (i.rhythm === 'Annual' && planningQuarter(Number(i.live_quarter)) === q))
    .filter((i) => (!f.type || i.type === f.type) && (!f.dept || i.department_id === f.dept) && (!f.owner || i.owner_id === f.owner))
    .map((i) => ({ i, goal: L.goalOf(i.id) }))
    .sort((a, b) => Number(b.goal?.priority === 'yes') - Number(a.goal?.priority === 'yes') || a.i.name.localeCompare(b.i.name));
  const item = open && open !== 'new' ? snap.items.find((i) => i.id === open) : undefined;

  return (
    <>
      <div className="head">
        <div><h1>Dashboard</h1><span className="muted">{snap.items.filter((i) => i.active === 'yes').length} active items · Quarter {q}</span></div>
        {snap.director && <button className="btn primary" onClick={() => setOpen('new')}>New item</button>}
      </div>
      <div className="row" role="group" aria-label="Filters">
        <button className="pill" aria-pressed={f.quarter} onClick={() => setF({ ...f, quarter: !f.quarter })}>Quarter {q}</button>
        <select className="pill" aria-label="Type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="">Type: all</option>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        <select className="pill" aria-label="Department" value={f.dept} onChange={(e) => setF({ ...f, dept: e.target.value })}><option value="">Department: all</option>{snap.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <select className="pill" aria-label="Owner" value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })}><option value="">Owner: all</option>{snap.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <button className="pill" aria-pressed={f.inactive} onClick={() => setF({ ...f, inactive: !f.inactive })}>Show inactive</button>
      </div>
      <div className="list">
        <div className="item wide-only"><span className="stripe" style={{ minHeight: 0 }} /><div className="cells head-row"><span>Item</span><span>Role</span><span>Owner</span><span>Goal this quarter</span></div></div>
        {shown.map(({ i, goal }) => (
          <button className="item" key={i.id} onClick={() => setOpen(i.id)} style={{ opacity: i.active === 'yes' ? 1 : 0.55 }}>
            <span className="stripe" style={{ background: L.color(i) }} aria-hidden="true" />
            <div className="cells">
              <span className="row" style={{ gap: 6 }}><strong>{i.name}</strong><ItemTags item={i} priority={goal?.priority === 'yes'} />{i.active !== 'yes' && <span className="tag plain">Inactive</span>}</span>
              <span>{L.roles.get(i.role_id)?.name}</span>
              <span>{L.name(i.owner_id) || <span className="tag open">No owner</span>}</span>
              <span>{!carriesGoal(i) ? <span className="muted">Tasks only</span> : goal ? <><strong>{goal.target}</strong> {goal.counts}</> : <span className="muted">No goal yet</span>}</span>
            </div>
          </button>
        ))}
        {!shown.length && <div className="item muted">No items match these filters.</div>}
      </div>
      <div className="row small muted">{snap.departments.map((d) => <span className="row" key={d.id} style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 2, background: d.color }} aria-hidden="true" />{d.name}</span>)}</div>
      {open && <ItemWindow key={open} item={item} onClose={() => setOpen(null)} />}
    </>
  );
}

function ItemWindow({ item, onClose }: { item?: Row; onClose: () => void }) {
  const { snap, reload } = useSnap();
  const L = lookups(snap);
  const can = snap.director;
  const heb = /^H:(\d+) (.+)$/.exec(item?.key_date || '');
  const [f, setF] = useState({
    name: item?.name || '', type: item?.type || 'Project', rhythm: item?.rhythm || 'Annual', role_id: item?.role_id || '',
    active: item ? item.active === 'yes' : true, mission_doc: item?.mission_doc || '',
    dateKind: !item?.key_date ? 'none' : heb ? 'hebrew' : 'civil', hDay: heb?.[1] || '1', hMonth: heb?.[2] || 'Tishri', cDate: heb ? '' : item?.key_date || '',
  });
  const goal = item && L.goalOf(item.id);
  const [g, setG] = useState({ target: goal?.target || '', counts: goal?.counts || '', priority: goal?.priority === 'yes' });
  const [own, setOwn] = useState({ open: false, person_id: '', mode: 'role', new_role_name: '' });
  const { busy, error, run } = useAction();
  const role = item && L.roles.get(item.role_id);
  const siblings = item ? snap.items.filter((i) => i.role_id === item.role_id && i.id !== item.id) : [];
  const done = async () => { await reload(); onClose(); };

  const save = () => run(async () => {
    const key_date = f.dateKind === 'hebrew' ? `H:${f.hDay} ${f.hMonth}` : f.dateKind === 'civil' ? f.cDate : '';
    const body = { name: f.name, type: f.type, rhythm: f.rhythm, role_id: f.role_id, active: f.active, mission_doc: f.mission_doc, key_date };
    const saved = await api(item ? 'PATCH' : 'POST', item ? `/rows/Items/${item.id}` : '/rows/Items', body);
    if (item && carriesGoal(saved.row) && g.target.trim()) {
      const gb = { item_id: item.id, year: String(snap.calendar.year), quarter: String(snap.calendar.quarter), target: g.target, counts: g.counts, kind: Number(saved.row.live_quarter) === snap.calendar.quarter || !saved.row.live_quarter ? 'live' : 'planning', priority: g.priority };
      await api(goal ? 'PATCH' : 'POST', goal ? `/rows/Goals/${goal.id}` : '/rows/Goals', gb);
    }
    await done();
  });

  return (
    <div className="overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="drawer" role="dialog" aria-modal="true" aria-label={item ? item.name : 'New item'}>
        <div className="row"><h1 className="grow">{item ? item.name : 'New item'}</h1><button className="btn quiet" onClick={onClose}>Close</button></div>

        {item && (
          <section className="live col" style={{ gap: 8 }}>
            <div className="row"><strong className="grow">This quarter</strong>{carriesGoal(item) && <Trend itemId={item.id} />}</div>
            {carriesGoal(item)
              ? <div className="row"><span style={{ font: "600 26px 'Space Grotesk', sans-serif" }}>{goal?.target || '—'}</span><span className="muted">{goal?.counts || 'No goal set for Quarter ' + snap.calendar.quarter}</span>{goal?.priority === 'yes' && <span className="tag priority right">Priority</span>}</div>
              : <span className="muted">Runs on tasks, with no goal number.</span>}
          </section>
        )}

        <section className="card col">
          <div className="row"><h2>Details</h2>{!can && <span className="small muted right">Only directors can edit</span>}</div>
          <label className="field"><span>Name</span><input value={f.name} disabled={!can} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <div className="row">
            <label className="field grow"><span>Type</span><select value={f.type} disabled={!can} onChange={(e) => setF({ ...f, type: e.target.value })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label className="field grow"><span>Rhythm</span><select value={f.rhythm} disabled={!can} onChange={(e) => setF({ ...f, rhythm: e.target.value })}>{RHYTHMS.map((t) => <option key={t}>{t}</option>)}</select></label>
          </div>
          <label className="field"><span>Role</span>
            <select value={f.role_id} disabled={!can} onChange={(e) => setF({ ...f, role_id: e.target.value })}>
              <option value="">Choose a role</option>
              {snap.departments.map((d) => <optgroup key={d.id} label={d.name}>{snap.roles.filter((r) => r.department_id === d.id).map((r) => <option key={r.id} value={r.id}>{r.name} · {L.name(r.holder_id) || 'nobody yet'}</option>)}</optgroup>)}
            </select>
          </label>
          <div className="field"><span>Key date</span>
            <div className="row">
              <select className="input" style={{ width: 150 }} aria-label="Kind of date" value={f.dateKind} disabled={!can} onChange={(e) => setF({ ...f, dateKind: e.target.value })}><option value="none">No date</option><option value="hebrew">Hebrew date</option><option value="civil">English date</option></select>
              {f.dateKind === 'hebrew' && <><input className="input" style={{ width: 70 }} type="number" min={1} max={30} aria-label="Day" value={f.hDay} disabled={!can} onChange={(e) => setF({ ...f, hDay: e.target.value })} /><select className="input" style={{ width: 140 }} aria-label="Month" value={f.hMonth} disabled={!can} onChange={(e) => setF({ ...f, hMonth: e.target.value })}>{HEBREW_MONTHS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></>}
              {f.dateKind === 'civil' && <input className="input" style={{ width: 170 }} type="date" aria-label="Date" value={f.cDate} disabled={!can} onChange={(e) => setF({ ...f, cDate: e.target.value })} />}
            </div>
            {item?.key_date && <span className="small muted">{keyDateText(item)}{item.live_quarter ? ` · Quarter ${item.live_quarter}` : ''}{item.rhythm === 'Annual' && item.live_quarter ? `, planned in Quarter ${planningQuarter(Number(item.live_quarter))}` : ''}</span>}
          </div>
          <label className="field"><span>Mission document</span><input type="url" placeholder="Paste a link" value={f.mission_doc} disabled={!can} onChange={(e) => setF({ ...f, mission_doc: e.target.value })} /></label>
          <label className="row"><input type="checkbox" checked={f.active} disabled={!can} onChange={(e) => setF({ ...f, active: e.target.checked })} style={{ width: 18, height: 18 }} /><span>Active<br /><span className="hint">Inactive items are kept but don’t come up in meetings.</span></span></label>
        </section>

        {item && can && carriesGoal(item) && (
          <section className="card col">
            <h2>Goal for Quarter {snap.calendar.quarter}</h2>
            <div className="row">
              <label className="field" style={{ width: 110 }}><span>Goal</span><input inputMode="decimal" value={g.target} onChange={(e) => setG({ ...g, target: e.target.value })} /></label>
              <label className="field grow"><span>What it counts</span><input value={g.counts} placeholder="guests, sponsors, pages live" onChange={(e) => setG({ ...g, counts: e.target.value })} /></label>
            </div>
            <label className="row"><input type="checkbox" checked={g.priority} onChange={(e) => setG({ ...g, priority: e.target.checked })} style={{ width: 18, height: 18 }} /><span>Priority this quarter<br /><span className="hint">Priorities show first on every list.</span></span></label>
          </section>
        )}

        {item && (
          <section className="card col">
            <div className="row"><h2>Owner</h2><span className="right">{L.name(item.owner_id) || <span className="tag open">Nobody yet</span>} · {role?.name}</span></div>
            {can && !own.open && <button className="btn" onClick={() => setOwn({ ...own, open: true })}>Change owner</button>}
            {can && own.open && (
              <>
                <label className="field"><span>New owner</span><select value={own.person_id} onChange={(e) => setOwn({ ...own, person_id: e.target.value })}><option value="">Choose a person</option>{snap.people.filter((p) => p.id !== item.owner_id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
                {siblings.length > 0 && (
                  <div className="col" style={{ gap: 6 }}>
                    <span className="small muted">The {role?.name} role also includes {siblings.map((s) => s.name).join(', ')}.</span>
                    <label className="row"><input type="radio" name="mode" checked={own.mode === 'role'} onChange={() => setOwn({ ...own, mode: 'role' })} /><span>Move the whole role</span></label>
                    <label className="row"><input type="radio" name="mode" checked={own.mode === 'split'} onChange={() => setOwn({ ...own, mode: 'split' })} /><span>Move only this item, into a new role</span></label>
                    {own.mode === 'split' && <label className="field"><span>Name of the new role</span><input value={own.new_role_name} onChange={(e) => setOwn({ ...own, new_role_name: e.target.value })} /></label>}
                  </div>
                )}
                <button className="btn primary" disabled={busy || !own.person_id} onClick={() => run(async () => { await api('POST', `/items/${item.id}/owner`, { ...own, mode: siblings.length ? own.mode : 'role' }); await done(); })}>Save owner</button>
              </>
            )}
          </section>
        )}

        {item && <ItemWork item={item} />}

        {error && <div className="err" role="alert">{error}</div>}
        {can && (
          <div className="row">
            <button className="btn primary" disabled={busy} onClick={save}>{item ? 'Save' : 'Add item'}</button>
            {item && <button className="btn danger right" disabled={busy} onClick={() => { if (confirm(`Delete ${item.name}? This cannot be undone.`)) run(async () => { await api('DELETE', `/rows/Items/${item.id}`); await done(); }); }}>Delete item</button>}
          </div>
        )}
      </div>
    </div>
  );
}

/** What goes on inside an item: its tasks, its routines, how it is done and how it went last time. */
function ItemWork({ item }: { item: Row }) {
  const { snap, reload } = useSnap();
  const L = lookups(snap);
  const { run } = useAction();
  const tasks = snap.tasks.filter((t) => t.item_id === item.id && t.done !== 'yes' && t.personal !== 'yes' && t.source !== 'daily');
  const routines = [...snap.recurrences.filter((r) => r.item_id === item.id).map((r) => ({ id: r.id, title: r.title, owner: r.owner_id, when: patternText(r.pattern) })), ...snap.templates.filter((r) => r.item_id === item.id).sort((a, b) => Number(a.offset_days) - Number(b.offset_days)).map((r) => ({ id: r.id, title: r.title, owner: r.usual_owner_id, when: offsetText(Number(r.offset_days)) }))];
  const systems = snap.systems.filter((s) => (s.attached_kind === 'item' && s.attached_root === item.root) || (s.attached_kind === 'department' && s.attached_id === item.department_id));
  const lastYear = item.copied_from ? snap.debriefs.find((d) => d.item_id === item.copied_from) : undefined;
  const over = item.key_date_civil && item.key_date_civil < snap.today;
  return (
    <>
      <section className="col" style={{ gap: 8 }}><h2>Tasks</h2>{tasks.length > 0 && <div className="list">{tasks.map((t) => <TaskLine key={t.id} task={t} />)}</div>}<div className="card"><AddTask itemId={item.id} /></div></section>
      {routines.length > 0 && <section className="col" style={{ gap: 8 }}><div><h2>Template</h2><span className="small muted">The routines that come back with this item. They turn into tasks by themselves in the week they are due.</span></div><div className="list">{routines.map((r) => <div className="item" key={r.id}><span className="grow"><strong>{r.title}</strong><br /><span className="small muted">{L.name(r.owner) || L.name(item.owner_id)}</span></span><span className="tag plain">{r.when}</span><button className="x" aria-label={`Remove ${r.title}`} onClick={() => run(async () => { await api('DELETE', `/routines/${r.id}`); await reload(); })}>×</button></div>)}</div></section>}
      {systems.length > 0 && <section className="card col" style={{ gap: 6 }}><h2>How we do it</h2>{systems.map((s) => <details className="peek" key={s.id}><summary>{s.title}</summary><SystemSteps system={s} /></details>)}</section>}
      {lastYear && (lastYear.worked || lastYear.change) && <section className="card col" style={{ gap: 6 }}><h2>From last year</h2>{lastYear.worked && <span><strong>What worked:</strong> {lastYear.worked}</span>}{lastYear.change && <span><strong>What to change:</strong> {lastYear.change}</span>}</section>}
      {over && <Debrief item={item} owner={L.name(item.owner_id)} />}
    </>
  );
}
