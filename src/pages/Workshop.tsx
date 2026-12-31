import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, civil, dateName, type Row, type WorkshopStep } from '../api';
import { useAction, useSnap } from '../App';
import { TERMS } from '../../server/terms';
import { Icon } from '../icons';
import { Rater, ZONES } from './Alignment';
import { LevelTag, LEVELS } from './Community';
import { BrandFields } from './Settings';
import { VisionFields } from './Vision';
import { DateField, Empty, Err, lookups, low, Mic, RHYTHMS, TYPES } from './shared';

const TYPE_TERM: Record<string, string> = { Project: 'project', Infrastructure: 'infrastructure', Product: 'product', Campaign: 'campaign', System: 'system', Task: 'task', Routine: 'routine' };
const meaning = (word: string) => TERMS[TYPE_TERM[word]]?.text || '';
const icon = (word: string) => TERMS[TYPE_TERM[word]]?.icon || 'item';
const A_WORD: Record<string, string> = { Project: 'a project', Infrastructure: 'infrastructure', Product: 'a product', Campaign: 'a campaign', System: 'a system' };
const KIND_ICON: Record<string, string> = { mosed: 'mosed', team: 'weekly', list: 'item', work: 'project', tasks: 'routine', dates: 'date', owners: 'owner', align: 'alignment', levels: 'eichus', agreed: 'task', talk: 'issue' };

export function Workshop({ part }: { part?: string }) {
  const { snap, reload } = useSnap();
  const { state, cards } = snap.workshop, steps = snap.workshop.steps.filter((s) => s.on), boss = snap.super_director;
  const { busy, error, run } = useAction();
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); scrollTo(0, 0); });
  if (part === 'edit' && boss) return <Editor />;
  if (part === 'practice') return <Practice />;
  const at = Math.max(0, steps.findIndex((s) => s.id === state.step)), step = steps[at], total = steps.reduce((a, s) => a + s.minutes, 0);
  const go = (s: WorkshopStep) => act(() => api('PUT', '/workshop/state', { status: 'running', step: s.id }));
  const running = state.status === 'running' && step;
  if (!running) {
    return (
      <>
        <div className="head"><div><h1>Workshop</h1><span className="muted">{steps.length} steps · about {total >= 60 ? `${Math.floor(total / 60)} hour${total >= 120 ? 's' : ''}${total % 60 ? ` and ${total % 60} minutes` : ''}` : `${total} minutes`}</span></div>{boss && <a className="btn" href="#/workshop/edit">Edit the workshop</a>}</div>
        <div className="two">
          <section className="wine col"><h2>{state.status === 'done' ? 'You’ve been through it' : 'Set up your Mosed, together'}</h2><p>{state.status === 'done' ? 'Everything the team agreed on is in the app. You can go over it again whenever someone joins, or when things have changed.' : 'We learn the words by using them on our own work, dates and people. By the end, your app is set up.'}</p>
            <ol className="wsteps">{steps.map((s, i) => <li key={s.id}><Icon name={KIND_ICON[s.kind] || 'item'} /><span className="grow">{i + 1}. {s.title}{s.directorsOnly && ' · directors only'}</span><span className="small">{s.minutes} min</span></li>)}</ol></section>
          <section className="col" style={{ gap: 12 }}>
            {boss ? <div className="card col"><h2>{state.status === 'done' ? 'Go over it again' : state.status === 'paused' ? 'You stopped in the middle' : 'You lead this'}</h2><span className="muted">Open it on a big screen. Everyone else opens MOS on their phone and follows along.</span><div className="row"><button className="btn primary" disabled={busy} onClick={() => go(state.status === 'paused' && step ? step : steps[0])}>{state.status === 'paused' ? 'Pick up where we stopped' : state.status === 'done' ? 'Open it again' : 'Start the workshop'}</button>{state.started && <button className="btn quiet" disabled={busy} onClick={() => confirm('Start over? The lists and answers are cleared. What is already in the app stays.') && act(() => api('POST', '/workshop/restart'))}>Start over</button>}</div><Err>{error}</Err></div>
              : <div className="card"><strong>{snap.people.find((p) => p.super === 'yes')?.name || 'The super director'}</strong> opens the workshop. This page follows along once it starts.</div>}
            {cards.some((c) => c.type && c.list === 'thing') && state.status === 'done' && <div className="card col"><h2>New to the team?</h2><span className="muted">Go through it on your own, and see how your answers compare with what the team agreed.</span><a className="btn" style={{ alignSelf: 'flex-start' }} href="#/workshop/practice">Practice on your own</a></div>}
          </section>
        </div>
      </>
    );
  }
  const props = { step, boss };
  const body: Record<string, ReactNode> = { mosed: <OurMosed />, team: <Team />, list: <OurList {...props} />, work: <Work />, tasks: <Jobs {...props} />, dates: <Dates />, owners: <Owners />, align: <Align {...props} />, levels: <Levels />, agreed: <Agreed />, talk: <Talk {...props} /> };
  const last = at === steps.length - 1;
  return (
    <>
      <div className="head"><div><span className="muted">Workshop · step {at + 1} of {steps.length} · {step.minutes} min</span><h1>{step.title}</h1></div>{boss && <div className="row"><button className="btn quiet" disabled={busy} onClick={() => act(() => api('PUT', '/workshop/state', { status: 'paused' }))}>Stop for now</button><a className="btn quiet" href="#/workshop/edit">Edit</a></div>}</div>
      <div className="steps"><ol>{steps.map((s, i) => <li key={s.id}><button className="pill" aria-current={i === at ? 'step' : undefined} disabled={!boss || busy} onClick={() => go(s)}>{i + 1} {s.title}</button></li>)}</ol></div>
      {step.text && <p className="lead">{step.text}</p>}
      <Err>{error}</Err>
      {step.directorsOnly && !snap.director ? <Empty>The directors do this part together. Take five.</Empty> : <div className="col" key={step.id} style={{ gap: 16 }}>{body[step.kind]}</div>}
      {boss && !last && <div className="row">{at > 0 && <button className="btn quiet" disabled={busy} onClick={() => go(steps[at - 1])}>Back</button>}<button className="btn primary right" disabled={busy} onClick={() => act(async () => { if (step.kind === 'owners') await api('POST', '/workshop/apply'); await api('PUT', '/workshop/state', { step: steps[at + 1].id }); })}>{step.kind === 'owners' ? `Save to the dashboard, then ${low(steps[at + 1].title)}` : `Next: ${low(steps[at + 1].title)}`}</button></div>}
      {!boss && <span className="small muted">This page follows along.</span>}
    </>
  );
}

