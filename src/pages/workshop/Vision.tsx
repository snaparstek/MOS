// Phase 1, the vision: questions that get people thinking, what stood out, and then writing it down together.
import { useState, type FormEvent, type ReactNode } from 'react';
import { api, dateName, civil, type Row } from '../../api';
import { useAction, useSnap } from '../../App';
import { FEWEST_VALUES, MOST_VALUES, PICKS, VALUE_GROUPS, VALUE_MEANING, VOTES } from '../../../server/values-list';
import { BrandFields } from '../Settings';
import { Field, PlanList } from '../Vision';
import { Empty, Err, lookups, Mic } from '../shared';
import { AddCard, Blur, Clock, each, Ideas, useAnswers, type StepProps } from './kit';

export function OurMosed() {
  const { snap, reload } = useSnap();
  const [f, setF] = useState({ name: snap.mosed.name, logo: snap.mosed.logo, color: snap.mosed.color }), [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  if (!snap.director) return <section className="wine col"><h2 style={{ fontSize: 28 }}>{snap.mosed.name}</h2></section>;
  return <section className="card col"><label className="field"><span>Name</span><input value={f.name} onChange={(e) => { setF({ ...f, name: e.target.value }); setSaved(false); }} /></label><BrandFields value={f} onChange={(b) => { setF({ ...f, ...b }); setSaved(false); }} /><Err>{error}</Err><div className="row"><button className="btn primary" disabled={busy} onClick={() => run(async () => { await api('PUT', '/mosed', f); await reload(); setSaved(true); })}>Save</button>{saved && <span className="small" role="status" style={{ color: 'var(--on)' }}>Saved</span>}</div></section>;
}

/** One question at a time, and everyone's answers as they come in. Then what stood out, next to the thing we are writing. */
function Think({ step, boss, children, next, putIn }: StepProps & { children?: ReactNode; next?: string; putIn?: (c: Row) => ReactNode }) {
  const { snap } = useSnap();
  const A = useAnswers(), { state } = snap.workshop, asks = each(step.prompts), writing = !!children && (state.part === 'write' || !asks.length);
  const at = Math.min(asks.length - 1, Math.max(0, Number(state.card.replace(/^p/, '')) || 0)), ask = asks[at] || '';
  const ideas = snap.workshop.cards.filter((c) => c.list === 'idea' && c.card_id === step.id), stars = (c: Row) => A.of(c.id, 'star').length;
  const [all, setAll] = useState(false);
  const best = [...ideas].sort((a, b) => stars(b) - stars(a)), shown = all || !best.some(stars) ? best : best.filter(stars);
  if (writing) {
    return (
      <>
        {asks.length > 0 && boss && <button className="link" style={{ alignSelf: 'flex-start' }} disabled={A.busy} onClick={() => A.set({ part: '' })}>Back to the questions</button>}
        <div className={ideas.length ? 'two write' : 'col'}>
          {ideas.length > 0 && <section className="col" style={{ gap: 10 }}><div className="row"><h2 className="grow">What stood out</h2>{best.some(stars) && shown.length < best.length + (all ? 1 : 0) && <button className="link" onClick={() => setAll(!all)}>{all ? 'Only the starred' : `Show all ${best.length}`}</button>}</div><Ideas cards={shown} more={putIn} /></section>}
          <section className="col">{children}
            {step.checks && <div className="card col" style={{ gap: 8 }}><h2>Read it out loud, and then ask</h2><ul className="asks">{each(step.checks).map((c) => <li key={c}>{c}</li>)}</ul></div>}</section>
        </div>
      </>
    );
  }
  return (
    <>
      {ask && <section className="wine prompt"><span className="small">Question {at + 1} of {asks.length}</span><h2>{ask}</h2>{boss && <div className="row">{at > 0 && <button className="btn" disabled={A.busy} onClick={() => A.set({ card: `p${at - 1}` })}>Back</button>}{at < asks.length - 1 ? <button className="btn" disabled={A.busy} onClick={() => A.set({ card: `p${at + 1}` })}>Next question</button> : children ? <button className="btn" disabled={A.busy} onClick={() => A.set({ part: 'write' })}>{next}</button> : null}</div>}</section>}
      <AddCard key={ask} list="idea" cardId={step.id} note={ask} rows={2} hint={boss ? 'What was said in the room' : 'Your answer'} label={boss ? 'Add' : 'Send'} />
      <Ideas cards={ideas.filter((c) => c.note === ask)} empty="The answers show up here as they come in." />
      {ideas.some((c) => c.note === ask) && <span className="small muted">Star the ones that say it best, on your phone.</span>}
      <Err>{A.error}</Err>
    </>
  );
}

export const Talk = (p: StepProps) => <Think {...p} />;
export const Statement = ({ k, label, hint, ...p }: StepProps & { k: string; label: string; hint: string }) => <Think {...p} next={`Write our ${label.toLowerCase()}`}><Field k={k} label={label} hint={hint} rows={6} starters={p.step.examples.split('\n').filter((x) => x.trim())} /></Think>;
export const Slogan = (p: StepProps) => <Think {...p} next="Write it"><Field k="slogan" label="Slogan" hint="Who we are, in one line." rows={2} /><Field k="pitch" label="Our story in a paragraph" hint="How we introduce the Mosed to someone new." rows={5} /></Think>;

/** An answer that belongs in a plan goes in with one press. */
function usePutIn(horizon: string) {
  const { snap } = useSnap();
  const A = useAnswers();
  return (c: Row) => (!snap.director ? null : snap.plans.some((p) => p.horizon === horizon && p.text === c.text) ? <span className="tag plain">In the plan</span> : <button className="btn small" disabled={A.busy} onClick={() => A.act(() => api('POST', '/rows/Plans', { horizon, text: c.text, year_added: String(snap.calendar.year) }))}>Put it in</button>);
}
export function Plan10(p: StepProps) {
  const { snap } = useSnap();
  const A = useAnswers(), put = usePutIn('10'), dreams = snap.dreams.filter((d) => !snap.plans.some((x) => x.horizon === '10' && x.text === d.text)).slice(0, 12);
  return <Think {...p} next="Build the 10-year plan" putIn={put}><PlanList horizon="10" />{dreams.length > 0 && snap.director && <div className="card col" style={{ gap: 8 }}><h2>From the dream board</h2><div className="row" style={{ gap: 6 }}>{dreams.map((d) => <button className="pill" key={d.id} disabled={A.busy} onClick={() => A.act(() => api('POST', '/rows/Plans', { horizon: '10', text: d.text, year_added: String(snap.calendar.year) }))}>{d.text}</button>)}</div></div>}</Think>;
}
export const Plan3 = (p: StepProps) => { const put = usePutIn('3'); return <Think {...p} next="Build the 3-year plan" putIn={put}><PlanList horizon="10" down="3" /><PlanList horizon="3" /></Think>; };
export const Plan1 = (p: StepProps) => { const put = usePutIn('1'), writing = useSnap().snap.workshop.state.part === 'write' || !each(p.step.prompts).length; return <><Think {...p} next="Build the calendar" putIn={put}><PlanList horizon="1" /><PlanList horizon="3" down="1" /></Think>{writing && <Dates />}</>; };

/** The year by quarter. A date drops into its quarter by itself. */
function Dates() {
  const { snap } = useSnap();
  const A = useAnswers(), fresh = snap.workshop.cards.filter((c) => c.list === 'date' && !c.item_id), had = snap.items.filter((i) => i.active === 'yes' && i.key_date_civil && i.live_quarter);
  const none = fresh.filter((c) => !c.quarter);
  return (
    <section className="card col"><div><h2>Our dates</h2><span className="small muted">{fresh.length + had.length} on the calendar</span></div>
      <AddCard list="date" hint="An event" />
      <div className="quarters">{snap.calendar.quarters.map((q) => { const rows = [...had.filter((i) => i.live_quarter === String(q.quarter)).map((i) => ({ id: i.id, text: i.name, date: i.key_date, on: i.key_date_civil, mine: false })), ...fresh.filter((c) => c.quarter === String(q.quarter)).map((c) => ({ id: c.id, text: c.text, date: c.date, on: c.civil, mine: snap.super_director || c.by === snap.me.id }))].sort((a, b) => a.on.localeCompare(b.on)); return (
        <div className="col" style={{ gap: 6 }} key={q.quarter}><div><strong>Quarter {q.quarter}</strong><br /><span className="small muted">{civil(q.start).replace(/, \d+$/, '')} to {civil(q.end).replace(/, \d+$/, '')}</span></div>{rows.map((r) => <div className="chip" key={r.id}><span className="grow">{r.text}<br /><span className="small muted">{dateName(r.date)}</span></span>{r.mine && <button className="x" aria-label={`Take off ${r.text}`} disabled={A.busy} onClick={() => A.act(() => api('DELETE', `/workshop/cards/${r.id}`))}>×</button>}</div>)}{!rows.length && <span className="small muted">Nothing yet</span>}</div>); })}</div>
      {none.length > 0 && <div className="note">Still need a date: {none.map((c) => c.text).join(', ')}.</div>}<Err>{A.error}</Err></section>
  );
}

// ---- Values: from everything we could say to the three to seven we live by ----
export const PARTS: Array<[string, string]> = [['', 'Our best people'], ['choose', 'Choose'], ['join', 'Bring together'], ['vote', 'Vote'], ['say', 'Say it our way']];
/** Moving to the next part. What was chosen goes on the table when it's time to bring it together. */
export async function toPart(p: string) { if (p === 'join') await api('POST', '/workshop/values/gather'); await api('PUT', '/workshop/state', { part: p }); }
const key = (w: string) => `v:${w}`.slice(0, 80);

export function Values({ step, boss }: StepProps) {
  const { snap } = useSnap();
  const A = useAnswers(), { state, cards } = snap.workshop, part = PARTS.some(([p]) => p === state.part) ? state.part : '', at = PARTS.findIndex(([p]) => p === part);
  const go = (n: number) => A.act(() => toPart(PARTS[n][0]));
  const body: Record<string, ReactNode> = { '': <BestPeople step={step} boss={boss} />, choose: <Choose step={step} boss={boss} />, join: <Join boss={boss} />, vote: <Vote boss={boss} />, say: <SayIt step={step} boss={boss} /> };
  const ready = part === 'choose' ? snap.workshop.answers.some((a) => ['pick', 'hands'].includes(a.question)) || snap.values.length > 0 : part === 'join' || part === 'vote' ? cards.some((c) => c.list === 'value') : true;
  return (
    <>
      <ol className="funnel">{PARTS.map(([p, n], i) => <li key={p} aria-current={i === at ? 'step' : undefined}><button disabled={!boss || A.busy} onClick={() => go(i)}><span>{i + 1}</span>{n}</button></li>)}</ol>
      {body[part]}
      <Err>{A.error}</Err>
      {boss && at < PARTS.length - 1 && <div className="row"><button className="btn primary" disabled={A.busy || !ready} onClick={() => go(at + 1)}>Now: {PARTS[at + 1][1].charAt(0).toLowerCase() + PARTS[at + 1][1].slice(1)}</button></div>}
    </>
  );
}

function BestPeople({ step }: StepProps) {
  const { snap } = useSnap();
  const ask = each(step.prompts)[0] || '', ideas = snap.workshop.cards.filter((c) => c.list === 'idea' && c.card_id === step.id);
  return <>{ask && <section className="wine prompt"><h2>{ask}</h2></section>}<AddCard list="idea" cardId={step.id} note="people" hint="A word or two at a time, such as: always says yes" /><Ideas cards={ideas} names={false} empty="What you write shows up here, without a name on it." /></>;
}

/** How many people a word speaks to: those who chose it on their phone, and the hands counted in the room. */
function useCount() {
  const A = useAnswers();
  const hands = (w: string, q = 'hands') => Number(A.of(key(w), q)[0]?.value || 0);
  return { hands, picks: (w: string) => A.of(key(w), 'pick').length + hands(w) };
}

function Choose({ step, boss }: StepProps) {
  const { snap } = useSnap();
  const A = useAnswers(), { hands } = useCount(), L = lookups(snap);
  const [find, setFind] = useState(''), [own, setOwn] = useState(''), [last, setLast] = useState(''), room = boss; // on the big screen, the hands in the room are counted
  const mine = snap.workshop.answers.filter((a) => a.question === 'pick' && a.person_id === snap.me.id).map((a) => a.card_id.slice(2));
  const known = new Set(VALUE_GROUPS.flatMap(([, v]) => v.map(([n]) => n.toLowerCase())));
  const said = [...new Map([...snap.workshop.cards.filter((c) => c.list === 'idea' && c.card_id === step.id && c.text.length <= 40).map((c) => c.text), ...snap.values.map((v) => v.text), ...mine, ...(boss ? snap.workshop.answers.filter((a) => a.question === 'hands' && a.card_id.startsWith('v:')).map((a) => a.card_id.slice(2)) : [])].filter((w) => !known.has(w.toLowerCase())).map((w) => [w.toLowerCase(), w])).values()];
  const press = (w: string) => (room ? (setLast(w), A.say(key(w), 'hands', String(hands(w) + 1))) : A.say(key(w), 'pick', mine.includes(w.slice(0, 78)) ? '' : 'yes'));
  const q = find.trim().toLowerCase(), groups: Array<[string, Array<[string, string]>]> = [['In our own words', said.map((w): [string, string] => [w, snap.values.find((v) => v.text === w)?.meaning || ''])], ...VALUE_GROUPS];
  const people = [...new Set(snap.workshop.answers.filter((a) => a.question === 'pick').map((a) => a.person_id))];
  const add = (e: FormEvent) => { e.preventDefault(); const w = own.trim().slice(0, 60); if (!w) return; press(w); setOwn(''); };
  return (
    <>
      <div className="sticky row">{!room && <strong className="big">{mine.length} of {PICKS}</strong>}<span className="grow muted">Choose the ones that are true of us when we are at our best.</span><input className="input" style={{ width: 190 }} type="search" placeholder="Find a word" aria-label="Find a word" value={find} onChange={(e) => setFind(e.target.value)} /></div>
      {boss && <div className="row"><span className="small muted">Choose on your phones. Anyone without one, call it out: each press here adds a hand.</span>{last && hands(last) > 0 && <button className="btn small quiet" disabled={A.busy} onClick={() => { A.say(key(last), 'hands', hands(last) > 1 ? String(hands(last) - 1) : ''); }}>Take back a hand for {last}</button>}{people.length > 0 && <span className="small muted right">{people.map((p) => `${L.name(p)} ${snap.workshop.answers.filter((a) => a.question === 'pick' && a.person_id === p).length}`).join(' · ')}</span>}</div>}
      {groups.map(([g, words]) => { const shown = words.filter(([n, m]) => !q || `${n} ${m}`.toLowerCase().includes(q)); return shown.length ? <section className="col" style={{ gap: 8 }} key={g}><h2>{g}</h2><div className="words">{shown.map(([n, m]) => <button key={n} aria-pressed={room ? hands(n) > 0 : mine.includes(n)} disabled={A.busy || (!room && mine.length >= PICKS && !mine.includes(n))} onClick={() => press(n)}><strong>{n}{room && hands(n) > 0 && ` · ${hands(n)}`}</strong>{m && <span>{m}</span>}</button>)}</div></section> : null; })}
      <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={add}><input className="input grow" placeholder="A word that isn’t here" aria-label="A word that isn’t here" value={own} maxLength={60} onChange={(e) => setOwn(e.target.value)} /><Mic onText={(t) => setOwn(t)} /><button className="btn" disabled={A.busy || !own.trim()}>Choose it</button></form>
      <Err>{A.error}</Err>
    </>
  );
}

const roots = (cards: Row[]) => cards.filter((c) => c.list === 'value' && !c.card_id && c.type !== 'cut');
const under = (cards: Row[], id: string) => cards.filter((c) => c.list === 'value' && c.card_id === id);

/** Words that mean the same to us become one. Words nobody fights for go. */
function Join({ boss }: { boss: boolean }) {
  const { snap } = useSnap();
  const A = useAnswers(), { picks } = useCount(), { cards } = snap.workshop;
  const [sel, setSel] = useState(''), [drag, setDrag] = useState('');
  const count = (c: Row) => [c, ...under(cards, c.id)].reduce((a, x) => a + picks(x.text), 0), list = roots(cards).sort((a, b) => count(b) - count(a)), gone = cards.filter((c) => c.list === 'value' && c.type === 'cut'), picked = list.find((c) => c.id === sel);
  const change = (id: string, patch: Record<string, string>) => { setSel(''); A.act(() => api('PATCH', `/workshop/cards/${id}`, patch)); };
  const join = (from: string, into: string) => { if (from === into) return; setSel(''); A.act(async () => { for (const x of under(cards, from)) await api('PATCH', `/workshop/cards/${x.id}`, { card_id: into }); await api('PATCH', `/workshop/cards/${from}`, { card_id: into }); }); };
  return (
    <>
      <div className="row"><strong className="big">{list.length} words</strong><span className="muted grow">{list.length > 12 ? 'Get down to about twelve. Join the ones that mean the same to us, and let go of the ones nobody fights for.' : 'That’s few enough to vote on.'}</span></div>
      {boss && <div className="note" role="status">{picked ? <span className="row"><span className="grow">Press the word <strong>{picked.text}</strong> belongs with.</span><button className="btn small" disabled={A.busy} onClick={() => change(picked.id, { type: 'cut' })}>Let it go</button><button className="btn small quiet" onClick={() => setSel('')}>Never mind</button></span> : 'Press a word to join it or let it go. On a computer, you can drag one onto another.'}</div>}
      <div className="words join">{list.map((c) => <div key={c.id} className={`${c.id === sel ? 'sel' : ''}${drag && drag !== c.id ? ' drop' : ''}`} draggable={boss} onDragStart={() => setDrag(c.id)} onDragEnd={() => setDrag('')} onDragOver={(e) => boss && drag && e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (drag) join(drag, c.id); setDrag(''); }}>
        <button disabled={!boss || A.busy} onClick={() => (sel && sel !== c.id ? join(sel, c.id) : setSel(sel === c.id ? '' : c.id))}><strong>{c.text}</strong>{count(c) > 0 && <b>{count(c)}</b>}</button>
        {under(cards, c.id).map((x) => <span className="with" key={x.id}>{x.text}{boss && <button className="x" aria-label={`Take ${x.text} out`} disabled={A.busy} onClick={() => change(x.id, { card_id: '' })}>×</button>}</span>)}</div>)}</div>
      {gone.length > 0 && <div className="row" style={{ gap: 6 }}><span className="small muted">Let go</span>{gone.map((c) => <button className="pill" key={c.id} disabled={!boss || A.busy} title="Bring it back" onClick={() => change(c.id, { type: '' })}>{c.text}</button>)}</div>}
      <Err>{A.error}</Err>
    </>
  );
}

