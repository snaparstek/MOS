// Phase 2, the structure: how it works, and then one game for each definition, played on our own work.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, civil, dateName, type Row } from '../../api';
import { useAction, useSnap } from '../../App';
import { forgetCard } from '../../overlay';
import { STARTER } from '../../../server/starter';
import { Icon } from '../../icons';
import { Rater, ZONES } from '../Alignment';
import { LevelTag, LEVELS } from '../Community';
import { Empty, Err, lookups, RHYTHMS, TYPES } from '../shared';
import { AddCard, BackToWords, Blur, Clock, each, Learn, pairs, PlayButton, Points, Reveal, useAnswers, useWords, WarmUp, type StepProps } from './kit';

export const TYPE_TERM: Record<string, string> = { Project: 'project', Infrastructure: 'infrastructure', Product: 'product', Campaign: 'campaign', System: 'system', Task: 'task', Routine: 'routine', Item: 'item' };
const settled = (c: Row, what: string) => (c.settled || '').split(' ').includes(what);
const Names = ({ of }: { of: string[] }) => (of.length ? <span className="names">{of.join(', ')}</span> : null);

// ---- Get the app ----
export function Team() {
  const { snap, reload } = useSnap();
  const [f, setF] = useState({ name: '', kind: 'staff', director: false }), [links, setLinks] = useState<Record<string, string>>({}), [copied, setCopied] = useState('');
  const { busy, error, run } = useAction(), joined = snap.people.filter((p) => p.has_pin === 'yes').length;
  const add = (e: FormEvent) => { e.preventDefault(); run(async () => { const r = await api('POST', '/people', f); setLinks({ ...links, [r.person.id]: r.link }); setF({ ...f, name: '', director: false }); await reload(); }); };
  const share = async (p: Row) => { const text = `${p.name}, this is your link to ${snap.mosed.name}: ${links[p.id]}`; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return; } } catch { return; } navigator.clipboard?.writeText(links[p.id]); setCopied(p.id); };
  return (
    <>
      <div className="row"><strong className="big">{joined} of {snap.people.length}</strong><span className="muted">joined</span></div>
      <div className="list">{snap.people.map((p) => <div className="item wraps" key={p.id}><span className="grow"><strong>{p.name}</strong> {p.super === 'yes' ? <span className="tag super">Super director</span> : p.director === 'yes' && <span className="tag priority">Director</span>}</span>
        {p.has_pin === 'yes' ? <span className="tag st on">Joined</span> : links[p.id] ? <span className="row grow" style={{ flexWrap: 'nowrap' }}><input className="input grow" readOnly aria-label={`Sign-in link for ${p.name}`} value={links[p.id]} onFocus={(e) => e.target.select()} /><button className="btn" onClick={() => share(p)}>{copied === p.id ? 'Copied' : 'Send it'}</button></span>
          : snap.director && <button className="btn" disabled={busy} onClick={() => run(async () => { const r = await api('POST', `/people/${p.id}/invite`); setLinks({ ...links, [p.id]: r.link }); await reload(); })}>Get their link</button>}</div>)}</div>
      {snap.director && <form className="card row" onSubmit={add}><label className="field grow"><span>Add a person</span><input placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label><label className="field" style={{ width: 140 }}><span>Type</span><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="staff">Staff</option><option value="volunteer">Volunteer</option><option value="lay leader">Lay leader</option><option value="donor">Donor</option></select></label><label className="row" style={{ minHeight: 40, alignSelf: 'flex-end' }}><input type="checkbox" className="tick" checked={f.director} onChange={(e) => setF({ ...f, director: e.target.checked })} /><span>Director</span></label><button className="btn primary" style={{ alignSelf: 'flex-end' }} disabled={busy}>Add</button></form>}
      <Err>{error}</Err>
      <div className="two">{([['On an iPhone', ['Open your link in Safari and choose a PIN', 'Press Share', 'Press Add to Home Screen']], ['On an Android', ['Open your link in Chrome and choose a PIN', 'Press the three dots', 'Press Add to Home screen']]] as const).map(([h, steps]) => <section className="card col" style={{ gap: 10 }} key={h}><h2>{h}</h2><ol className="stepslist">{steps.map((x) => <li key={x}>{x}</li>)}</ol></section>)}</div>
      <span className="small muted">Each link works once and lasts 7 days.</span>
    </>
  );
}

