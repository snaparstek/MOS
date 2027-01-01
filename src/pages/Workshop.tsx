// The workshop: a Mosed finds its vision and builds its structure, together. The super director leads it from the big screen or from a phone.
import { useEffect, useState, type ReactNode } from 'react';
import { api, type WorkshopStep } from '../api';
import { useAction, useSnap } from '../App';
import { PHASES } from '../../server/workshop-steps';
import { Icon } from '../icons';
import { Empty, Err, low } from './shared';
import { each, isGame, KIND_ICON, Leading, useAnswers } from './workshop/kit';
import { OurMosed, PARTS, Plan1, Plan10, Plan3, Slogan, Statement, Talk, toPart, Values } from './workshop/Vision';
import { Agreed, Align, DatesGame, Kind, Levels, Lists, Owners, Practice, Rhythm, Roles, Sort, Team, Theory } from './workshop/Structure';

const length = (steps: WorkshopStep[]) => { const n = steps.reduce((a, s) => a + s.minutes, 0), h = Math.floor(n / 60), m = n % 60; return [h && `${h} hour${h > 1 ? 's' : ''}`, m && `${m} minutes`].filter(Boolean).join(' and '); };
/** "Game 3", counted in the order they are played. */
const gameNo = (steps: WorkshopStep[], s: WorkshopStep) => (isGame(s) ? steps.filter(isGame).indexOf(s) + 1 : 0);

function useLead() {
  const { snap, reload } = useSnap();
  const { state } = snap.workshop, steps = snap.workshop.steps.filter((s) => s.on), at = Math.max(0, steps.findIndex((s) => s.id === state.step)), step = steps[at] as WorkshopStep | undefined;
  const { busy, error, run } = useAction();
  const act = (fn: () => Promise<unknown>, top = true) => run(async () => { await fn(); await reload(); if (top) scrollTo(0, 0); });
  const go = (s: WorkshopStep) => act(() => api('PUT', '/workshop/state', { status: 'running', step: s.id }));
  const next = steps[at + 1] as WorkshopStep | undefined, turns = !!step && !!next && next.phase !== step.phase;
  const forward = () => act(async () => {
    if (step!.kind === 'owners') await api('POST', '/workshop/apply');
    await api('PUT', '/workshop/state', turns ? { step: next!.id, status: 'paused', finished_phase: step!.phase } : { step: next!.id });
  });
  const label = !next ? '' : turns ? `Finish the ${low(PHASES[step!.phase][0])}` : step!.kind === 'owners' ? `Save to the dashboard, then ${low(next.title)}` : `Next: ${low(next.title)}`;
  return { snap, state, steps, step, at, next, busy, error, act, go, forward, label, back: steps[at - 1] as WorkshopStep | undefined };
}

export function Workshop({ part }: { part?: string }) {
  const { snap } = useSnap();
  const boss = snap.super_director;
  if (part === 'edit' && boss) return <Editor />;
  if (part === 'notes' && boss) return <Notes />;
  if (part === 'practice') return <Practice />;
  return <Live player={part === 'play'} />;
}