const useVotes = () => { const A = useAnswers(); return (c: Row) => A.of(c.id, 'vote').length + Number(A.of(c.id, 'hands')[0]?.value || 0); };
function Vote({ boss }: { boss: boolean }) {
  const { snap } = useSnap();
  const A = useAnswers(), votes = useVotes(), [last, setLast] = useState(''), room = boss, hands = (id: string) => Number(A.of(id, 'hands')[0]?.value || 0);
  const base = roots(snap.workshop.cards), list = A.open ? [...base].sort((a, b) => votes(b) - votes(a)) : base, top = Math.max(1, ...list.map(votes)), mine = list.filter((c) => A.mine(c.id, 'vote')).length, voted = new Set(snap.workshop.answers.filter((a) => a.question === 'vote').map((a) => a.person_id)).size;
  if (!list.length) return <Empty>Bring the words together first.</Empty>;
  return (
    <>
      <div className="row">{room ? <span className="muted grow">Which of these do we live by? Everyone has {VOTES} votes.</span> : <><strong className="big">{VOTES - mine}</strong><span className="muted grow">{mine < VOTES ? `of your ${VOTES} votes left. Which of these do we live by?` : 'votes left. Press a word again to take a vote back.'}</span></>}<Clock /></div>
      {boss && <div className="row"><span className="small muted">Vote on your phones. Anyone without one, raise a hand: each press here adds a vote.</span>{last && hands(last) > 0 && <button className="btn small quiet" disabled={A.busy} onClick={() => A.say(last, 'hands', hands(last) > 1 ? String(hands(last) - 1) : '')}>Take back the last one</button>}</div>}
      <div className="votes">{list.map((c) => { const on = !room && !!A.mine(c.id, 'vote'), n = votes(c); return <button key={c.id} aria-pressed={on} disabled={A.busy || A.open || (!room && !on && mine >= VOTES)} onClick={() => (room ? (setLast(c.id), A.say(c.id, 'hands', String(hands(c.id) + 1))) : A.say(c.id, 'vote', on ? '' : 'yes'))}>{A.open && <i style={{ width: `${(n / top) * 100}%` }} />}<strong>{c.text}</strong><span className="small">{under(snap.workshop.cards, c.id).map((x) => x.text).join(', ')}</span>{A.open ? <b>{n}</b> : room && hands(c.id) > 0 && <b>{hands(c.id)}</b>}</button>; })}</div>
      {boss && <div className="row"><span className="muted">{voted} of {snap.people.length} voted</span>{!A.open && <button className="btn quiet" disabled={A.busy} onClick={() => A.set({ seconds: 60 })}>Give them a minute</button>}<button className="btn primary" disabled={A.busy} onClick={() => A.set({ reveal: !A.open })}>{A.open ? 'Hide the votes' : 'Show the votes'}</button></div>}
      <Err>{A.error}</Err>
    </>
  );
}