// ---- How it works ----
export function Theory({ step, boss }: StepProps) {
  const { snap } = useSnap();
  const A = useAnswers(), word = useWords(), slides = pairs(step.examples), n = Math.min(slides.length - 1, Math.max(0, Number(snap.workshop.state.card.replace(/^s/, '')) || 0)), [head, line, ids] = slides[n] || [];
  const go = (i: number) => A.set({ card: `s${i}` });
  const terms = (ids || '').split(',').map((x) => x.trim()).filter((x) => { try { return !!word(x).name; } catch { return false; } });
  if (!head) return <Empty>Write the slides in the workshop’s editor.</Empty>;
  return (
    <>
      <section className="wine slide"><h2>{head}</h2>{line && <p>{line}</p>}</section>
      {terms.length > 0 && <Learn ids={terms} />}
      <div className="row"><ol className="dots" aria-label={`Slide ${n + 1} of ${slides.length}`}>{slides.map(([h], i) => <li key={h}><button aria-label={h} aria-current={i === n ? 'step' : undefined} disabled={!boss || A.busy} onClick={() => go(i)} /></li>)}</ol>{boss && <span className="row right">{n > 0 && <button className="btn quiet" disabled={A.busy} onClick={() => go(n - 1)}>Back</button>}{n < slides.length - 1 && <button className="btn" disabled={A.busy} onClick={() => go(n + 1)}>Next slide</button>}</span>}</div>
      <Err>{A.error}</Err>
    </>
  );
}

// ---- The three lists ----
const LISTS: Array<[string, string, string, string]> = [['thing', 'Ten things to get done', 'Something we do', 'task'], ['role', 'Ten roles', 'A role', 'role'], ['person', 'Ten real people', 'A name', 'weekly']];
export function Lists({ step, boss }: StepProps) {
  const { snap } = useSnap();
  const A = useAnswers(), { cards } = snap.workshop, [from, setFrom] = useState('');
  return (
    <>
      <div className="three">{LISTS.map(([list, title, hint, icon]) => { const mine = cards.filter((c) => c.list === list || (list === 'thing' && c.list === 'job')); return (
        <section className="card col" key={list} style={{ gap: 10 }}><div className="row"><Icon name={icon} /><h2 className="grow">{title}</h2><span className={`tag st ${mine.length >= 10 ? 'on' : 'none'}`}>{mine.length >= 10 ? mine.length : `${mine.length} of 10`}</span></div>
          <AddCard list={list} hint={hint} />
          {mine.length > 0 && <ul className="plan">{mine.map((c) => <li key={c.id}><span className="grow">{c.text}</span>{c.item_id && <span className="tag plain">In the app</span>}{(boss || c.by === snap.me.id) && <button className="x" aria-label={`Take off ${c.text}`} disabled={A.busy} onClick={() => A.act(() => { forgetCard(c.id); return api('DELETE', `/workshop/cards/${c.id}`); })}>×</button>}</li>)}</ul>}</section>); })}</div>
      {step.examples && cards.filter((c) => c.list === 'thing').length < 10 && <span className="muted">Need a push? {each(step.examples).join(', ')}.</span>}
      <Err>{A.error}</Err>
      {boss && <div className="row"><button className="btn" aria-expanded={from === 'typical'} onClick={() => setFrom(from === 'typical' ? '' : 'typical')}>Bring in from a typical Chabad House</button>{snap.items.length > 0 && <button className="btn" aria-expanded={from === 'ours'} onClick={() => setFrom(from === 'ours' ? '' : 'ours')}>Use what’s already in our dashboard</button>}</div>}
      {from === 'typical' && <Typical onDone={() => setFrom('')} />}{from === 'ours' && <Pull onDone={() => setFrom('')} />}
    </>
  );
}