function Live({ player }: { player?: boolean }) {
  const { snap, state, steps, step, busy, error, act, go, forward, label, back } = useLead(), boss = snap.super_director && !player; // on their phone, the super director plays along
  const [menu, setMenu] = useState(false), lead = boss && state.status === 'running';
  // On the leader's computer the menu steps aside: that screen is for the room.
  useEffect(() => { document.body.classList.toggle('stage', lead && !menu); return () => document.body.classList.remove('stage'); }, [lead, menu]);
  if (state.status !== 'running' || !step) return <Front />;
  const settledIn: Record<string, boolean> = { values: state.part === 'say', theory: Number(state.card.replace(/^s/, '')) >= each(step.examples).length - 1 };
  const ripe = step.kind in settledIn ? settledIn[step.kind] : isGame(step) ? state.part === 'play' : ['vision', 'mission', 'slogan', 'plan10', 'plan3', 'plan1'].includes(step.kind) ? state.part === 'write' || !each(step.prompts).length : true;
  const props = { step, boss }, mine = steps.filter((s) => s.phase === step.phase), n = gameNo(steps, step);
  const body: Record<string, () => ReactNode> = {
    mosed: () => <OurMosed />, talk: () => <Talk {...props} />, vision: () => <Statement {...props} k="vision" label="Vision" hint="Where we are headed: the community we are working to bring about." />, mission: () => <Statement {...props} k="mission" label="Mission" hint="What we do, every day, to get there." />,
    values: () => <Values {...props} />, slogan: () => <Slogan {...props} />, plan10: () => <Plan10 {...props} />, plan3: () => <Plan3 {...props} />, plan1: () => <Plan1 {...props} />,
    team: () => <Team />, theory: () => <Theory {...props} />, list: () => <Lists {...props} />, sort: () => <Sort {...props} />, work: () => <Kind {...props} />, rhythm: () => <Rhythm {...props} />, dates: () => <DatesGame {...props} />, roles: () => <Roles {...props} />,
    owners: () => <Owners {...props} />, align: () => <Align {...props} />, levels: () => <Levels {...props} />, agreed: () => <Agreed {...props} />,
  };
  return (
    <Leading.Provider value={boss}>
      <div className="head"><div><span className="muted">{PHASES[step.phase][0]} · {mine.indexOf(step) + 1} of {mine.length}{n > 0 && <> · <span className="tag priority">Game {n}</span></>}</span><h1>{step.title}</h1></div>{player && snap.super_director && <a className="btn quiet" href="#/workshop/notes">My notes</a>}{boss && <div className="row"><Spent step={step} /><button className="btn quiet only-wide" onClick={() => setMenu(!menu)}>{menu ? 'Hide the menu' : 'Menu'}</button><a className="btn quiet" href="#/workshop/notes">My notes</a><button className="btn quiet" disabled={busy} onClick={() => act(() => api('PUT', '/workshop/state', { status: 'paused' }))}>Stop for now</button></div>}</div>
      <div className={`steps${boss ? '' : ' only-wide'}`}><ol>{mine.map((s, i) => <li key={s.id}><button className="pill" aria-current={s.id === step.id ? 'step' : undefined} disabled={!boss || busy} onClick={() => go(s)}>{i + 1} {s.title}</button></li>)}</ol></div>
      {step.text && <p className="lead">{step.text}</p>}
      <Err>{error}</Err>
      <div className="col" key={step.id} style={{ gap: 16 }}>{body[step.kind]?.()}</div>
      {boss && label && <div className="row">{back && back.phase === step.phase && <button className="btn quiet" disabled={busy} onClick={() => go(back)}>Back</button>}<button className={`btn right ${ripe ? 'primary' : 'quiet'}`} disabled={busy} onClick={forward}>{label}</button></div>}
      {!boss && <span className="small muted">This page follows along.</span>}
    </Leading.Provider>
  );
}

/** How long this step has been going. */
function Spent({ step }: { step: WorkshopStep }) {
  const { snap } = useSnap();
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 15000); return () => clearInterval(t); }, []);
  const since = Number(snap.workshop.state.step_at || 0), n = since ? Math.max(0, Math.floor((Date.now() - since) / 60000)) : 0;
  return <span className={`small ${n > step.minutes ? 'late' : 'muted'}`}>{n > 600 ? `${step.minutes} min` : `${n} of ${step.minutes} min`}</span>;
}

