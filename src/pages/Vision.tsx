import { useEffect, useState, type FormEvent } from 'react';
import { api, dateName, type Row } from '../api';
import { useAction, useSnap } from '../App';
import { Empty, Err, lookups, Mic } from './shared';

export const PLAN_INFO: Record<string, [string, string]> = {
  '10': ['10-year plan', 'What the community needs and we have the passion to do, even if we can’t see how yet.'],
  '3': ['3-year plan', 'What is now within reach: the people and the means are in sight.'],
  '1': ['1-year plan', 'The calendar for the year, locked in at the annual summit.'],
};

/** One piece of the Mosed's identity. Directors write it in place. `starters` are ways to open the sentence. */
export function Field({ k, label, hint, rows = 3, starters = [] }: { k: string; label: string; hint: string; rows?: number; starters?: string[] }) {
  const { snap, reload } = useSnap();
  const [text, setText] = useState(snap.mosed[k] || ''), [edit, setEdit] = useState(false);
  const { busy, error, run } = useAction();
  useEffect(() => { if (!edit) setText(snap.mosed[k] || ''); }, [snap.mosed[k], edit]);
  const save = () => run(async () => { await api('PUT', '/mosed', { [k]: text.trim() }); await reload(); setEdit(false); });
  return (
    <section className="card col" style={{ gap: 8 }}>
      <div className="row"><h2>{label}</h2>{snap.director && !edit && <button className="btn quiet right" onClick={() => setEdit(true)}>{snap.mosed[k] ? 'Edit' : 'Write it'}</button>}</div>
      {edit ? <><div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}><textarea className="input" style={{ padding: 10 }} rows={rows} aria-label={label} placeholder={hint} value={text} onChange={(e) => setText(e.target.value)} autoFocus /><Mic onText={(t) => setText((x) => `${x} ${t}`.trim())} /></div>{!text.trim() && starters.length > 0 && <div className="row" style={{ gap: 6 }}><span className="small muted">Start with</span>{starters.map((x) => <button type="button" className="pill" key={x} onClick={() => setText(x)}>{x.trim()}…</button>)}</div>}<Err>{error}</Err><div className="row"><button className="btn primary" disabled={busy} onClick={save}>Save</button><button className="btn quiet" onClick={() => setEdit(false)}>Cancel</button></div></>
        : <p className={snap.mosed[k] ? 'said' : 'muted'} style={{ margin: 0 }}>{snap.mosed[k] || hint}</p>}
    </section>
  );
}

export function Values() {
  const { snap, reload } = useSnap();
  const [text, setText] = useState('');
  const { busy, error, run } = useAction();
  const values = [...snap.values].sort((a, b) => Number(a.order) - Number(b.order));
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  const add = (e: FormEvent) => { e.preventDefault(); act(async () => { await api('POST', '/rows/Values', { text, order: String(values.length + 1) }); setText(''); }); };
  return (
    <section className="card col" style={{ gap: 10 }}>
      <h2>Values</h2>
      {values.some((v) => v.meaning) ? <ul className="plan">{values.map((v) => <li key={v.id}><span className="grow"><strong>{v.text}</strong>{v.meaning && <><br /><span className="small muted">{v.meaning}</span></>}</span>{snap.director && <button className="x" aria-label={`Remove ${v.text}`} disabled={busy} onClick={() => act(() => api('DELETE', `/rows/Values/${v.id}`))}>×</button>}</li>)}</ul> : values.length ? <div className="row" style={{ gap: 8 }}>{values.map((v) => <span className="value" key={v.id}>{v.text}{snap.director && <button className="x" aria-label={`Remove ${v.text}`} disabled={busy} onClick={() => act(() => api('DELETE', `/rows/Values/${v.id}`))}>×</button>}</span>)}</div> : <span className="muted">How we act along the way, and what we look for when we hire.</span>}
      {snap.director && values.length < 7 && <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={add}><input className="input grow" placeholder="Add a value" aria-label="Add a value" value={text} onChange={(e) => setText(e.target.value)} required /><button className="btn" disabled={busy}>Add</button></form>}
      <Err>{error}</Err>
    </section>
  );
}