/** Who has answered a question, and what, once the answers are shown. */
function useAnswers() {
  const { snap, reload } = useSnap();
  const L = lookups(snap), { busy, error, run, save } = useAction();
  const of = (card: string, q: string) => snap.workshop.answers.filter((a) => a.card_id === card && a.question === q);
  const mine = (card: string, q: string) => of(card, q).find((a) => a.person_id === snap.me.id)?.value || '';
  const say = (card_id: string, question: string, value: string) => run(async () => { await api('POST', '/workshop/answers', { card_id, question, value }); await reload(); });
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  const keep = (fn: () => Promise<unknown>) => save(async () => { await fn(); await reload(); });
  return { of, mine, say, act, keep, busy, error, open: snap.workshop.state.reveal === 'yes', who: (card: string, q: string, value: string) => of(card, q).filter((a) => a.value === value).map((a) => L.name(a.person_id)) };
}

const Reveal = ({ open, busy, act, count }: { open: boolean; busy: boolean; act: (fn: () => Promise<unknown>) => unknown; count?: string }) => <div className="row">{count && <span className="muted">{count}</span>}<button className="btn primary" disabled={busy} onClick={() => act(() => api('PUT', '/workshop/state', { reveal: !open }))}>{open ? 'Hide the answers' : 'Show the answers'}</button></div>;

