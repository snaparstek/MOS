// Pieces every step of the workshop uses.
import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, type Row, type WorkshopStep } from '../../api';
import { useAction, useSnap } from '../../App';
import { answer, forgetCard, noteCards } from '../../overlay';
import { TERMS } from '../../../server/terms';
import { GAMES } from '../../../server/workshop-steps';
import { Icon } from '../../icons';
import { DateField, Err, lookups, Mic } from '../shared';

/** True on the big screen, where the super director leads. Their own phone answers like everyone else's. */
export const Leading = createContext(false);
export const useLeading = () => useContext(Leading);
export type StepProps = { step: WorkshopStep; boss: boolean };
export const KIND_ICON: Record<string, string> = {
  mosed: 'mosed', talk: 'issue', vision: 'vision', mission: 'mission', values: 'values', slogan: 'campaign', plan10: 'ten', plan3: 'three', plan1: 'one',
  team: 'weekly', theory: 'library', list: 'item', sort: 'subtask', work: 'project', rhythm: 'rhythm', dates: 'quarterly', roles: 'role', owners: 'owner', align: 'alignment', levels: 'eichus', agreed: 'task',
};
export const isGame = (s: WorkshopStep) => (GAMES as string[]).includes(s.kind);
export const each = (text: string) => text.split('\n').map((x) => x.trim()).filter(Boolean);
/** "A line | its answer", one on each line. */
export const pairs = (text: string) => each(text).map((l) => l.split('|').map((x) => x.trim()));

const MORE: Record<string, string> = { routine: 'Set up for kiddush, every Friday.', owner: 'Rivky owns the Purim party.', role: 'Youth events: the Purim party, the Lag BaOmer barbecue and the teen trip.', position: 'Youth director: Youth events, CKids and CTeen.', quarter: 'Quarter 3 opens after Yud Shevat and closes after Pesach.' };
/** What a word means here: the Mosed's own wording, or the one MOS comes with. */
export function useWords() {
  const { snap } = useSnap();
  return (id: string) => ({ ...TERMS[id], text: snap.definitions[id] || TERMS[id].text, example: snap.definitions[`${id}.example`] || TERMS[id].example || MORE[id] || '' });
}

/** Who has answered a question, and what, once the answers are shown. */
export function useAnswers() {
  const { snap, reload, redraw } = useSnap();
  const L = lookups(snap), { busy, error, run, save, setError } = useAction();
  const of = (card: string, q: string) => snap.workshop.answers.filter((a) => a.card_id === card && a.question === q);
  const mine = (card: string, q: string) => of(card, q).find((a) => a.person_id === snap.me.id)?.value || '';
  const act = (fn: () => Promise<unknown>) => run(async () => { await fn(); await reload(); });
  const keep = (fn: () => Promise<unknown>) => save(async () => { await fn(); await reload(); });
  const say = (card_id: string, question: string, value: string) => { setError(''); answer(snap.me.id, card_id.slice(0, 80), question, value).then((wrong) => { if (wrong) { setError(wrong); redraw(); } }); redraw(); };
  const set = (patch: Record<string, unknown>) => act(() => api('PUT', '/workshop/state', patch));
  return { of, mine, say, act, keep, set, busy, error, open: snap.workshop.state.reveal === 'yes', who: (card: string, q: string, value: string) => of(card, q).filter((a) => a.value === value).map((a) => L.name(a.person_id)) };
}

/** Time left, by the server's clock, so every screen shows the same. The leader's screen shows the answers when it runs out. */
export function Clock() {
  const { snap } = useSnap();
  const lead = useLeading(), until = Number(snap.workshop.state.until || 0), offset = useRef(0), rang = useRef(0), A = useAnswers();
  const [now, setNow] = useState(0);
  useEffect(() => { offset.current = snap.now - Date.now(); }, [snap.now]);
  useEffect(() => { if (!until) return; const tick = () => setNow(Date.now() + offset.current); tick(); const t = setInterval(tick, 250); return () => clearInterval(t); }, [until]);
  const left = Math.ceil((until - now) / 1000);
  useEffect(() => { if (until && now && left <= 0 && lead && rang.current !== until) { rang.current = until; A.set({ reveal: true }); } });
  return until && now && left > 0 ? <span className={`clock${left <= 5 ? ' soon' : ''}`} role="timer" aria-label={`${left} seconds left`}>{left}</span> : null;
}