/** One of each kind, from ten different corners of a Chabad House: enough to make every game work. */
const TEN = ['Hebrew School', 'JLI courses', 'Friday night dinner', 'Camp sign-ups', 'Hospital visits', 'Welcome packet', 'Monthly partners', 'Website', 'Running an event', 'Cleaning'];
/** Choosing from what Chabad Houses usually do. With `known`, it goes straight in with its kind, its rhythm and its role. */
function Typical({ onDone, known }: { onDone: () => void; known?: boolean }) {
  const { snap, reload } = useSnap();
  const had = new Set([...snap.workshop.cards.filter((c) => ['thing', 'job', 'date'].includes(c.list)).map((c) => c.text.toLowerCase()), ...snap.items.map((i) => i.name.toLowerCase())]);
  const free = (d: (typeof STARTER)[number]) => d[2].flatMap(([, items]) => items.map(([n]) => n)).filter((n) => !had.has(n.toLowerCase()));
  const [on, setOn] = useState<Set<string>>(() => new Set((known ? STARTER.filter((d) => !d[3]).flatMap(free) : TEN).filter((n) => !had.has(n.toLowerCase()))));
  const { busy, error, run } = useAction();
  const flip = (names: string[], to: boolean) => setOn((x) => { const s = new Set(x); names.forEach((n) => (to ? s.add(n) : s.delete(n))); return s; });
  const block = (d: (typeof STARTER)[number]) => { const mine = free(d), n = mine.filter((x) => on.has(x)).length; return mine.length ? <div key={d[0]}><label className="row"><input type="checkbox" checked={n === mine.length} ref={(el) => { if (el) el.indeterminate = n > 0 && n < mine.length; }} onChange={(e) => flip(mine, e.target.checked)} /><strong>{d[0]}</strong></label>{mine.map((x) => <label className="row small" key={x} style={{ paddingLeft: 22 }}><input type="checkbox" checked={on.has(x)} onChange={(e) => flip([x], e.target.checked)} /><span>{x}</span></label>)}</div> : null; };
  return (
    <section className="card col"><div className="row"><div className="grow"><h2>{known ? 'What else does your Chabad House do?' : 'Which ones should we play with?'}</h2><span className="small muted">{on.size} chosen.{!known && ' Ten is plenty. The rest can come in later.'}</span></div><button className="btn quiet" onClick={() => setOn(new Set())}>Choose none</button><button className="btn primary" disabled={busy || !on.size} onClick={() => run(async () => { await api('POST', '/workshop/starter', { items: [...on], known }); await reload(); onDone(); })}>{known ? 'Add them' : 'Put them on the list'}</button></div><Err>{error}</Err>
      <div className="pullgrid">{STARTER.filter((d) => !d[3]).map(block)}</div><h3>Only if you have it</h3><div className="pullgrid">{STARTER.filter((d) => d[3]).map(block)}</div></section>
  );
}

/** Choosing which of the real items to play with. It starts with one or two of each kind. */
function Pull({ onDone }: { onDone: () => void }) {
  const { snap, reload } = useSnap();
  const had = new Set(snap.workshop.cards.map((c) => c.item_id)), free = snap.items.filter((i) => i.active === 'yes' && !had.has(i.id));
  const [ids, setIds] = useState<string[]>(() => TYPES.flatMap((t) => free.filter((i) => i.type === t && !(i.rhythm === 'Annual' && i.key_date)).slice(0, 2)).map((i) => i.id));
  const { busy, error, run } = useAction();
  return (
    <section className="card col"><div className="row"><div className="grow"><h2>Which ones should we play with?</h2><span className="small muted">Ten is plenty. {ids.length} chosen.</span></div><button className="btn quiet" onClick={() => setIds(ids.length === free.length ? [] : free.map((i) => i.id))}>{ids.length === free.length ? 'Choose none' : 'Choose all'}</button><button className="btn primary" disabled={busy || !ids.length} onClick={() => run(async () => { await api('POST', '/workshop/pull', { ids }); await reload(); onDone(); })}>Put them on the list</button></div><Err>{error}</Err>
      <div className="pullgrid">{snap.departments.map((d) => { const mine = free.filter((i) => i.department_id === d.id); return mine.length ? <div key={d.id}><strong>{d.name}</strong>{mine.map((i) => <label className="row small" key={i.id}><input type="checkbox" checked={ids.includes(i.id)} onChange={(e) => setIds(e.target.checked ? [...ids, i.id] : ids.filter((x) => x !== i.id))} /><span>{i.name}</span></label>)}</div> : null; })}</div></section>
  );
}