function OurMosed() {
  const { snap, reload } = useSnap();
  const [f, setF] = useState({ name: snap.mosed.name, logo: snap.mosed.logo, color: snap.mosed.color }), [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  return (
    <>
      {snap.director && <section className="card col"><h2>Name and look</h2><label className="field"><span>Name</span><input value={f.name} onChange={(e) => { setF({ ...f, name: e.target.value }); setSaved(false); }} /></label><BrandFields value={f} onChange={(b) => { setF({ ...f, ...b }); setSaved(false); }} /><Err>{error}</Err><div className="row"><button className="btn primary" disabled={busy} onClick={() => run(async () => { await api('PUT', '/mosed', f); await reload(); setSaved(true); })}>Save</button>{saved && <span className="small" role="status" style={{ color: 'var(--on)' }}>Saved</span>}</div></section>}
      <VisionFields />
    </>
  );
}

function Team() {
  const { snap, reload } = useSnap();
  const [f, setF] = useState({ name: '', kind: 'staff', director: false }), [links, setLinks] = useState<Record<string, string>>({}), [copied, setCopied] = useState('');
  const { busy, error, run } = useAction();
  const add = (e: FormEvent) => { e.preventDefault(); run(async () => { const r = await api('POST', '/people', f); setLinks({ ...links, [r.person.id]: r.link }); setF({ ...f, name: '', director: false }); await reload(); }); };
  return (
    <>
      <div className="list">{snap.people.map((p) => <div className="item wraps" key={p.id}><span className="grow"><strong>{p.name}</strong> {p.super === 'yes' ? <span className="tag super">Super director</span> : p.director === 'yes' && <span className="tag priority">Director</span>}</span>
        {p.has_pin === 'yes' ? <span className="tag st on">Joined</span> : links[p.id] ? <span className="row grow" style={{ flexWrap: 'nowrap' }}><input className="input grow" readOnly aria-label={`Sign-in link for ${p.name}`} value={links[p.id]} onFocus={(e) => e.target.select()} /><button className="btn" onClick={() => { navigator.clipboard?.writeText(links[p.id]); setCopied(p.id); }}>{copied === p.id ? 'Copied' : 'Copy link'}</button></span>
          : snap.director && <button className="btn" disabled={busy} onClick={() => run(async () => { const r = await api('POST', `/people/${p.id}/invite`); setLinks({ ...links, [p.id]: r.link }); await reload(); })}>Get their sign-in link</button>}</div>)}</div>
      {snap.director && <form className="card row" onSubmit={add}><label className="field grow"><span>Add a person</span><input placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label><label className="field" style={{ width: 140 }}><span>Type</span><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="staff">Staff</option><option value="volunteer">Volunteer</option><option value="lay leader">Lay leader</option><option value="donor">Donor</option></select></label><label className="row" style={{ minHeight: 40, alignSelf: 'flex-end' }}><input type="checkbox" className="tick" checked={f.director} onChange={(e) => setF({ ...f, director: e.target.checked })} /><span>Director</span></label><button className="btn primary" style={{ alignSelf: 'flex-end' }} disabled={busy}>Add</button></form>}
      <Err>{error}</Err>
      <span className="small muted">Each link works once and lasts 7 days.</span>
    </>
  );
}

const LISTS: Array<[string, string, string, string]> = [['thing', 'What we do', 'Something we do', 'item'], ['date', 'Our dates', 'An event', 'date'], ['person', 'Our people', 'A name', 'weekly']];
function OurList({ step, boss }: { step: WorkshopStep; boss: boolean }) {
  const { snap, reload } = useSnap();
  const { cards } = snap.workshop;
  const [pull, setPull] = useState(false);
  const { busy, error, run } = useAction();
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  return (
    <>
      <div className="three">{LISTS.map(([list, title, hint, icon]) => { const mine = cards.filter((c) => c.list === list); return (
        <section className="card col" key={list} style={{ gap: 10 }}><div className="row"><Icon name={icon} /><h2 className="grow">{title}</h2><span className={`tag st ${mine.length >= 10 ? 'on' : 'none'}`}>{mine.length} of 10</span></div>
          <AddCard list={list} hint={hint} />
          {mine.length > 0 && <ul className="plan">{mine.map((c) => <li key={c.id}><span className="grow">{c.text}{c.date && <span className="muted small"> · {dateName(c.date)}</span>}</span>{c.item_id && <span className="tag plain">In the app</span>}{(boss || c.by === snap.me.id) && <button className="x" aria-label={`Take off ${c.text}`} disabled={busy} onClick={() => act(() => api('DELETE', `/workshop/cards/${c.id}`))}>×</button>}</li>)}</ul>}</section>); })}</div>
      {step.examples && cards.filter((c) => c.list === 'thing').length < 10 && <span className="muted">Need a push? Think of {step.examples.split('\n').filter(Boolean).join(', ')}.</span>}
      <Err>{error}</Err>
      {boss && <div className="row">{snap.items.length > 0 && <button className="btn" onClick={() => setPull(!pull)}>Use what’s already in our dashboard</button>}{!snap.items.length && <button className="btn" disabled={busy} onClick={() => act(() => api('POST', '/workshop/starter'))}>Start from a typical Chabad House</button>}</div>}
      {pull && <Pull onDone={() => setPull(false)} />}
    </>
  );
}

function AddCard({ list, hint, cardId }: { list: string; hint: string; cardId?: string }) {
  const { reload } = useSnap();
  const [text, setText] = useState(''), [date, setDate] = useState(''), [k, setK] = useState(0);
  const { busy, error, run } = useAction();
  const submit = (e: FormEvent) => { e.preventDefault(); run(async () => { await api('POST', '/workshop/cards', { list, texts: list === 'date' ? [text] : text.split(/\n|, /), date, card_id: cardId }); setText(''); setDate(''); setK(k + 1); await reload(); }); };
  return <form className="col" style={{ gap: 8 }} onSubmit={submit}><div className="row" style={{ flexWrap: 'nowrap' }}><input className="input grow" placeholder={hint} aria-label={hint} value={text} onChange={(e) => setText(e.target.value)} required /><Mic onText={(t) => setText((x) => `${x} ${t}`.trim())} /><button className="btn" disabled={busy}>Add</button></div>{list === 'date' && <DateField key={k} value={date} onChange={setDate} />}<Err>{error}</Err></form>;
}

/** Choosing which of the real items to practice on. It starts with one or two of each kind. */
function Pull({ onDone }: { onDone: () => void }) {
  const { snap, reload } = useSnap();
  const had = new Set(snap.workshop.cards.map((c) => c.item_id)), free = snap.items.filter((i) => i.active === 'yes' && !had.has(i.id));
  const [ids, setIds] = useState<string[]>(() => [...TYPES.flatMap((t) => free.filter((i) => i.type === t && !(i.rhythm === 'Annual' && i.key_date)).slice(0, 2)), ...free.filter((i) => i.rhythm === 'Annual' && i.key_date).slice(0, 10)].map((i) => i.id));
  const { busy, error, run } = useAction();
  return (
    <section className="card col"><div className="row"><div className="grow"><h2>Which ones should we practice on?</h2><span className="small muted">Ten of each is plenty. {ids.length} chosen.</span></div><button className="btn quiet" onClick={() => setIds(ids.length === free.length ? [] : free.map((i) => i.id))}>{ids.length === free.length ? 'Choose none' : 'Choose all'}</button><button className="btn primary" disabled={busy || !ids.length} onClick={() => run(async () => { await api('POST', '/workshop/pull', { ids }); await reload(); onDone(); })}>Put them on the list</button></div><Err>{error}</Err>
      <div className="pullgrid">{snap.departments.map((d) => { const mine = free.filter((i) => i.department_id === d.id); return mine.length ? <div key={d.id}><strong>{d.name}</strong>{mine.map((i) => <label className="row small" key={i.id}><input type="checkbox" checked={ids.includes(i.id)} onChange={(e) => setIds(e.target.checked ? [...ids, i.id] : ids.filter((x) => x !== i.id))} /><span>{i.name}</span></label>)}</div> : null; })}</div></section>
  );
}

/** One thing at a time: what is it, and how often does it come around? */
function Work() {
  const { snap } = useSnap();
  const A = useAnswers(), boss = snap.super_director;
  const things = snap.workshop.cards.filter((c) => c.list === 'thing');
  const card = things.find((c) => c.id === snap.workshop.state.card) || things.find((c) => !c.type) || things[0];
  const [settle, setSettle] = useState({ type: '', rhythm: '' });
  useEffect(() => { setSettle({ type: '', rhythm: '' }); }, [card?.id]);
  if (!card) return <Empty>Put some things on the list first.</Empty>;
  const type = settle.type || card.type, rhythm = settle.rhythm || card.rhythm, answers = A.of(card.id, 'type');
  const given = [...new Set(answers.map((a) => a.value))].filter(Boolean), differ = A.open && given.length > 1;
  const next = things[things.indexOf(card) + 1] || things.find((c) => !c.type && c.id !== card.id);
  const show = (id: string) => A.act(() => api('PUT', '/workshop/state', { card: id }));
  return (
    <div className="two side">
      <section className="list tall" style={{ alignSelf: 'start' }}>{things.map((c) => <button className={`item${c.id === card.id ? ' now' : ''}`} key={c.id} disabled={!boss} onClick={() => show(c.id)}><span className="grow">{c.text}</span>{c.type && <span className={`tag ${c.type}`}>{c.type}</span>}</button>)}</section>
      <section className="col">
        <div className="wine"><span className="small">{things.indexOf(card) + 1} of {things.length}</span><h2 style={{ fontSize: 26 }}>{card.text}</h2></div>
        <strong>What is it?</strong>
        <div className="choices">{TYPES.map((t) => <button key={t} aria-pressed={(A.open && boss ? type : A.mine(card.id, 'type')) === t} disabled={A.busy || (A.open && !boss)} onClick={() => (A.open && boss ? setSettle({ ...settle, type: t }) : A.say(card.id, 'type', t))}><Icon name={icon(t)} /><strong>{t}</strong><span className="small">{meaning(t)}</span>{A.open && <Names of={A.who(card.id, 'type', t)} />}</button>)}</div>
        <strong>How often does it come around?</strong>
        <div className="row" role="group" aria-label="Rhythm" style={{ gap: 6 }}>{RHYTHMS.map((r) => <button key={r} className="pill" aria-pressed={(A.open && boss ? rhythm : A.mine(card.id, 'rhythm')) === r} disabled={A.busy || (A.open && !boss)} onClick={() => (A.open && boss ? setSettle({ ...settle, rhythm: r }) : A.say(card.id, 'rhythm', r))}>{r}{A.open && A.who(card.id, 'rhythm', r).length > 0 && ` · ${A.who(card.id, 'rhythm', r).length}`}</button>)}</div>
        {differ && <div className="note"><strong>We see it differently.</strong> {given.slice(0, 2).map((g, i) => <span key={g}>{i ? ' Or ' : 'Is it '}{A_WORD[g]}: {meaning(g).replace(/\.$/, '').replace(/^./, (x) => x.toLowerCase())}?</span>)}</div>}
        {!boss && card.type && <span className="muted">We agreed: <strong>{card.type}</strong>{card.rhythm && `, ${card.rhythm.toLowerCase()}`}</span>}
        <Err>{A.error}</Err>
        {boss && <div className="row"><Reveal open={A.open} busy={A.busy} act={A.act} count={`${answers.length} of ${snap.people.length} answered`} />{A.open && <button className="btn right" disabled={A.busy || !type || !rhythm} onClick={() => A.act(async () => { await api('PATCH', `/workshop/cards/${card.id}`, { type, rhythm }); if (next) await api('PUT', '/workshop/state', { card: next.id }); })}>{type && rhythm ? `We agree: ${type}, ${rhythm.toLowerCase()}` : 'Choose what we agree on'}</button>}</div>}
      </section>
    </div>
  );
}
const Names = ({ of }: { of: string[] }) => (of.length ? <span className="names">{of.join(', ')}</span> : null);

const EVERY: Array<[string, string]> = [['Daily', 'Every day'], ['Weekly', 'Every week'], ['Monthly', 'Every month'], ['Annual', 'Every year']];
function Jobs({ step, boss }: { step: WorkshopStep; boss: boolean }) {
  const { snap } = useSnap();
  const A = useAnswers();
  const jobs = snap.workshop.cards.filter((c) => c.list === 'job'), things = snap.workshop.cards.filter((c) => c.list === 'thing' || c.list === 'date');
  const ideas = step.examples.split('\n').map((x) => x.trim()).filter((x) => x && !jobs.some((j) => j.text === x));
  const [of, setOf] = useState('');
  return (
    <>
      <div className="two">{['Task', 'Routine'].map((w) => <div className="card row" key={w} style={{ flexWrap: 'nowrap' }}><span className="df-tile"><Icon name={icon(w)} /></span><span><strong>{w}</strong><br /><span className="muted">{meaning(w)}</span></span></div>)}</div>
      <section className="card col"><div className="row"><span className="grow" style={{ minWidth: 200 }}><AddCard key={of} list="job" hint="A job someone has to do" cardId={of} /></span><select className="input" style={{ width: 200 }} aria-label="Part of" value={of} onChange={(e) => setOf(e.target.value)}><option value="">Part of what?</option>{things.map((t) => <option key={t.id} value={t.id}>{t.text}</option>)}</select></div>
        {boss && ideas.length > 0 && <div className="row" style={{ gap: 6 }}><span className="small muted">Or use one of these</span>{ideas.map((x) => <button key={x} className="pill" disabled={A.busy} onClick={() => A.act(() => api('POST', '/workshop/cards', { list: 'job', text: x, card_id: of }))}>{x}</button>)}</div>}</section>
      {jobs.length ? <div className="list">{jobs.map((j) => { const kind = A.open && boss ? j.type : A.mine(j.id, 'kind'), every = A.open && boss ? j.rhythm : A.mine(j.id, 'every'), pick = (q: 'kind' | 'every', v: string) => (A.open && boss ? A.act(() => api('PATCH', `/workshop/cards/${j.id}`, q === 'kind' ? { type: v } : { rhythm: v })) : A.say(j.id, q, v)); return (
        <div className="item wraps" key={j.id}><span className="grow" style={{ minWidth: 180 }}><strong>{j.text}</strong><br />{boss && !j.item_id ? <select className="input mini" aria-label={`${j.text} is part of`} value={j.card_id} onChange={(e) => A.act(() => api('PATCH', `/workshop/cards/${j.id}`, { card_id: e.target.value }))}><option value="">Part of what?</option>{things.map((t) => <option key={t.id} value={t.id}>{t.text}</option>)}</select> : <span className="small muted">{things.find((t) => t.id === j.card_id)?.text}</span>}</span>
          <span className="row" style={{ gap: 6 }}>{['Task', 'Routine'].map((w) => <button key={w} className="pill" aria-pressed={kind === w} disabled={A.busy || (A.open && !boss)} onClick={() => pick('kind', w)}>{w}{A.open && ` · ${A.who(j.id, 'kind', w).length}`}</button>)}</span>
          {kind === 'Routine' && <select className="input" style={{ width: 140 }} aria-label="How often" value={every} disabled={A.open && !boss} onChange={(e) => pick('every', e.target.value)}><option value="">How often?</option>{EVERY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
          {boss && <button className="x" aria-label={`Take off ${j.text}`} onClick={() => A.act(() => api('DELETE', `/workshop/cards/${j.id}`))}>×</button>}</div>); })}</div> : <Empty>Add the first job.</Empty>}
      <Err>{A.error}</Err>
      {boss && jobs.length > 0 && <Reveal open={A.open} busy={A.busy} act={A.act} count={A.open ? 'Now choose what we agree on for each' : undefined} />}
    </>
  );
}

function Dates() {
  const { snap } = useSnap();
  const A = useAnswers(), boss = snap.super_director, dates = snap.workshop.cards.filter((c) => c.list === 'date');
  const plan = (q: number) => (q === 1 ? 4 : q - 1);
  return (
    <>
      <div className="quarters">{snap.calendar.quarters.map((q) => <div className="card" key={q.quarter}><strong>Quarter {q.quarter}</strong><br /><span className="small muted">{civil(q.start).replace(/, \d+$/, '')} to {civil(q.end).replace(/, \d+$/, '')}</span></div>)}</div>
      {dates.length ? <div className="list">{dates.map((d) => { const right = d.quarter, mine = A.mine(d.id, 'quarter'); return (
        <div className="item wraps" key={d.id}><span className="grow" style={{ minWidth: 200 }}><strong>{d.text}</strong><br /><span className="small muted">{d.date ? `${dateName(d.date)}${d.civil ? ` · ${civil(d.civil)}` : ''}` : 'No date yet'}</span></span>
          {!d.date && boss && <DateField value={d.date} onChange={(date) => date && A.act(() => api('PATCH', `/workshop/cards/${d.id}`, { date }))} />}
          <span className="row" style={{ gap: 6 }}>{['1', '2', '3', '4'].map((q) => <button key={q} className={`pill${A.open && right === q ? ' right-one' : ''}`} aria-pressed={mine === q} disabled={A.busy || A.open} onClick={() => A.say(d.id, 'quarter', q)}>Q{q}{A.open && A.who(d.id, 'quarter', q).length > 0 && ` · ${A.who(d.id, 'quarter', q).length}`}</button>)}</span>
          {A.open && right && <span className="small muted" style={{ width: 190 }}>Quarter {right}, planned in Quarter {plan(Number(right))}</span>}</div>); })}</div> : <Empty>Put some dates on the list first.</Empty>}
      <Err>{A.error}</Err>
      {boss && dates.length > 0 && <Reveal open={A.open} busy={A.busy} act={A.act} />}
    </>
  );
}

function Owners() {
  const { snap } = useSnap();
  const A = useAnswers(), boss = snap.super_director, L = lookups(snap);
  const cards = snap.workshop.cards.filter((c) => c.list === 'thing' || c.list === 'date'), left = cards.filter((c) => !c.owner_id).length;
  const uniq = (k: string, more: string[]) => [...new Set([...more, ...cards.map((c) => c[k])].filter(Boolean))].sort();
  const roles = uniq('role', snap.roles.map((r) => r.name)), deps = uniq('department', snap.departments.map((d) => d.name)), positions = uniq('position', snap.positions.map((p) => p.name));
  const set = (c: Row, patch: Record<string, string>) => A.keep(() => api('PATCH', `/workshop/cards/${c.id}`, patch));
  // Choosing a role that already has a home fills in the rest.
  const setRole = (c: Row, role: string) => { const like = cards.find((x) => x.id !== c.id && x.role.toLowerCase() === role.toLowerCase() && x.department), real = snap.roles.find((r) => r.name.toLowerCase() === role.toLowerCase()); set(c, { role, ...(!c.department ? { department: like?.department || (real && L.departments.get(real.department_id)?.name) || '' } : {}), ...(!c.owner_id && (like?.owner_id || real?.holder_id) ? { owner_id: like?.owner_id || real!.holder_id } : {}) }); };
  return (
    <>
      <div className="three">{(['owner', 'role', 'position'] as const).map((t) => <div className="card row" key={t} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><span className="df-tile"><Icon name={t} /></span><span><strong>{TERMS[t].name}</strong><br /><span className="muted small">{TERMS[t].text}</span></span></div>)}</div>
      <span className="muted">{left ? `${left} still ${left === 1 ? 'needs' : 'need'} an owner. Nothing goes in without one.` : 'Everything has an owner.'}</span>
      <datalist id="ws-roles">{roles.map((r) => <option key={r} value={r} />)}</datalist><datalist id="ws-deps">{deps.map((r) => <option key={r} value={r} />)}</datalist><datalist id="ws-pos">{positions.map((r) => <option key={r} value={r} />)}</datalist>
      <div className="list">{cards.map((c) => <div className={`item owners${c.owner_id ? '' : ' vacant'}`} key={c.id}><strong>{c.text}</strong>
        {boss ? <><select className="input" aria-label={`Owner of ${c.text}`} value={c.owner_id} onChange={(e) => set(c, { owner_id: e.target.value })}><option value="">Who owns it?</option>{snap.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <Suggested list="ws-roles" label={`Role for ${c.text}`} hint="Role" value={c.role} onSave={(v) => setRole(c, v)} /><Suggested list="ws-deps" label={`Department for ${c.text}`} hint="Department" value={c.department} onSave={(department) => set(c, { department })} /><Suggested list="ws-pos" label={`Position for ${c.text}`} hint="Position, if there is one" value={c.position} onSave={(position) => set(c, { position })} /></>
          : <><span>{L.name(c.owner_id) || 'No owner yet'}</span><span>{c.role}</span><span className="muted">{c.department}</span><span className="muted">{c.position}</span></>}</div>)}</div>
      <Err>{A.error}</Err>
    </>
  );
}
function Suggested({ value, onSave, label, hint, list }: { value: string; onSave: (v: string) => void; label: string; hint: string; list: string }) {
  const [v, setV] = useState(value);
  useEffect(() => { setV(value); }, [value]);
  return <input className="input" list={list} aria-label={label} placeholder={hint} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v.trim() !== value && onSave(v.trim())} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}

function Align({ step, boss }: { step: WorkshopStep; boss: boolean }) {
  const { snap } = useSnap();
  const A = useAnswers(), lines = step.examples.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((l) => l[0]);
  const mine = snap.items.filter((i) => i.owner_id === snap.me.id && i.active === 'yes'), rated = (i: Row) => snap.ratings.find((r) => r.root === i.root && r.person_id === snap.me.id);
  const [at, setAt] = useState(0), left = mine.filter((i) => !rated(i)), item = left[at % Math.max(1, left.length)];
  return (
    <>
      <section className="card col"><h2>Warm up together</h2>{lines.map(([text, right], i) => { const id = `warm:${i}`; return <div className="row warm" key={id}><span className="grow">{text}</span><span className="row" style={{ gap: 6 }}>{ZONES.map(([z]) => <button key={z} className={`pill${A.open && right === z ? ' right-one' : ''}`} aria-pressed={A.mine(id, 'zone') === z} disabled={A.busy || A.open} onClick={() => A.say(id, 'zone', z)}>{z}{A.open && A.who(id, 'zone', z).length > 0 && ` · ${A.who(id, 'zone', z).length}`}</button>)}</span></div>; })}{boss && <Reveal open={A.open} busy={A.busy} act={A.act} />}</section>
      <section className="card col"><div className="row"><h2 className="grow">Now score the items you own</h2><span className="muted">{mine.length - left.length} of {mine.length} done</span></div><span className="small muted">Only you and the directors see your scores.</span>
        {item ? <><strong style={{ fontSize: 18 }}>{item.name}</strong><Rater key={item.id} busy={A.busy} onSave={(p, c) => A.act(() => api('PUT', `/ratings/${item.id}`, { passion: p, competence: c }))} />{left.length > 1 && <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setAt(at + 1)}>Skip this one for now</button>}</> : <span>{mine.length ? 'All done. Thank you.' : 'You don’t own any items yet.'}</span>}</section>
      {snap.director && <section className="col" style={{ gap: 8 }}><h2>How far everyone is</h2><div className="hbars">{snap.people.map((p) => { const all = snap.items.filter((i) => i.owner_id === p.id && i.active === 'yes'), n = all.filter((i) => snap.ratings.some((r) => r.root === i.root && r.person_id === p.id)).length; return all.length ? <div key={p.id}><span>{p.name}</span><span><i style={{ width: `${(n / all.length) * 100}%`, background: 'var(--accent)' }} /></span><strong>{n}/{all.length}</strong></div> : null; })}</div></section>}
      <Err>{A.error}</Err>
    </>
  );
}

function Levels() {
  const { snap } = useSnap();
  const A = useAnswers(), people = snap.workshop.cards.filter((c) => c.list === 'person');
  return (
    <>
      <div className="ladder flat">{LEVELS.map((l, n) => <div key={l}><LevelTag level={String(n)} /><span className="small">{TERMS[`level${n}`]?.text}</span></div>)}</div>
      {people.length ? <div className="list">{people.map((p) => <div className="item wraps" key={p.id}><strong className="grow">{p.text}</strong><span className="row" role="group" aria-label={`Level of ${p.text}`} style={{ gap: 6 }}>{LEVELS.map((l, n) => <button key={l} className="pill" aria-pressed={p.level === String(n)} disabled={A.busy} onClick={() => A.act(() => api('PATCH', `/workshop/cards/${p.id}`, { level: n }))}>{l}</button>)}</span></div>)}</div> : <Empty>Put some people on the list first.</Empty>}
      <Err>{A.error}</Err>
      <span className="small muted">Only the directors see levels. Everyone else sees names.</span>
    </>
  );
}

function Agreed() {
  const { snap } = useSnap();
  const A = useAnswers(), { cards } = snap.workshop, boss = snap.super_director;
  const count = (l: string) => cards.filter((c) => c.list === l).length;
  const [said, setSaid] = useState('');
  const same = (list: string, q: string) => { const asked = cards.filter((c) => c.list === list && A.of(c.id, q).length > 1); return { asked: asked.length, same: asked.filter((c) => new Set(A.of(c.id, q).map((a) => a.value)).size === 1).length }; };
  const rows = ([['The work', same('thing', 'type')], ['Tasks and routines', same('job', 'kind')], ['Dates', same('date', 'quarter')]] as const).filter(([, s]) => s.asked);
  const mixed = new Map<string, number>();
  for (const [list, q] of [['thing', 'type'], ['job', 'kind']]) for (const c of cards.filter((x) => x.list === list)) { const v = new Set(A.of(c.id, q).map((a) => a.value).filter(Boolean)); if (v.size > 1) v.forEach((w) => mixed.set(w, (mixed.get(w) || 0) + 1)); }
  const waiting = cards.filter((c) => (c.list === 'thing' || c.list === 'date') && !c.owner_id);
  return (
    <>
      <div className="stats">{([['Things we do', count('thing')], ['Dates', count('date')], ['Tasks and routines', count('job')], ['People', count('person')]] as const).map(([l, n]) => <div className="card" key={l}><strong className="big">{n}</strong><br /><span className="muted">{l}</span></div>)}</div>
      <div className="two">
        <section className="card col"><h2>We gave the same answer the first time</h2>{rows.length ? <div className="hbars">{rows.map(([l, s]) => <div key={l}><span className="small">{l}</span><span><i style={{ width: `${(s.same / s.asked) * 100}%`, background: 'var(--accent)' }} /></span><strong>{s.same}/{s.asked}</strong></div>)}</div> : <span className="muted">This fills in when more than one person answers.</span>}</section>
        <section className="card col"><h2>Words to go over again</h2>{mixed.size ? <ul className="plan">{[...mixed].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w]) => <li key={w}><Icon name={icon(w)} /><span><strong>{w}</strong><br /><span className="small muted">{meaning(w)}</span></span></li>)}</ul> : <span className="muted">None. Everyone is speaking the same language.</span>}</section>
      </div>
      {waiting.length > 0 && <div className="note">Still without an owner, so they stay on the list: {waiting.map((c) => c.text).join(', ')}.</div>}
      <Err>{A.error}</Err>{said && <div className="note" role="status">{said}</div>}
      {boss && <div className="row"><button className="btn primary" disabled={A.busy} onClick={() => A.act(async () => { const r = await api('POST', '/workshop/apply'); setSaid(`In the app: ${r.items} new and ${r.updated} updated items, ${r.tasks} tasks, ${r.routines} routines and ${r.people} people.`); await api('PUT', '/workshop/state', { status: 'done' }); })}>Put it all in the app and finish</button></div>}
    </>
  );
}