export function Reveal({ count, label = 'Show the answers' }: { count?: string; label?: string }) {
  const { snap } = useSnap();
  const A = useAnswers(), ticking = Number(snap.workshop.state.until || 0) > snap.now;
  return <div className="row">{count && <span className="muted">{count}</span>}{!A.open && !ticking && <button className="btn quiet" disabled={A.busy} onClick={() => A.set({ seconds: 30 })}>Start the clock</button>}<button className="btn primary" disabled={A.busy} onClick={() => A.set({ reveal: !A.open })}>{A.open ? 'Hide the answers' : label}</button></div>;
}

/** The score so far. */
export function Points({ big }: { big?: boolean }) {
  const { snap } = useSnap();
  const L = lookups(snap), rows = snap.workshop.points.filter((p) => L.name(p.person_id)), top = Math.max(1, ...rows.map((r) => r.points));
  if (!rows.length || (!big && !rows[0].points)) return null;
  return (
    <section className="card col" style={{ gap: 10 }}><h2>{big ? (rows[0].points ? `${rows.filter((r) => r.points === rows[0].points).map((r) => L.name(r.person_id)).join(' and ')} won` : 'The score') : 'The score'}</h2>
      <ol className="score">{rows.slice(0, big ? 20 : 8).map((r) => <li key={r.person_id} className={r.person_id === snap.me.id ? 'me' : undefined}><span>{L.name(r.person_id)}</span><span><i style={{ width: `${(r.points / top) * 100}%` }} /></span><strong>{r.points}</strong></li>)}</ol></section>
  );
}

/** The definitions first. Then we play. */
export function Learn({ ids, children }: { ids: string[]; children?: ReactNode }) {
  const word = useWords();
  return <><div className={`learn n${Math.min(5, ids.length)}`}>{ids.map((id) => { const t = word(id); return <div className="card" key={id}><span className="df-tile"><Icon name={t.icon} /></span><h2>{t.name}</h2><span>{t.text}</span>{t.example && <span className="eg"><b>Example</b>{t.example}</span>}</div>; })}</div>{children}</>;
}
export function PlayButton({ label = 'Let’s play' }: { label?: string }) {
  const lead = useLeading(), A = useAnswers();
  return lead ? <div className="row"><button className="btn primary" disabled={A.busy} onClick={() => A.set({ part: 'play' })}>{label}</button></div> : <span className="muted">The game starts in a moment.</span>;
}
export const BackToWords = () => { const lead = useLeading(), A = useAnswers(); return lead ? <button className="link" style={{ alignSelf: 'flex-start' }} disabled={A.busy} onClick={() => A.set({ part: '' })}>Show the definitions again</button> : null; };

/** Sample lines everyone answers together, each with one right answer. */
export function WarmUp({ step, options, title }: StepProps & { options: string[]; title: string }) {
  const lead = useLeading(), A = useAnswers(), lines = pairs(step.examples);
  return (
    <section className="card col"><div className="row"><h2 className="grow">{title}</h2><Clock /></div>{lines.map(([text, right], i) => { const id = `warm:${step.id}:${i}`; return <div className="row warm" key={id}><span className="grow">{text}</span><span className="row" style={{ gap: 6 }}>{options.map((z) => <button key={z} className={`pill${A.open && right === z ? ' right-one' : ''}`} aria-pressed={!lead && A.mine(id, 'warm') === z} disabled={A.busy || A.open || lead} onClick={() => A.say(id, 'warm', z)}>{z}{A.open && A.who(id, 'warm', z).length > 0 && ` · ${A.who(id, 'warm', z).length}`}</button>)}</span></div>; })}
      {lead && <Reveal count="Answer on your phones" />}<Err>{A.error}</Err></section>
  );
}