export const VisionFields = () => (
  <>
    <div className="two"><Field k="vision" label="Vision" hint="Where we are headed: the community we are working to bring about." /><Field k="mission" label="Mission" hint="What we do, every day, to get there." /></div>
    <Values />
    <div className="two"><Field k="slogan" label="Slogan" hint="Who we are, in one line." rows={2} /><Field k="pitch" label="Our story in a paragraph" hint="How we introduce the Mosed to someone new." rows={5} /></div>
  </>
);

/** One of the three plans. An entry can be drawn down into the plan under it. */
export function PlanList({ horizon, down }: { horizon: string; down?: string }) {
  const { snap, reload } = useSnap();
  const [text, setText] = useState('');
  const { busy, error, run } = useAction();
  const rows = snap.plans.filter((p) => p.horizon === horizon), year = String(snap.calendar.year);
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  const has = (t: string, h: string) => snap.plans.some((p) => p.horizon === h && p.text === t);
  return (
    <section className="card col" style={{ gap: 10 }}>
      <div><h2>{PLAN_INFO[horizon][0]}</h2><span className="small muted">{PLAN_INFO[horizon][1]}</span></div>
      {rows.length > 0 && <ul className="plan">{rows.map((p) => <li key={p.id}><span className="grow">{p.text}</span>{snap.director && down && (has(p.text, down) ? <span className="tag plain">In the {down}-year plan</span> : <button className="btn small" disabled={busy} onClick={() => act(() => api('POST', '/rows/Plans', { horizon: down, text: p.text, year_added: year }))}>To the {down}-year plan</button>)}{snap.director && <button className="x" aria-label={`Remove ${p.text}`} onClick={() => act(() => api('DELETE', `/rows/Plans/${p.id}`))}>×</button>}</li>)}</ul>}
      {snap.director && <form className="row" style={{ flexWrap: 'nowrap', marginTop: 'auto' }} onSubmit={(e) => { e.preventDefault(); act(async () => { await api('POST', '/rows/Plans', { horizon, text, year_added: year }); setText(''); }); }}><input className="input grow" placeholder={`Add to the ${horizon}-year plan`} aria-label={`Add to the ${horizon}-year plan`} value={text} onChange={(e) => setText(e.target.value)} required /><Mic onText={(t) => setText((x) => `${x} ${t}`.trim())} /><button className="btn" disabled={busy}>Add</button></form>}
      <Err>{error}</Err>
    </section>
  );
}

function OneYear() {
  const { snap } = useSnap();
  const L = lookups(snap);
  const events = snap.items.filter((i) => i.active === 'yes' && i.key_date_civil).sort((a, b) => a.key_date_civil.localeCompare(b.key_date_civil)), ahead = events.filter((i) => i.key_date_civil >= snap.today);
  return (
    <section className="card col" style={{ gap: 10 }}>
      <div><h2>{PLAN_INFO['1'][0]}</h2><span className="small muted">{PLAN_INFO['1'][1]}</span></div>
      {snap.plans.some((p) => p.horizon === '1') && <ul className="plan">{snap.plans.filter((p) => p.horizon === '1').map((p) => <li key={p.id}>{p.text}</li>)}</ul>}
      {ahead.length ? <ul className="plan">{ahead.slice(0, 8).map((i: Row) => <li key={i.id}><span className="stripe" style={{ background: L.color(i), minHeight: 18 }} aria-hidden="true" /><span className="grow">{i.name}</span><span className="small muted">{dateName(i.key_date)}</span></li>)}</ul> : <Empty>No dates ahead this year.</Empty>}
      <a className="btn" style={{ marginTop: 'auto' }} href="#/year">See the whole year</a>
    </section>
  );
}

export function Vision() {
  const { snap } = useSnap();
  return (
    <>
      <div className="head"><div><h1>Vision and plans</h1><span className="muted">Read at every quarterly meeting. Sharpened at the annual summit.</span></div>{snap.mosed.mission_builder && <a className="btn" href={snap.mosed.mission_builder} target="_blank" rel="noreferrer">Open the Mission Doc builder</a>}</div>
      <VisionFields />
      <h2>The three plans</h2>
      <div className="three"><PlanList horizon="10" down="3" /><PlanList horizon="3" down="1" /><OneYear /></div>
    </>
  );
}