/** A step of the super director's own: read it together, and everyone can answer in their own words. */
function Talk({ step }: { step: WorkshopStep; boss: boolean }) {
  const { snap } = useSnap();
  const A = useAnswers(), L = lookups(snap), mine = A.mine(step.id, 'talk');
  const [text, setText] = useState(mine);
  return (
    <>
      {step.examples && <ul className="plan">{step.examples.split('\n').filter(Boolean).map((x, i) => <li key={i}>{x}</li>)}</ul>}
      <form className="card col" onSubmit={(e) => { e.preventDefault(); A.say(step.id, 'talk', text); }}><label className="field"><span>In your own words</span><textarea value={text} onChange={(e) => setText(e.target.value)} /></label><div className="row"><button className="btn primary" disabled={A.busy || !text.trim()}>{mine ? 'Change my answer' : 'Send'}</button><Mic onText={(t) => setText((x) => `${x} ${t}`.trim())} /></div><Err>{A.error}</Err></form>
      {A.of(step.id, 'talk').filter((a) => a.value).length > 0 && <div className="three">{A.of(step.id, 'talk').filter((a) => a.value).map((a) => <div className="card" key={a.id}><p style={{ margin: '0 0 6px' }}>{a.value}</p><span className="small muted">{L.name(a.person_id)}</span></div>)}</div>}
    </>
  );
}