/** Before it starts, between the two phases, and after. */
function Front() {
  const { snap, state, steps, step, busy, error, act, go } = useLead(), boss = snap.super_director, done = state.status === 'done', stopped = state.status === 'paused';
  return (
    <>
      <div className="head"><div><h1>Workshop</h1><span className="muted">{length(steps)}, in two phases. They can be on different days.</span></div>{boss && <div className="row"><a className="btn" href="#/workshop/edit">Edit the workshop</a></div>}</div>
      {state.phase1 && !done && stopped && <div className="note good"><strong>The vision is done.</strong> Take a break. The structure comes next.</div>}
      <Err>{error}</Err>
      <div className="two">{([1, 2] as const).map((p) => { const mine = steps.filter((s) => s.phase === p), here = stopped && step?.phase === p && state.step !== mine[0]?.id; return (
        <div className="col" style={{ gap: 18 }} key={p}>{mine.length > 0 && <section className={`${p === 1 ? 'wine' : 'card'} col phase`}><div><span className="small">Phase {p} · {length(mine)}{state[`phase${p}`] && ' · Done'}</span><h2>{PHASES[p][0]}</h2></div><p>{PHASES[p][1]}</p>
          <ol className="wsteps">{mine.map((s) => <li key={s.id}><Icon name={KIND_ICON[s.kind] || 'item'} /><span className="grow">{s.title}{gameNo(steps, s) > 0 && <span className="small"> · game {gameNo(steps, s)}</span>}</span><span className="small">{s.minutes} min</span></li>)}</ol>
          {boss && <div className="row"><button className={p === 1 ? 'btn' : 'btn primary'} disabled={busy} onClick={() => go(here ? step! : mine[0])}>{here ? 'Pick up where we stopped' : state[`phase${p}`] ? `Go over the ${low(PHASES[p][0])} again` : `Start the ${low(PHASES[p][0])}`}</button></div>}</section>}
          {p === 1 && (boss ? <div className="card col"><h2>You lead this</h2><span className="muted">Open it on a big screen. Keep <a href="#/workshop/notes">your notes</a> open on your phone: what to say, what to watch for, and the buttons that move the big screen.</span>{state.started && <button className="link" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => confirm('Start over? The lists and answers are cleared. What is already in the app stays.') && act(() => api('POST', '/workshop/restart'))}>Start over</button>}</div>
            : <div className="card"><strong>{snap.people.find((x) => x.super === 'yes')?.name || 'The super director'}</strong> opens the workshop. This page follows along once it starts.</div>)}
          {p === 2 && done && snap.workshop.cards.some((c) => c.type && c.list === 'thing') && <div className="card col"><h2>New to the team?</h2><span className="muted">Go through it on your own, and see how your answers compare with what the team agreed.</span><a className="btn" style={{ alignSelf: 'flex-start' }} href="#/workshop/practice">Practice on your own</a></div>}</div>); })}</div>
    </>
  );
}