// ---- The games: one thing on the screen, everyone answers, and then we look together ----
interface Option { value: string; icon?: string; text?: string }
function Game({ boss, ids, q, ask, cards, options, done, settle, extra, empty }: {
  boss: boolean; ids: string[]; q: string; ask: string; cards: Row[]; options: Option[]; empty: string;
  /** What was agreed on for a card, or nothing yet. */ done: (c: Row) => string;
  settle: (c: Row, value: string) => Promise<unknown>; extra?: (c: Row, value: string) => ReactNode;
}) {
  const { snap } = useSnap();
  const A = useAnswers(), { state } = snap.workshop;
  const [pick, setPick] = useState(''), card = cards.find((c) => c.id === state.card) || cards.find((c) => !done(c)) || cards[0];
  useEffect(() => { setPick(''); }, [card?.id]);
  if (state.part !== 'play') return <><Learn ids={ids} /><PlayButton /></>;
  if (!card) return <><Empty>{empty}</Empty><BackToWords /></>;
  const agreed = done(card), answers = A.of(card.id, q), given = [...new Set(answers.map((a) => a.value))].filter(Boolean).sort((x, y) => answers.filter((a) => a.value === y).length - answers.filter((a) => a.value === x).length), value = pick || agreed || given[0] || '', at = cards.indexOf(card), next = cards.slice(at + 1).find((c) => !done(c)) || cards.find((c) => !done(c) && c.id !== card.id), rows = options.some((o) => o.text);
  const choosing = A.open && boss;
  return (
    <div className="two side">
      <div className="col game-list"><section className="list tall">{cards.map((c) => <button className={`item${c.id === card.id ? ' now' : ''}`} key={c.id} disabled={!boss || A.busy} onClick={() => A.set({ card: c.id })}><span className="grow">{c.text}</span>{done(c) && <span className={`tag ${TYPE_TERM[done(c)] ? done(c) : 'plain'}`}>{done(c)}</span>}</button>)}</section><Points /></div>
      <section className="col">
        <div className="wine row"><span className="grow"><span className="small">{at + 1} of {cards.length}</span><h2 style={{ fontSize: 28 }}>{card.text}</h2></span><Clock /></div>
        <strong>{ask}</strong>
        <div className={rows ? `choices n${options.length}` : 'row'} role="group" aria-label={ask} style={rows ? undefined : { gap: 8 }}>{options.map((o) => { const on = (choosing ? value : boss ? '' : A.mine(card.id, q)) === o.value, who = A.open ? A.who(card.id, q, o.value) : [], go = () => (choosing ? setPick(o.value) : A.say(card.id, q, o.value)); return rows
          ? <button key={o.value} aria-pressed={on} disabled={A.busy || A.open !== boss} onClick={go}>{o.icon && <Icon name={o.icon} />}<strong>{o.value}</strong><span className="small">{o.text}</span><Names of={who} /></button>
          : <button key={o.value} className="pill tall" aria-pressed={on} disabled={A.busy || A.open !== boss} onClick={go}>{o.value}{who.length > 0 && <Names of={who} />}</button>; })}</div>
        {A.open && given.length === 1 && answers.length > 1 && <div className="note good"><strong>Everyone said {q === 'role' ? given[0] : given[0].toLowerCase()}.</strong> We’re speaking the same language.</div>}
        {A.open && given.length > 1 && <div className="note"><strong>We see it differently.</strong> One person for each answer, say why.</div>}
        {!boss && agreed && <span className="muted">We agreed: <strong>{agreed}</strong></span>}
        {choosing && value && extra?.(card, value)}
        <Err>{A.error}</Err>
        {boss && <div className="row"><Reveal count={answers.length ? `${answers.length} of ${snap.people.length} answered` : 'Answer on your phones'} />{A.open && <button className="btn right" disabled={A.busy || !value} onClick={() => A.act(async () => { await settle(card, value); if (next) await api('PUT', '/workshop/state', { card: next.id }); })}>{value ? `We agree: ${value}` : 'Choose what we agree on'}</button>}</div>}
        {boss && !next && agreed && <span className="muted">That’s all of them.</span>}
        <BackToWords />
      </section>
    </div>
  );
}
const patch = (c: Row, body: Record<string, string>) => api('PATCH', `/workshop/cards/${c.id}`, body);
const useCards = (...lists: string[]) => useSnap().snap.workshop.cards.filter((c) => lists.includes(c.list));

/** An item, or something done to get one done? */
export function Sort({ boss }: StepProps) {
  const word = useWords(), cards = useCards('thing', 'job'), items = useCards('thing', 'date').filter((c) => settled(c, 'what') || c.list === 'date' || c.type);
  const [part, setPart] = useState<Record<string, string>>({});
  return <Game boss={boss} ids={['item', 'task', 'routine']} q="what" ask="Is it an item, a task or a routine?" cards={cards} empty="Put some things on the list first."
    options={['Item', 'Task', 'Routine'].map((v) => ({ value: v, icon: word(TYPE_TERM[v]).icon, text: word(TYPE_TERM[v]).text }))}
    done={(c) => (c.list === 'job' ? c.type : settled(c, 'what') ? 'Item' : '')}
    settle={(c, what) => patch(c, { what, ...(what === 'Item' ? {} : { card_id: part[c.id] ?? c.card_id }) })}
    extra={(c, v) => (v === 'Item' ? null : <label className="field" style={{ maxWidth: 340 }}><span>It’s part of</span><select aria-label="It’s part of" value={part[c.id] ?? c.card_id} onChange={(e) => setPart({ ...part, [c.id]: e.target.value })}><option value="">Nothing on the list yet</option>{items.filter((i) => i.id !== c.id).map((i) => <option key={i.id} value={i.id}>{i.text}</option>)}</select></label>)} />;
}