/** On your own: the same question the team answered, and then what the team agreed. */
function Practice() {
  const { snap } = useSnap();
  const cards = snap.workshop.cards.filter((c) => c.list === 'thing' && c.type);
  const [at, setAt] = useState(0), [pick, setPick] = useState(''), [right, setRight] = useState(0);
  const c = cards[at];
  return (
    <>
      <div className="head"><div><h1>Practice on your own</h1><span className="muted">{c ? `${at + 1} of ${cards.length}` : `${right} of ${cards.length} the same as the team`}</span></div><a className="btn quiet" href="#/workshop">Close</a></div>
      {c ? <><div className="wine"><h2 style={{ fontSize: 26 }}>{c.text}</h2></div><strong>What is it?</strong><div className="choices">{TYPES.map((t) => <button key={t} aria-pressed={pick === t} disabled={!!pick} onClick={() => { setPick(t); if (t === c.type) setRight(right + 1); }}><Icon name={icon(t)} /><strong>{t}</strong><span className="small">{meaning(t)}</span>{pick && t === c.type && <span className="names">The team’s answer</span>}</button>)}</div>
        {pick && <div className="row"><span>{pick === c.type ? 'Same as the team.' : `The team said ${c.type.toLowerCase()}. ${meaning(c.type)}`}</span><button className="btn primary right" onClick={() => { setPick(''); setAt(at + 1); }}>Next</button></div>}</> : <Empty>That’s all of them. The full list of words is in <a href="#/definitions">Definitions</a>.</Empty>}
    </>
  );
}