/** For the one who leads, on a phone: what to say, and a remote for the big screen. Nobody else sees it. */
function Notes() {
  const { state, steps, step, busy, error, act, go, forward, label, back } = useLead();
  const A = useAnswers(), [edit, setEdit] = useState<string | null>(null);
  useEffect(() => { setEdit(null); }, [step?.id]);
  if (!step) return <Empty>Turn on a step in the workshop’s editor first.</Empty>;
  const running = state.status === 'running', asks = each(step.prompts), n = gameNo(steps, step), mine = steps.filter((s) => s.phase === step.phase);
  const ask = Math.max(0, Number(state.card.replace(/^p/, '')) || 0), plays = isGame(step);
  const talks = asks.length > 0 && step.kind !== 'values', slides = step.kind === 'theory' ? each(step.examples) : [], slide = Math.max(0, Number(state.card.replace(/^s/, '')) || 0);
  return (
    <>
      <div className="head"><div><span className="muted">{PHASES[step.phase][0]} · {mine.indexOf(step) + 1} of {mine.length}{n > 0 && ` · Game ${n}`}</span><h1>{step.title}</h1></div><div className="row">{running && <Spent step={step} />}{running && <a className="btn" href="#/workshop/play">Play along</a>}<a className="btn quiet" href="#/workshop">Big screen</a></div></div>
      {!running && <button className="btn primary" disabled={busy} onClick={() => go(step)}>{state.started ? 'Put it on the big screen' : 'Start the workshop'}</button>}
      <Err>{error || A.error}</Err>
      {running && <section className="card col" style={{ gap: 10 }}><h2>On the big screen</h2>
        {talks && <div className="col" style={{ gap: 6 }}>{asks.map((x, i) => <button className="cue" key={x} aria-pressed={state.part !== 'write' && i === ask} disabled={A.busy} onClick={() => A.act(async () => { if (state.part === 'write') await api('PUT', '/workshop/state', { part: '' }); await api('PUT', '/workshop/state', { card: `p${i}` }); })}>{x}</button>)}{step.kind !== 'talk' && <button className="cue" aria-pressed={state.part === 'write'} disabled={A.busy} onClick={() => A.set({ part: 'write' })}><strong>{step.kind.startsWith('plan') ? 'Build the plan' : 'Write it down'}</strong></button>}</div>}
        {slides.length > 0 && <div className="col" style={{ gap: 6 }}>{slides.map((x, i) => <button className="cue" key={x} aria-pressed={i === slide} disabled={A.busy} onClick={() => A.set({ card: `s${i}` })}>{x.split('|')[0].trim()}</button>)}</div>}
        {step.kind === 'values' && <div className="col" style={{ gap: 6 }}>{PARTS.map(([p, name], i) => <button className="cue" key={p} aria-pressed={state.part === p} disabled={A.busy} onClick={() => A.act(() => toPart(p))}>{i + 1}. {name}</button>)}{state.part === 'vote' && <div className="row"><button className="btn primary" disabled={A.busy} onClick={() => A.set({ reveal: !A.open })}>{A.open ? 'Hide the votes' : 'Show the votes'}</button></div>}</div>}
        {plays && <div className="row">{state.part === 'play' ? <><button className="btn quiet" disabled={A.busy || A.open} onClick={() => A.set({ seconds: 30 })}>Start the clock</button><button className="btn primary" disabled={A.busy} onClick={() => A.set({ reveal: !A.open })}>{A.open ? 'Hide the answers' : 'Show the answers'}</button><button className="link" disabled={A.busy} onClick={() => A.set({ part: '' })}>Show the definitions</button></> : <button className="btn primary" disabled={A.busy} onClick={() => A.set({ part: 'play' })}>Let’s play</button>}</div>}
        <div className="row">{back && back.phase === step.phase && <button className="btn quiet" disabled={busy} onClick={() => go(back)}>Back</button>}{label && <button className="btn right" disabled={busy} onClick={forward}>{label}</button>}</div></section>}
      <section className="card col" style={{ gap: 10 }}><div className="row"><h2 className="grow">My notes</h2>{edit === null && <button className="link" onClick={() => setEdit(step.notes)}>Edit</button>}</div>
        {edit !== null ? <><textarea className="input" style={{ padding: 10 }} rows={12} aria-label="My notes" value={edit} onChange={(e) => setEdit(e.target.value)} /><div className="row"><button className="btn primary" disabled={busy} onClick={() => act(async () => { await api('PATCH', `/workshop/steps/${step.id}`, { notes: edit }); }, false).then(() => setEdit(null))}>Save</button><button className="btn quiet" onClick={() => setEdit(null)}>Cancel</button></div></>
          : step.notes ? <NoteLines text={step.notes} /> : <span className="muted">Nothing written yet.</span>}</section>
      {step.checks && <section className="card col" style={{ gap: 8 }}><h2>How we know it’s right</h2><ul className="asks">{each(step.checks).map((c) => <li key={c}>{c}</li>)}</ul></section>}
    </>
  );
}
/** "Say:", "Ask:", "Watch for:" and "Move on when" stand out, so a glance is enough. */
const NoteLines = ({ text }: { text: string }) => <ul className="notes">{each(text).map((l, i) => { const m = /^(Say|Ask|Watch for|Move on when)\b:? ?(.*)$/.exec(l); return <li key={i} className={m ? m[1].split(' ')[0].toLowerCase() : undefined}>{m ? <><b>{m[1]}</b>{m[2].charAt(0).toUpperCase() + m[2].slice(1)}</> : l}</li>; })}</ul>;