export function Kind({ boss }: StepProps) {
  const word = useWords(), cards = useCards('thing');
  return <Game boss={boss} ids={TYPES.map((t) => TYPE_TERM[t])} q="type" ask="What kind of item is it?" cards={cards} empty="Play the first game first, to see which of our things are items." options={TYPES.map((v) => ({ value: v, icon: word(TYPE_TERM[v]).icon, text: word(TYPE_TERM[v]).text }))} done={(c) => c.type} settle={(c, type) => patch(c, { type })} />;
}

const HOW_OFTEN: Record<string, string> = { Daily: 'Every day', Weekly: 'Every week', Monthly: 'Every month', Seasonal: 'Part of the year, and then it rests', Annual: 'Once a year', 'One-time': 'Once, and it’s done', 'As needed': 'When someone needs it' };
export function Rhythm({ boss }: StepProps) {
  const cards = useCards('thing', 'job').filter((c) => c.type !== 'Task');
  return <Game boss={boss} ids={['rhythm']} q="rhythm" ask="How often does it come around?" cards={cards} empty="Put some things on the list first." options={RHYTHMS.map((v) => ({ value: v, text: HOW_OFTEN[v] }))} done={(c) => c.rhythm} settle={(c, rhythm) => patch(c, { rhythm })} />;
}

export function DatesGame({ boss }: StepProps) {
  const { snap } = useSnap();
  const A = useAnswers(), dates = snap.workshop.cards.filter((c) => c.list === 'date' && c.quarter).slice(0, 12), plan = (q: number) => (q === 1 ? 4 : q - 1);
  if (snap.workshop.state.part !== 'play') return <><Learn ids={['quarter', 'planning']} /><PlayButton /></>;
  return (
    <>
      <div className="quarters">{snap.calendar.quarters.map((q) => <div className="card" key={q.quarter}><strong>Quarter {q.quarter}</strong><br /><span className="small muted">{civil(q.start).replace(/, \d+$/, '')} to {civil(q.end).replace(/, \d+$/, '')}</span></div>)}</div>
      <Clock />
      {dates.length ? <div className="list">{dates.map((d) => <div className="item wraps" key={d.id}><span className="grow" style={{ minWidth: 200 }}><strong>{d.text}</strong><br /><span className="small muted">{d.date.startsWith('H:') ? `${dateName(d.date)} · ` : ''}{civil(d.civil)}</span></span>
        <span className="row" style={{ gap: 6 }}>{['1', '2', '3', '4'].map((q) => <button key={q} className={`pill${A.open && d.quarter === q ? ' right-one' : ''}`} aria-pressed={!boss && A.mine(d.id, 'quarter') === q} disabled={A.busy || A.open || boss} onClick={() => A.say(d.id, 'quarter', q)}>Q{q}{A.open && A.who(d.id, 'quarter', q).length > 0 && ` · ${A.who(d.id, 'quarter', q).length}`}</button>)}</span>
        {A.open && <span className="small muted" style={{ width: 240 }}>Quarter {d.quarter}, planned in Quarter {plan(Number(d.quarter))}</span>}</div>)}</div> : <Empty>Put some dates on the calendar first, in the 1-year plan.</Empty>}
      <Err>{A.error}</Err>{boss && dates.length > 0 && <Reveal count="Answer on your phones" />}{A.open && <Points />}<BackToWords />
    </>
  );
}

export function Roles({ boss }: StepProps) {
  const { snap } = useSnap();
  const cards = useCards('thing', 'date').filter((c) => c.list === 'thing' || settled(c, 'role') || !c.role).slice(0, 40), names = [...new Map([...useCards('role').map((c) => c.text), ...cards.map((c) => c.role)].filter(Boolean).map((n) => [n.toLowerCase(), n])).values()];
  return <><Game boss={boss} ids={['owner', 'role', 'position']} q="role" ask="Which role does it belong to?" cards={cards} empty="Put some things on the list first." options={names.map((v) => ({ value: v }))} done={(c) => (settled(c, 'role') ? c.role : '')} settle={(c, role) => patch(c, { role })} />{boss && snap.workshop.state.part === 'play' && <div style={{ maxWidth: 420 }}><AddCard list="role" hint="A role we’re missing" /></div>}</>;
}