export function AddCard({ list, hint, cardId, note, label = 'Add', rows }: { list: string; hint: string; cardId?: string; note?: string; label?: string; rows?: number }) {
  const { reload, redraw } = useSnap();
  const [text, setText] = useState(''), [date, setDate] = useState(''), [k, setK] = useState(0);
  const { busy, error, run } = useAction();
  const one = list === 'date' || list === 'idea';
  const submit = (e: FormEvent) => { e.preventDefault(); run(async () => { const r = await api<{ rows: Row[] }>('POST', '/workshop/cards', { list, texts: one ? [text] : text.split(/\n|, /), date, card_id: cardId, note }); setText(''); setDate(''); setK(k + 1); if (list === 'date') await reload(); else { noteCards(r.rows); redraw(); } }); };
  return <form className="col" style={{ gap: 8 }} onSubmit={submit}><div className="row" style={{ flexWrap: 'nowrap', alignItems: rows ? 'flex-start' : undefined }}>{rows ? <textarea className="input grow" style={{ padding: 10 }} rows={rows} placeholder={hint} aria-label={hint} value={text} onChange={(e) => setText(e.target.value)} required /> : <input className="input grow" placeholder={hint} aria-label={hint} value={text} onChange={(e) => setText(e.target.value)} required />}<Mic onText={(t) => setText((x) => `${x} ${t}`.trim())} /><button className="btn" disabled={busy}>{label}</button></div>{list === 'date' && <DateField key={k} value={date} onChange={setDate} />}<Err>{error}</Err></form>;
}

/** What people said, each with its stars. */
export function Ideas({ cards, more, empty, names = true }: { cards: Row[]; more?: (c: Row) => ReactNode; empty?: string; names?: boolean }) {
  const { snap } = useSnap();
  const lead = useLeading(), A = useAnswers(), L = lookups(snap);
  if (!cards.length) return empty ? <span className="muted">{empty}</span> : null;
  return (
    <div className="wall">{cards.map((c) => { const stars = A.of(c.id, 'star').length, mine = !!A.mine(c.id, 'star'); return (
      <div className={`idea${stars ? ' has' : ''}`} key={c.id}><p>{c.text}</p><div className="row">{names && <span className="small muted">{L.name(c.by)}</span>}<span className="right row" style={{ gap: 4 }}>{more?.(c)}<button className="star" aria-pressed={mine || (lead && stars > 0)} aria-label={`${mine ? 'Take back your star' : 'Star'}: ${c.text}`} disabled={A.busy || lead} onClick={() => A.say(c.id, 'star', mine ? '' : 'yes')}><Star on={mine || (lead && stars > 0)} />{stars > 0 && stars}</button>{(snap.super_director || c.by === snap.me.id) && <button className="x" aria-label={`Take off: ${c.text}`} disabled={A.busy} onClick={() => A.act(() => { forgetCard(c.id); return api('DELETE', `/workshop/cards/${c.id}`); })}>×</button>}</span></div></div>); })}</div>
  );
}
const Star = ({ on }: { on: boolean }) => <svg width="18" height="18" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="M12 4l2.5 5.2 5.5.8-4 4 1 5.7L12 17l-5 2.7 1-5.7-4-4 5.5-.8z" /></svg>;

/** A field that saves as you leave it. */
export function Blur({ value, onSave, label, hint, list, area }: { value: string; onSave: (v: string) => void; label: string; hint?: string; list?: string; area?: boolean }) {
  const [v, setV] = useState(value);
  useEffect(() => { setV(value); }, [value]);
  const leave = () => v.trim() !== value && onSave(v.trim());
  return area ? <textarea className="input" style={{ padding: 10 }} rows={2} aria-label={label} placeholder={hint} value={v} onChange={(e) => setV(e.target.value)} onBlur={leave} />
    : <input className="input" list={list} aria-label={label} placeholder={hint} value={v} onChange={(e) => setV(e.target.value)} onBlur={leave} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}