/** The super director makes the workshop their own. */
function Editor() {
  const { snap, reload } = useSnap();
  const steps = snap.workshop.steps, { busy, error, run } = useAction();
  const [open, setOpen] = useState<string | null>(null), [drag, setDrag] = useState<string | null>(null), [order, setOrder] = useState<WorkshopStep[] | null>(null), [title, setTitle] = useState<Record<number, string>>({});
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  const shown = order || steps, on = steps.filter((s) => s.on);
  /** Before another step, or at the end of a phase. */
  const moved = (id: string, phase: 1 | 2, before?: string) => { const it = { ...shown.find((s) => s.id === id)!, phase }, rest = shown.filter((s) => s.id !== id); const i = before ? rest.findIndex((s) => s.id === before) : phase === 1 ? rest.filter((s) => s.phase === 1).length : rest.length; return [...rest.slice(0, i), it, ...rest.slice(i)]; };
  const save = (list: WorkshopStep[]) => { setOrder(list); act(() => api('PUT', '/workshop/steps/order', { ids: list.map((s) => s.id), phases: list.map((s) => s.phase) })).then(() => setOrder(null)); };
  const step = (s: WorkshopStep, by: -1 | 1) => { const mine = shown.filter((x) => x.phase === s.phase), i = mine.indexOf(s); save(by < 0 ? (i ? moved(s.id, s.phase, mine[i - 1].id) : moved(s.id, 1)) : i < mine.length - 1 ? moved(s.id, s.phase, mine[i + 2]?.id) : moved(s.id, 2, shown.find((x) => x.phase === 2)?.id)); };
  return (
    <>
      <div className="head"><div><h1>Edit the workshop</h1><span className="muted">{on.length} steps on · {length(on)}. Changes save as you go.</span></div><a className="btn primary" href="#/workshop">Done</a></div>
      <Err>{error}</Err>
      {([1, 2] as const).map((p) => <section className="col" style={{ gap: 8 }} key={p} onDragOver={(e) => drag && e.preventDefault()}>
        <div className="row"><h2 className="grow">Phase {p}: {PHASES[p][0]}</h2><span className="small muted">{length(on.filter((s) => s.phase === p))}</span></div>
        <div className="list">{shown.filter((s) => s.phase === p).map((s, i, mine) => (
          <div key={s.id} style={{ opacity: s.on ? 1 : 0.6 }} draggable={open !== s.id} onDragStart={() => setDrag(s.id)} onDragEnd={() => { if (order) save(order); setDrag(null); }} onDragOver={(e) => { if (!drag) return; e.preventDefault(); if (drag !== s.id) setOrder(moved(drag, p, s.id)); }}>
            <div className="item"><span className="num" aria-hidden="true">{i + 1}</span><Icon name={KIND_ICON[s.kind] || 'item'} /><button className="grow bare" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}><strong>{s.title}</strong> {s.own ? <span className="tag priority">Yours</span> : isGame(s) && <span className="tag plain">Game</span>}<br /><span className="small muted">{s.minutes} min · {s.text.slice(0, 90)}{s.text.length > 90 ? '…' : ''}</span></button>
              <button className="x" aria-label={`Move ${s.title} up`} disabled={(p === 1 && !i) || busy} onClick={() => step(s, -1)}>↑</button><button className="x" aria-label={`Move ${s.title} down`} disabled={(p === 2 && i === mine.length - 1) || busy} onClick={() => step(s, 1)}>↓</button><button className="pill" aria-pressed={s.on} disabled={busy} onClick={() => act(() => api('PATCH', `/workshop/steps/${s.id}`, { on: !s.on }))}>{s.on ? 'On' : 'Off'}</button></div>
            {open === s.id && <EditStep step={s} act={act} busy={busy} />}
          </div>))}</div>
        <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); act(async () => { const r = await api('POST', '/workshop/steps', { title: title[p], phase: p }); setTitle({ ...title, [p]: '' }); setOpen(r.row.id); }); }}><input className="input grow" aria-label={`Add a step of your own to the ${low(PHASES[p][0])}`} placeholder={`Add a step of your own to the ${low(PHASES[p][0])}`} value={title[p] || ''} onChange={(e) => setTitle({ ...title, [p]: e.target.value })} required /><button className="btn" disabled={busy}>Add step</button></form></section>)}
    </>
  );
}