// ---- Who takes it ----
export function Owners({ boss }: StepProps) {
  const { snap } = useSnap();
  const A = useAnswers(), L = lookups(snap), [more, setMore] = useState('');
  const { cards } = snap.workshop, work = cards.filter((c) => c.list === 'thing' || c.list === 'date'), homes = cards.filter((c) => c.list === 'role');
  const names = [...new Map([...homes.map((c) => c.text), ...work.map((c) => c.role)].filter(Boolean).map((n) => [n.toLowerCase(), n])).values()];
  const rows = names.map((name) => { const inIt = work.filter((c) => c.role.toLowerCase() === name.toLowerCase()), home = homes.find((c) => c.text.toLowerCase() === name.toLowerCase()); return { name, inIt, owner: home?.owner_id || inIt.find((c) => c.owner_id)?.owner_id || '', department: home?.department || inIt.find((c) => c.department)?.department || '', position: home?.position || inIt.find((c) => c.position)?.position || '' }; });
  const loose = work.filter((c) => !c.role), left = rows.filter((r) => !r.owner && r.inIt.length).length;
  const set = (role: string, p: Record<string, string>) => A.keep(() => api('PUT', '/workshop/roles', { role, ...p }));
  const deps = [...new Set([...snap.departments.map((d) => d.name), ...rows.map((r) => r.department), ...STARTER.map(([n]) => n)].filter(Boolean))], positions = [...new Set([...snap.positions.map((p) => p.name), ...rows.map((r) => r.position)].filter(Boolean))];
  if (!rows.length && !loose.length) return <Empty>Put some roles on the list first.</Empty>;
  return (
    <>
      <Learn ids={['owner', 'position']} />
      <span className="muted">{left ? `${left} ${left === 1 ? 'role still needs' : 'roles still need'} someone. What’s in it stays out of the app until it has an owner.` : 'Every role has someone.'}</span>
      <datalist id="ws-deps">{deps.map((r) => <option key={r} value={r} />)}</datalist><datalist id="ws-pos">{positions.map((r) => <option key={r} value={r} />)}</datalist>
      <div className="list">{[...rows].sort((x, y) => (x.department ? 0 : 1) - (y.department ? 0 : 1) || x.department.localeCompare(y.department)).map((r) => { const id = `role:${r.name}`.slice(0, 80), want = A.of(id, 'take').filter((a) => a.value), mine = !!A.mine(id, 'take'); return (
        <div className={`item takes${r.owner ? '' : ' vacant'}`} key={r.name}><span><strong>{r.name}</strong><br /><span className="small muted">{r.inIt.map((c) => c.text).join(', ') || 'Nothing in it yet'}</span></span>
          <span className="row" style={{ gap: 6 }}>{!boss && <button className="pill" aria-pressed={mine} disabled={A.busy} onClick={() => A.say(id, 'take', mine ? '' : 'yes')}>I want this</button>}{boss && want.length > 0 && <span className="small muted">Wanted by</span>}{want.filter((a) => boss || a.person_id !== snap.me.id).map((a) => boss ? <button className="pill" key={a.id} title="Give it to them" disabled={A.busy} onClick={() => set(r.name, { owner_id: a.person_id })}>{L.name(a.person_id)}</button> : <span className="tag plain" key={a.id}>{L.name(a.person_id)}</span>)}</span>
          {boss ? <><select className="input" aria-label={`Owner of ${r.name}`} value={r.owner} onChange={(e) => set(r.name, { owner_id: e.target.value })}><option value="">Who owns it?</option>{snap.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><Blur list="ws-deps" label={`Department of ${r.name}`} hint="Department" value={r.department} onSave={(department) => set(r.name, { department })} /><Blur list="ws-pos" label={`Position for ${r.name}`} hint="Position" value={r.position} onSave={(position) => set(r.name, { position })} /></>
            : <><strong>{L.name(r.owner) || 'No one yet'}</strong><span className="muted">{r.department}</span><span className="muted">{r.position}</span></>}</div>); })}</div>
      {loose.length > 0 && <section className="col" style={{ gap: 8 }}><h2>Not in a role yet</h2><div className="list">{loose.map((c) => <div className="item wraps" key={c.id}><span className="grow">{c.text}</span>{boss && <select className="input" style={{ width: 220 }} aria-label={`Role for ${c.text}`} value="" onChange={(e) => A.keep(() => patch(c, { role: e.target.value }))}><option value="">Which role?</option>{names.map((n) => <option key={n} value={n}>{n}</option>)}</select>}</div>)}</div></section>}
      <Err>{A.error}</Err>
      {boss && <div className="row"><button className="btn" aria-expanded={more === 'typical'} onClick={() => setMore(more ? '' : 'typical')}>Add the rest from a typical Chabad House</button></div>}
      {more === 'typical' && <Typical known onDone={() => setMore('')} />}
    </>
  );
}

/** What only some should see stays off the big screen, unless the one who leads is alone with it. */
const Private = ({ what, where, here, show }: { what: string; where: string; here: boolean; show: () => void }) => (here ? null : <section className="card row"><div className="grow"><h2>{what}</h2><span className="muted">{where}</span></div><button className="btn quiet" onClick={show}>Show it here</button></section>);

// ---- How it feels ----
export function Align(p: StepProps) {
  const { snap } = useSnap();
  const A = useAnswers(), mine = snap.items.filter((i) => i.owner_id === snap.me.id && i.active === 'yes'), rated = (i: Row) => snap.ratings.find((r) => r.root === i.root && r.person_id === snap.me.id);
  const [here, setHere] = useState(false), [at, setAt] = useState(0), left = mine.filter((i) => !rated(i)), item = left[at % Math.max(1, left.length)];
  if (snap.workshop.state.part !== 'play') return <><Learn ids={['passion', 'competence', 'alignment']} /><PlayButton /></>;
  return (
    <>
      <WarmUp {...p} title="Warm up together" options={ZONES.map(([z]) => z)} />
      {p.boss && <Private what="Now, quietly: score what you own" where="Everyone does this on their own phone. Only you and the directors see your scores." here={here} show={() => setHere(true)} />}
      {(!p.boss || here) && <section className="card col"><div className="row"><h2 className="grow">Now score what you own</h2><span className="muted">{mine.length - left.length} of {mine.length} done</span></div><span className="small muted">Only you and the directors see your scores.</span>
        {item ? <><strong style={{ fontSize: 18 }}>{item.name}</strong><Rater key={item.id} busy={A.busy} onSave={(passion, competence) => A.act(() => api('PUT', `/ratings/${item.id}`, { passion, competence }))} />{left.length > 1 && <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setAt(at + 1)}>Skip this one for now</button>}</> : <span>{mine.length ? 'All done. Thank you.' : 'You don’t own any items yet.'}</span>}</section>}
      {snap.director && <section className="col" style={{ gap: 8 }}><h2>How far everyone is</h2><div className="hbars">{snap.people.map((x) => { const all = snap.items.filter((i) => i.owner_id === x.id && i.active === 'yes'), n = all.filter((i) => snap.ratings.some((r) => r.root === i.root && r.person_id === x.id)).length; return all.length ? <div key={x.id}><span>{x.name}</span><span><i style={{ width: `${(n / all.length) * 100}%`, background: 'var(--accent)' }} /></span><strong>{n}/{all.length}</strong></div> : null; })}</div></section>}
      <Err>{A.error}</Err><BackToWords />
    </>
  );
}

