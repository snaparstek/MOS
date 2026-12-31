import { useState } from 'react';
import { api, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { PeopleTabs } from './Structures';
import { Empty, Err, ItemTags, lookups } from './shared';

export const PASSION: Array<[number, string]> = [[50, 'Very passionate'], [40, 'Passionate'], [30, 'Somewhat passionate'], [20, 'A little flat'], [10, 'Draining'], [0, 'Very draining']];
export const COMPETENCE: Array<[number, string]> = [[50, 'Expert at it'], [40, 'Great at it'], [30, 'Good at it'], [20, 'Slightly weak'], [10, 'Weak'], [0, 'Not able']];
export const ZONES: Array<[string, string, boolean, boolean]> = [['Aligned', 'High passion, high competence', true, true], ['Competence', 'High competence, low passion', false, true], ['Passion', 'High passion, low competence', true, false], ['Misaligned', 'Low passion, low competence', false, false]];

export const Battery = ({ passion, competence }: { passion: number; competence: number }) => <span className="battery" role="img" aria-label={`${passion + competence} percent: passion ${passion}, competence ${competence}`}><i className="p" style={{ width: `${passion}%` }} /><i className="c" style={{ width: `${competence}%` }} /></span>;

/** Zone first, then the step on each scale. */
export function Rater({ start, onSave, busy }: { start?: Row; onSave: (p: number, c: number) => void; busy?: boolean }) {
  const [p, setP] = useState<number | null>(start ? Number(start.passion) : null), [c, setC] = useState<number | null>(start ? Number(start.competence) : null);
  const [zone, setZone] = useState<string>(start?.zone || '');
  const z = ZONES.find((x) => x[0] === zone);
  const pick = (name: string) => { const n = ZONES.find((x) => x[0] === name)!; setZone(name); if (p === null || p >= 30 !== n[2]) setP(null); if (c === null || c >= 30 !== n[3]) setC(null); };
  const scale = (label: string, steps: Array<[number, string]>, high: boolean, at: number | null, set: (n: number) => void) => <div className="field"><span>{label}</span><div className="row" role="group" aria-label={label} style={{ gap: 6 }}>{steps.filter(([n]) => n >= 30 === high).map(([n, l]) => <button type="button" key={n} className="pill" aria-pressed={at === n} onClick={() => set(n)}>{l} · {n}</button>)}</div></div>;
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="zones" role="group" aria-label="Where does it fit?">{ZONES.map(([n, d]) => <button type="button" key={n} aria-pressed={zone === n} onClick={() => pick(n)}><strong>{n}</strong><span>{d}</span></button>)}</div>
      {z && scale('Passion: how empowering or draining is it?', PASSION, z[2], p, setP)}
      {z && scale('Competence: how good are you at it?', COMPETENCE, z[3], c, setC)}
      {p !== null && c !== null && <div className="live row"><span className="grow"><span className="muted small">Alignment</span><br /><strong className="big">{p + c}%</strong></span><span style={{ flex: 2, minWidth: 140 }}><Battery passion={p} competence={c} /></span><button type="button" className="btn primary" disabled={busy} onClick={() => onSave(p, c)}>Save</button></div>}
    </div>
  );
}