/** The last few, in our own words, each with what it looks like here. */
function SayIt({ step, boss }: StepProps) {
  const { snap } = useSnap();
  const A = useAnswers(), votes = useVotes(), list = roots(snap.workshop.cards).sort((a, b) => votes(b) - votes(a)), kept = list.filter((c) => c.type === 'final'), rest = list.filter((c) => c.type !== 'final');
  const [said, setSaid] = useState(false), keep = (c: Row, type: string) => A.act(() => api('PATCH', `/workshop/cards/${c.id}`, { type }));
  const ours = [...snap.values].sort((a, b) => Number(a.order) - Number(b.order)), same = kept.length === ours.length && kept.every((c) => ours.some((v) => v.text === c.text && v.meaning === c.note));
  const enough = kept.length >= FEWEST_VALUES && kept.length <= MOST_VALUES;
  return (
    <>
      <div className="two write">
        <section className="col" style={{ gap: 10 }}><div className="row"><h2 className="grow">{boss ? 'Keep three to seven' : 'Our values'}</h2><span className={`tag st ${enough ? 'on' : 'none'}`}>{kept.length} kept</span></div>
          {kept.length ? kept.map((c, i) => <div className="card col final" key={c.id} style={{ gap: 8 }}>{boss ? <><div className="row" style={{ flexWrap: 'nowrap' }}><span className="num">{i + 1}</span><Blur label={`Value ${i + 1}`} value={c.text} onSave={(text) => text && A.keep(() => api('PATCH', `/workshop/cards/${c.id}`, { text }))} /><button className="btn small quiet" disabled={A.busy} onClick={() => keep(c, '')}>Put back</button></div><Blur area label={`What ${c.text} looks like here`} hint="What does it look like here?" value={c.note} onSave={(note) => A.keep(() => api('PATCH', `/workshop/cards/${c.id}`, { note }))} /></> : <><h2>{c.text}</h2><span>{c.note}</span></>}</div>) : <Empty>{boss ? 'Press a word on the right to keep it.' : 'The first one is on its way.'}</Empty>}
          {boss && <div className="row"><button className="btn primary" disabled={A.busy || !enough || (same && said)} onClick={async () => { await A.act(() => api('POST', '/workshop/values/save', { values: kept.map((c) => ({ text: c.text, meaning: c.note })) })); setSaid(true); }}>These are our values</button>{kept.length > MOST_VALUES && <span className="late">Seven is the most.</span>}{same && ours.length > 0 && <span role="status" className="small" style={{ color: 'var(--on)' }}>In the app</span>}</div>}</section>
        <section className="col">
          {rest.length > 0 && <div className="col" style={{ gap: 8 }}><h2>From the vote</h2><div className="votes">{rest.map((c) => <button key={c.id} disabled={!boss || A.busy || kept.length >= MOST_VALUES} onClick={() => keep(c, 'final')}><strong>{c.text}</strong><span className="small">{under(snap.workshop.cards, c.id).map((x) => x.text).join(', ')}</span><b>{votes(c)}</b></button>)}</div></div>}
          {step.checks && <div className="card col" style={{ gap: 8 }}><h2>Ask this of each one</h2><ul className="asks">{each(step.checks).map((c) => <li key={c}>{c}</li>)}</ul></div>}</section>
      </div>
      <Err>{A.error}</Err>
    </>
  );
}
export { VALUE_MEANING };