// ---- Who is where ----
export function Levels(p: StepProps) {
  const { snap } = useSnap();
  const A = useAnswers(), word = useWords(), people = snap.workshop.cards.filter((c) => c.list === 'person'), [here, setHere] = useState(false);
  const ladder = <div className="ladder flat">{LEVELS.map((l, n) => <div key={l}><LevelTag level={String(n)} /><span className="small">{word(`level${n}`).text}</span></div>)}</div>;
  if (snap.workshop.state.part !== 'play') return <>{ladder}<PlayButton /></>;
  return (
    <>
      <details className="peek"><summary>What the levels mean</summary><div style={{ paddingTop: 10 }}>{ladder}</div></details>
      <WarmUp {...p} title="Where are they?" options={[...LEVELS]} />
      {snap.workshop.state.reveal === 'yes' && <Points />}
      {p.boss && <Private what="Now our own people" where={`The directors do this on their phones, so nobody’s name is up on the screen. ${people.filter((c) => c.level).length} of ${people.length} done.`} here={here} show={() => setHere(true)} />}
      {snap.director && (!p.boss || here) && <section className="col" style={{ gap: 8 }}><div><h2>Our own people</h2><span className="small muted">Only the directors see this part. Everyone else sees names.</span></div>{people.length ? <div className="list">{people.map((c) => <div className="item wraps" key={c.id}><strong className="grow">{c.text}</strong><span className="row" role="group" aria-label={`Level of ${c.text}`} style={{ gap: 6 }}>{LEVELS.map((l, n) => <button key={l} className="pill" aria-pressed={c.level === String(n)} disabled={A.busy} onClick={() => A.act(() => api('PATCH', `/workshop/cards/${c.id}`, { level: n }))}>{l}</button>)}</span></div>)}</div> : <Empty>Put some people on the list first.</Empty>}</section>}
      <Err>{A.error}</Err><BackToWords />
    </>
  );
}