const EXAMPLES: Record<string, string> = {
  list: 'Ideas to get people going, one on each line', theory: 'The slides, one on each line: headline | the line under it | words to show from Definitions', align: 'Sample lines, one on each line. After a | goes the zone it fits.', levels: 'Sample people, one on each line. After a | goes their level.',
  vision: 'Ways to start the sentence, one on each line', mission: 'Ways to start the sentence, one on each line',
};
const ASKS = ['talk', 'vision', 'mission', 'values', 'slogan', 'plan10', 'plan3', 'plan1'];
function EditStep({ step: s, act, busy }: { step: WorkshopStep; act: (fn: () => Promise<unknown>) => unknown; busy: boolean }) {
  const now = () => ({ title: s.title, text: s.text, minutes: String(s.minutes), prompts: s.prompts, examples: s.examples, checks: s.checks, notes: s.notes });
  const [f, setF] = useState(now);
  useEffect(() => { setF(now()); }, [s.title, s.text, s.minutes, s.prompts, s.examples, s.checks, s.notes]); // eslint-disable-line react-hooks/exhaustive-deps
  const { reload } = useSnap(), quiet = useAction();
  const save = (k: keyof typeof f) => String((s as any)[k]) !== f[k] && quiet.save(async () => { await api('PATCH', `/workshop/steps/${s.id}`, { [k]: k === 'minutes' ? Number(f.minutes) : f[k] }); await reload(); });
  const area = (k: 'text' | 'prompts' | 'examples' | 'checks' | 'notes', label: string, rows: number) => <label className="field"><span>{label}</span><textarea rows={rows} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} onBlur={() => save(k)} /></label>;
  return (
    <div className="more col">
      <div className="row"><label className="field grow"><span>Name</span><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} onBlur={() => save('title')} /></label><label className="field" style={{ width: 110 }}><span>Minutes</span><input type="number" min={1} max={180} value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} onBlur={() => save('minutes')} /></label></div>
      {area('text', 'What the team reads at the top', 2)}
      {ASKS.includes(s.kind) && area('prompts', s.kind === 'values' ? 'The question that opens it' : 'Questions that get people thinking, one on each line', s.kind === 'values' ? 2 : 6)}
      {EXAMPLES[s.kind] && area('examples', EXAMPLES[s.kind], s.kind === 'theory' ? 9 : 5)}
      {ASKS.includes(s.kind) && s.kind !== 'talk' && area('checks', 'How we know it’s right, one on each line', 4)}
      {area('notes', 'My notes. Only you see them. Start a line with Say, Ask or Watch for to make it stand out.', 8)}
      <Err>{quiet.error}</Err>
      <div className="row">{s.own ? <button className="btn danger" disabled={busy} onClick={() => confirm(`Delete the step “${s.title}”?`) && act(() => api('DELETE', `/workshop/steps/${s.id}`))}>Delete this step</button> : s.changed && <button className="btn quiet" disabled={busy} onClick={() => confirm('Put this step back to how MOS wrote it?') && act(() => api('DELETE', `/workshop/steps/${s.id}`))}>Put back the original</button>}</div>
    </div>
  );
}