export function Alignment() {
  const { snap, reload } = useSnap();
  const L = lookups(snap), me = snap.me.id;
  const [who, setWho] = useState(snap.director ? '' : me), [open, setOpen] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const of = (i: Row, pid: string) => snap.ratings.find((r) => r.root === i.root && r.person_id === pid);
  const items = snap.items.filter((i) => i.active === 'yes' && (who ? i.owner_id === who : i.owner_id)).map((i) => { const r = of(i, i.owner_id); return { i, r, s: r ? Number(r.passion) + Number(r.competence) : null }; }).sort((a, b) => (a.s ?? 101) - (b.s ?? 101));
  const scored = items.filter((x) => x.s !== null), low = scored.filter((x) => x.s! < 60), mineLeft = snap.items.filter((i) => i.active === 'yes' && i.owner_id === me && !of(i, me)).length;
  return (
    <>
      <div className="head"><div><h1>Alignment</h1><span className="muted">{snap.director ? 'Directors see everyone’s scores. Everyone else sees only their own.' : 'Only you and the directors see your scores.'}</span></div></div>
      <PeopleTabs at="alignment" />
      {mineLeft > 0 && <div className="note">You have {mineLeft} {mineLeft === 1 ? 'item' : 'items'} left to score.{who !== me && <> <button className="link" onClick={() => setWho(me)}>Show mine</button></>}</div>}
      {snap.director && <div className="row" role="group" aria-label="Whose items"><button className="pill" aria-pressed={!who} onClick={() => setWho('')}>Everyone</button>{snap.people.filter((p) => snap.items.some((i) => i.owner_id === p.id)).map((p) => <button key={p.id} className="pill" aria-pressed={who === p.id} onClick={() => setWho(p.id)}>{p.name}</button>)}</div>}
      <Err>{error}</Err>
      {items.length ? <div className="list">{items.map(({ i, r, s }) => { const others = snap.ratings.filter((x) => x.root === i.root && x.person_id !== i.owner_id), better = s !== null ? others.filter((x) => Number(x.passion) + Number(x.competence) > s) : []; return (
        <div key={i.id}><button className="item" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? null : i.id)}><span className="stripe" style={{ background: L.color(i) }} aria-hidden="true" /><span className="cells align"><span className="row" style={{ gap: 6 }}><strong>{i.name}</strong><ItemTags item={i} /></span><span>{L.name(i.owner_id)}</span><span>{r ? <Battery passion={Number(r.passion)} competence={Number(r.competence)} /> : <span className="muted small">Not scored yet</span>}</span><span>{r ? <><strong>{s}%</strong> <span className="small muted">{r.zone}</span></> : ''}</span></span></button>
          {open === i.id && <div className="more col">{better.length > 0 && <span className="small">Rated it higher than its owner: {better.map((x) => `${L.name(x.person_id)} (${Number(x.passion) + Number(x.competence)}%)`).join(', ')}</span>}<strong>{i.owner_id === me ? 'How well does it fit you?' : 'How would it fit you?'}</strong>{i.owner_id !== me && <span className="small muted">Your score doesn’t change the item’s own score. It helps the directors see who could take it.</span>}<Rater key={i.id} start={of(i, me)} busy={busy} onSave={(p, c) => run(async () => { await api('PUT', `/ratings/${i.id}`, { passion: p, competence: c }); await reload(); setOpen(null); })} /></div>}</div>); })}</div> : <Empty>No items here yet.</Empty>}
      {snap.director && low.length > 0 && <section className="card row"><span className="grow"><h2>Who we need next</h2><span className="muted">Someone who loves and is good at: {low.slice(0, 6).map((x) => x.i.name).join(', ')}</span></span><a className="btn" href="#/hiring">Hiring</a></section>}
    </>
  );
}

const pct = (n: number | null) => (n === null ? '—' : `${n}%`);