/** The super director makes the workshop their own. */
function Editor() {
  const { snap, reload } = useSnap();
  const steps = snap.workshop.steps, { busy, error, run } = useAction();
  const [open, setOpen] = useState<string | null>(null), [drag, setDrag] = useState<string | null>(null), [order, setOrder] = useState<string[] | null>(null), [title, setTitle] = useState('');
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  const shown = order ? order.map((id) => steps.find((s) => s.id === id)!).filter(Boolean) : steps, on = steps.filter((s) => s.on);
  const move = (id: string, to: number) => { const ids = shown.map((s) => s.id).filter((x) => x !== id); ids.splice(to, 0, id); return ids; };
  const save = (ids: string[]) => { setOrder(ids); act(() => api('PUT', '/workshop/steps/order', { ids })).then(() => setOrder(null)); };
  return (
    <>
      <div className="head"><div><h1>Edit the workshop</h1><span className="muted">{on.length} steps on · {on.reduce((a, s) => a + s.minutes, 0)} minutes. Changes save as you go.</span></div><a className="btn primary" href="#/workshop">Done</a></div>
      <Err>{error}</Err>
      <div className="list">{shown.map((s, i) => (
        <div key={s.id} style={{ opacity: s.on ? 1 : 0.6 }} draggable={open !== s.id} onDragStart={() => setDrag(s.id)} onDragEnd={() => { if (order) save(order); setDrag(null); }} onDragOver={(e) => { if (!drag) return; e.preventDefault(); if (drag !== s.id) setOrder(move(drag, i)); }}>
          <div className="item"><span className="num" aria-hidden="true">{i + 1}</span><Icon name={KIND_ICON[s.kind] || 'item'} /><button className="grow bare" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}><strong>{s.title}</strong> {s.own && <span className="tag priority">Yours</span>}{s.directorsOnly && <span className="tag plain">Directors only</span>}<br /><span className="small muted">{s.minutes} min · {s.text.slice(0, 90)}{s.text.length > 90 ? '…' : ''}</span></button>
            <button className="x" aria-label={`Move ${s.title} up`} disabled={!i || busy} onClick={() => save(move(s.id, i - 1))}>↑</button><button className="x" aria-label={`Move ${s.title} down`} disabled={i === shown.length - 1 || busy} onClick={() => save(move(s.id, i + 1))}>↓</button><button className="pill" aria-pressed={s.on} disabled={busy} onClick={() => act(() => api('PATCH', `/workshop/steps/${s.id}`, { on: !s.on }))}>{s.on ? 'On' : 'Off'}</button></div>
          {open === s.id && <EditStep step={s} act={act} busy={busy} />}
        </div>))}</div>
      <form className="card row" onSubmit={(e) => { e.preventDefault(); act(async () => { const r = await api('POST', '/workshop/steps', { title }); setTitle(''); setOpen(r.row.id); }); }}><label className="field grow"><span>Add a step of your own</span><input placeholder="Such as: Why we are here" value={title} onChange={(e) => setTitle(e.target.value)} required /></label><button className="btn" style={{ alignSelf: 'flex-end' }} disabled={busy}>Add step</button></form>
    </>
  );
}