export function Agreed({ boss }: StepProps) {
  const { snap } = useSnap();
  const A = useAnswers(), word = useWords(), { cards } = snap.workshop;
  const [said, setSaid] = useState(''), count = (...l: string[]) => cards.filter((c) => l.includes(c.list)).length;
  const same = (q: string) => { const asked = cards.filter((c) => A.of(c.id, q).length > 1); return { asked: asked.length, same: asked.filter((c) => new Set(A.of(c.id, q).map((a) => a.value)).size === 1).length }; };
  const rows = ([['Item, task or routine', same('what')], ['Kind of item', same('type')], ['How often', same('rhythm')], ['Which quarter', same('quarter')], ['Which role', same('role')]] as const).filter(([, s]) => s.asked);
  const mixed = new Map<string, number>();
  for (const q of ['what', 'type']) for (const c of cards) { const v = new Set(A.of(c.id, q).map((a) => a.value).filter(Boolean)); if (v.size > 1) v.forEach((w) => mixed.set(w, (mixed.get(w) || 0) + 1)); }
  const waiting = cards.filter((c) => (c.list === 'thing' || c.list === 'date') && !c.owner_id);
  return (
    <>
      <div className="stats">{([['Items', count('thing', 'date')], ['Tasks and routines', count('job')], ['Roles', count('role')], ['People', count('person')]] as const).map(([l, n]) => <div className="card" key={l}><strong className="big">{n}</strong><br /><span className="muted">{l}</span></div>)}</div>
      <Points big />
      <div className="two">
        <section className="card col"><h2>We all said the same thing the first time</h2>{rows.length ? <div className="hbars wide">{rows.map(([l, s]) => <div key={l}><span className="small">{l}</span><span><i style={{ width: `${(s.same / s.asked) * 100}%`, background: 'var(--accent)' }} /></span><strong>{s.same}/{s.asked}</strong></div>)}</div> : <span className="muted">This fills in when more than one person answers.</span>}</section>
        <section className="card col"><h2>Words to go over again</h2>{mixed.size ? <ul className="plan">{[...mixed].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w]) => <li key={w}><Icon name={word(TYPE_TERM[w]).icon} /><span><strong>{w}</strong><br /><span className="small muted">{word(TYPE_TERM[w]).text}</span></span></li>)}</ul> : <span className="muted">None. Everyone is speaking the same language.</span>}</section>
      </div>
      {waiting.length > 0 && <div className="note">Still without an owner, so they stay on the list: {waiting.map((c) => c.text).join(', ')}.</div>}
      <Err>{A.error}</Err>{said && <div className="note" role="status">{said}</div>}
      {boss && <div className="row"><button className="btn primary" disabled={A.busy} onClick={() => A.act(async () => { const r = await api('POST', '/workshop/apply'); setSaid(`In the app: ${r.items} new and ${r.updated} updated items, ${r.roles} new roles, ${r.tasks} tasks, ${r.routines} routines and ${r.people} people.`); await api('PUT', '/workshop/state', { status: 'done', finished_phase: 2 }); })}>Put it all in the app and finish</button></div>}
    </>
  );
}

/** On your own: the same questions the team answered, and then what the team agreed. */
export function Practice() {
  const { snap } = useSnap();
  const word = useWords(), cards = snap.workshop.cards.filter((c) => c.list === 'thing' && c.type);
  const [at, setAt] = useState(0), [pick, setPick] = useState(''), [right, setRight] = useState(0);
  const c = cards[at];
  return (
    <>
      <div className="head"><div><h1>Practice on your own</h1><span className="muted">{c ? `${at + 1} of ${cards.length}` : `${right} of ${cards.length} the same as the team`}</span></div><a className="btn quiet" href="#/workshop">Close</a></div>
      {c ? <><div className="wine"><h2 style={{ fontSize: 26 }}>{c.text}</h2></div><strong>What kind of item is it?</strong><div className="choices n5">{TYPES.map((t) => <button key={t} aria-pressed={pick === t} disabled={!!pick} onClick={() => { setPick(t); if (t === c.type) setRight(right + 1); }}><Icon name={word(TYPE_TERM[t]).icon} /><strong>{t}</strong><span className="small">{word(TYPE_TERM[t]).text}</span>{pick && t === c.type && <span className="names">The team’s answer</span>}</button>)}</div>
        {pick && <div className="row"><span>{pick === c.type ? 'Same as the team.' : `The team said ${c.type.toLowerCase()}. ${word(TYPE_TERM[c.type]).text}`}</span><button className="btn primary right" onClick={() => { setPick(''); setAt(at + 1); }}>Next</button></div>}</> : <Empty>That’s all of them. The full list of words is in <a href="#/definitions">Definitions</a>.</Empty>}
    </>
  );
}