/** Two candidates side by side, scored on the items of the role and on our values. The target is 80 on both. */
export function Hiring() {
  const { snap, reload } = useSnap();
  const L = lookups(snap);
  const { busy, error, run } = useAction();
  const [a, setA] = useState(snap.candidates[0]?.id || ''), [b, setB] = useState(snap.candidates[1]?.id || ''), [n, setN] = useState({ name: '', role_id: '' }), [open, setOpen] = useState<string | null>(null);
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  const both = [a, b].map((id) => snap.candidates.find((c) => c.id === id)).filter(Boolean) as Row[];
  const itemsOf = (c: Row) => snap.items.filter((i) => i.role_id === c.role_id && i.active === 'yes');
  const items = [...new Map(both.flatMap(itemsOf).map((i) => [i.id, i])).values()], values = [...snap.values].sort((x, y) => Number(x.order) - Number(y.order));
  const rate = (c: Row, i: Row) => snap.candidate_ratings.find((r) => r.candidate_id === c.id && r.root === i.root);
  const fit = (c: Row) => { const r = itemsOf(c).map((i) => rate(c, i)).filter(Boolean) as Row[]; return r.length ? Math.round(r.reduce((s, x) => s + Number(x.passion) + Number(x.competence), 0) / r.length) : null; };
  const scores = (c: Row): Record<string, number> => { try { return JSON.parse(c.value_scores || '{}'); } catch { return {}; } };
  const val = (c: Row) => { const s = scores(c), g = values.filter((v) => s[v.id]); return g.length ? Math.round((g.reduce((x, v) => x + s[v.id], 0) / (g.length * 3)) * 100) : null; };
  const mark = (v: number | null) => <strong className="big" style={{ color: v === null ? undefined : v >= 80 ? '#9BE3BC' : '#FFC9BD' }}>{pct(v)}</strong>;
  if (!snap.director) return <Empty>Hiring is for the directors.</Empty>;
  return (
    <>
      <div className="head"><div><h1>Hiring</h1><span className="muted">Look for 80% on both: how the work fits them, and how they fit our values.</span></div></div>
      <PeopleTabs at="hiring" />
      <form className="card row" onSubmit={(e) => { e.preventDefault(); act(async () => { const r = await api('POST', '/candidates', n); if (!a) setA(r.row.id); else if (!b) setB(r.row.id); setN({ ...n, name: '' }); }); }}><label className="field grow"><span>Add a candidate</span><input placeholder="Name" value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} required /></label><label className="field grow"><span>For the role</span><select value={n.role_id} onChange={(e) => setN({ ...n, role_id: e.target.value })} required><option value="">Choose a role</option>{snap.roles.map((r) => <option key={r.id} value={r.id}>{r.name}{r.holder_id ? '' : ' (open)'}</option>)}</select></label><button className="btn primary" style={{ alignSelf: 'flex-end' }} disabled={busy}>Add</button></form>
      <Err>{error}</Err>
      {snap.candidates.length > 0 && (
        <>
          <div className="live compare"><span />{[[a, setA, b], [b, setB, a]].map(([id, set, other], k) => { const c = snap.candidates.find((x) => x.id === id); return <div key={k} className="col" style={{ gap: 6 }}><select className="input" aria-label={`Candidate ${k + 1}`} value={id as string} onChange={(e) => (set as (v: string) => void)(e.target.value)}><option value="">Choose</option>{snap.candidates.filter((x) => x.id !== other).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>{c && <><span className="small muted">{L.roles.get(c.role_id)?.name}</span><div className="row"><span><span className="small muted">Alignment</span><br />{mark(fit(c))}</span><span><span className="small muted">Values</span><br />{mark(val(c))}</span></div></>}</div>; })}</div>
          {both.length > 0 && <section className="col" style={{ gap: 8 }}><h2>Alignment, item by item</h2>{items.length ? <div className="list">{items.map((i) => <div key={i.id}><div className="compare pad"><strong>{i.name}</strong>{both.map((c) => { const r = rate(c, i), key = c.id + i.id; return itemsOf(c).includes(i) ? <button key={c.id} className="bare" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}>{r ? <><Battery passion={Number(r.passion)} competence={Number(r.competence)} /><span className="small">{Number(r.passion) + Number(r.competence)}% · {r.zone}</span></> : <span className="link">Score {c.name}</span>}</button> : <span key={c.id} className="muted small">Not in this role</span>; })}</div>{both.map((c) => open === c.id + i.id && <div className="more" key={c.id}><strong>{c.name}: {i.name}</strong><Rater start={rate(c, i)} busy={busy} onSave={(p, q) => act(async () => { await api('PUT', `/ratings/${i.id}`, { passion: p, competence: q, candidate_id: c.id }); setOpen(null); })} /></div>)}</div>)}</div> : <Empty>This role has no active items to score against yet.</Empty>}</section>}
          {both.length > 0 && <section className="col" style={{ gap: 8 }}><h2>Values</h2>{values.length ? <div className="list">{values.map((v) => <div className="compare pad" key={v.id}><strong>{v.text}</strong>{both.map((c) => <span className="row" role="group" aria-label={`${c.name}: ${v.text}`} key={c.id} style={{ gap: 6 }}>{[1, 2, 3].map((s) => <button key={s} className="day" aria-pressed={scores(c)[v.id] === s} disabled={busy} onClick={() => act(() => api('PATCH', `/candidates/${c.id}`, { value_scores: { ...scores(c), [v.id]: s } }))}>{s}</button>)}</span>)}</div>)}</div> : <Empty>Add your values on the Vision and plans page first.</Empty>}</section>}
          {both.length > 0 && <div className="row">{both.map((c) => <button key={c.id} className="btn danger" disabled={busy} onClick={() => confirm(`Remove ${c.name} and their scores?`) && act(() => api('DELETE', `/candidates/${c.id}`))}>Remove {c.name}</button>)}</div>}
        </>
      )}
      {!snap.candidates.length && <Empty>Add a candidate and choose the role. You’ll score how each of its items fits them, the same way we score ourselves.</Empty>}
    </>
  );
}