const EXAMPLES: Record<string, [string, string]> = {
  list: ['Ideas to get people going, one on each line', ''], tasks: ['Sample jobs, one on each line', ''], align: ['Warm-up lines, one on each line. After a | goes the zone it fits.', ''], talk: ['Points to talk about, one on each line', ''],
};
function EditStep({ step: s, act, busy }: { step: WorkshopStep; act: (fn: () => Promise<unknown>) => Promise<boolean> | Promise<void> | unknown; busy: boolean }) {
  const [f, setF] = useState({ title: s.title, text: s.text, minutes: String(s.minutes), examples: s.examples });
  useEffect(() => { setF({ title: s.title, text: s.text, minutes: String(s.minutes), examples: s.examples }); }, [s.title, s.text, s.minutes, s.examples]);
  const { reload } = useSnap(), quiet = useAction();
  const save = (k: keyof typeof f) => String((s as any)[k]) !== f[k] && quiet.save(async () => { await api('PATCH', `/workshop/steps/${s.id}`, { [k]: k === 'minutes' ? Number(f.minutes) : f[k] }); await reload(); });
  return (
    <div className="more col">
      <div className="row"><label className="field grow"><span>Name</span><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} onBlur={() => save('title')} /></label><label className="field" style={{ width: 110 }}><span>Minutes</span><input type="number" min={1} max={180} value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} onBlur={() => save('minutes')} /></label></div>
      <label className="field"><span>What you tell the team</span><textarea rows={3} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} onBlur={() => save('text')} /></label>
      {EXAMPLES[s.kind] && <label className="field"><span>{EXAMPLES[s.kind][0]}</span><textarea rows={5} value={f.examples} onChange={(e) => setF({ ...f, examples: e.target.value })} onBlur={() => save('examples')} /></label>}
      <Err>{quiet.error}</Err>
      <div className="row">{s.own ? <button className="btn danger" disabled={busy} onClick={() => confirm(`Delete the step “${s.title}”?`) && act(() => api('DELETE', `/workshop/steps/${s.id}`))}>Delete this step</button> : s.changed && <button className="btn quiet" disabled={busy} onClick={() => confirm('Put this step back to how MOS wrote it?') && act(() => api('DELETE', `/workshop/steps/${s.id}`))}>Put back the original</button>}</div>
    </div>
  );
}
