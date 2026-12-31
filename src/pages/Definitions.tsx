import { createContext, Fragment, useContext, useState, type ReactNode } from 'react';
import { TERMS, wording } from '../../server/terms';
import { api } from '../api';
import { useAction, useSnap } from '../App';
import { Icon } from '../icons';

/** The wording on screen: the Mosed's own where it has one, and a box to type in while a director is editing. Keys are those of wording(). */
const Words = createContext<{ text: (key: string) => string; editing: boolean; change: (key: string, text: string) => void }>({ text: (key) => wording(key)!.original, editing: false, change: () => {} });

function Box({ id }: { id: string }) {
  const { text, change } = useContext(Words);
  const { original, label } = wording(id)!;
  return (
    <span className="df-edit">
      <textarea aria-label={label[0].toUpperCase() + label.slice(1)} value={text(id)} maxLength={400} rows={Math.max(2, Math.ceil(text(id).length / 28))} onChange={(e) => change(id, e.target.value)} />
      {text(id) !== original && <button type="button" onClick={() => change(id, original)}>Original wording</button>}
    </span>
  );
}
function Def({ id, className = 'df-text' }: { id: string; className?: string }) {
  const { text, editing } = useContext(Words);
  return editing ? <Box id={id} /> : <p className={className}>{text(id)}</p>;
}
const Label = ({ children = 'Example' }: { children?: string }) => <span className="df-label">{children}</span>;
/** The example under a definition, always behind the same Example tag. `low` sets it at the foot of its card. */
function Eg({ id, low }: { id: string; low?: boolean }) {
  const { text, editing } = useContext(Words);
  const { snap } = useSnap();
  const own = id === 'mosed' ? snap.mosed.name : ''; // the best example of a Mosed is this one
  if (own) return <p className={`df-eg${low ? ' low' : ''}`}><Label />{own}</p>;
  if (!TERMS[id].example) return null;
  if (editing) return <div className={`df-eg${low ? ' low' : ''}`}><Label /><Box id={`${id}.example`} /></div>;
  return <p className={`df-eg${low ? ' low' : ''}`}><Label />{text(`${id}.example`)}</p>;
}

const Tile = ({ name, dark, style }: { name: string; dark?: boolean; style?: React.CSSProperties }) => <span className={`df-tile${dark ? ' dark' : ''}`} style={style}><Icon name={name} size={20} /></span>;
const Arrow = ({ label }: { label?: string }) => <div className="df-arrow">{label && <span>{label}</span>}<svg aria-hidden="true" width="32" height="14" viewBox="0 0 32 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 7h27M23 1.5L29 7l-6 5.5" /></svg></div>;

/** Icon beside the word and its definition. */
const Term = ({ id }: { id: string }) => <div className="df-term"><Tile name={TERMS[id].icon} /><div className="grow"><h3>{TERMS[id].name}</h3><Def id={id} /><Eg id={id} /></div></div>;
/** Icon above the word: one step of a longer flow. */
const Step = ({ id }: { id: string }) => <div className="df-step"><Tile name={TERMS[id].icon} /><h3>{TERMS[id].name}</h3><Def id={id} /><Eg id={id} low /></div>;
const Grid = ({ ids, two }: { ids: string[]; two?: boolean }) => <div className={`df-grid${two ? ' two' : ''}`}>{ids.map((id) => <Term key={id} id={id} />)}</div>;
/** Steps from left to right, joined by arrows. */
const Flow = ({ children }: { children: ReactNode[] }) => <div className="df-flow">{children.map((c, i) => <Fragment key={i}>{i > 0 && <Arrow />}{c}</Fragment>)}</div>;

function Card({ id, sub, rule, children, dark }: { id: string; sub?: string; rule?: string; children?: ReactNode; dark?: boolean }) {
  return (
    <div className="df-card">
      <div className="df-cardhead"><Tile name={TERMS[id].icon} dark={dark} /><div><h3>{TERMS[id].name}</h3>{sub && <span className="muted">{sub}</span>}</div></div>
      <Def id={id} className="df-lead" />
      {rule && <p className="df-rule">{rule}</p>}
      {children}
      <Eg id={id} low />
    </div>
  );
}
const Example = ({ title, who, rows }: { title?: string; who?: string; rows: Array<[text: string, tag?: string, who?: string]> }) => (
  <div className="df-example"><Label />{title && <span className="row"><strong>{title}</strong>{who && <strong className="right">{who}</strong>}</span>}
    {rows.map(([text, tag, name], i) => <span key={text} className={i === 0 ? 'hi' : ''}>{text}{tag && <span className={`tag ${tag}`}>{tag}</span>}{name && <strong className="right">{name}</strong>}</span>)}
  </div>
);
/** A meeting: the one thing that defines it, its question, and what the team leaves with. */
const Meeting = ({ id, when, defines, icon, asks, leaves }: { id: string; when: string; defines: string; icon: string; asks: string; leaves: Array<[what: string, detail: string]> }) => (
  <div className="df-card">
    <div className="df-cardhead"><Tile name={TERMS[id].icon} /><div><h3>{TERMS[id].name}</h3><span className="muted">{when}</span></div></div>
    <div className="df-defines"><Icon name={icon} size={26} /><span><small>What defines it</small><strong>{defines}</strong></span></div>
    <Def id={id} className="df-lead" />
    <div><h4>The question it asks</h4><p className="df-text">{asks}</p></div>
    <div><h4>What we leave with</h4><ol className="df-list">{leaves.map(([what, detail]) => <li key={what}><span><strong>{what}</strong>: {detail}</span></li>)}</ol></div>
    <Eg id={id} low />
  </div>
);
/** Curved lines from one column of a flow chart to the next. Each pair is [start, end] height in percent. */
const Fork = ({ lines }: { lines: Array<[from: number, to: number]> }) => (
  <div className="df-fork" aria-hidden="true">
    <svg className="lines" viewBox="0 0 100 100" preserveAspectRatio="none">{lines.map(([a, b]) => <path key={`${a}-${b}`} vectorEffect="non-scaling-stroke" d={`M0 ${a}C50 ${a} 45 ${b} 93 ${b}`} />)}</svg>
    {[...new Set(lines.map((l) => l[1]))].map((y) => <svg className="tip" key={y} viewBox="0 0 9 12" style={{ top: `${y}%` }}><path d="M2 1.5L7 6l-5 4.5" /></svg>)}
  </div>
);
/** What belongs to a task, to a routine, or to both. */
const Part = ({ id, of, both }: { id: string; of: string; both?: boolean }) => (
  <div className="cell"><div className="df-card df-term"><Tile name={TERMS[id].icon} /><div className="grow"><h3>{TERMS[id].name} <span className={`df-of${both ? ' both' : ''}`}>{of}</span></h3><Def id={id} /><Eg id={id} /></div></div></div>
);

const TYPES: Array<[id: string, color: string, tint: string]> = [
  ['project', '#8A4B0B', '#FDF0E1'], ['infrastructure', '#1F5468', '#E3EEF3'], ['product', '#5B2E9A', '#F1EAFB'], ['campaign', '#9C2257', '#FCE8F1'], ['system', '#3D4654', '#E9ECF1'],
];
/** The Mosed sets the real dates at each summit; these are where it starts from. */
const QUARTERS = [['Quarter 1', 'After Gimmel Tammuz', 'to after Tishrei'], ['Quarter 2', 'After Tishrei', 'to after Yud Shevat'], ['Quarter 3', 'After Yud Shevat', 'to after Pesach'], ['Quarter 4', 'After Pesach', 'to after Gimmel Tammuz']];
const LEVELS: Array<[id: string, color: string, back: string]> = [['level0', '#3D4654', '#E9ECF1'], ['level1', '#4A0F2B', '#FBE6EC'], ['level2', '#4A0F2B', '#F3C9D6'], ['level3', '#3A0B21', '#E39AB3'], ['level4', '#FFFFFF', '#9C3A62'], ['level5', '#FFFFFF', '#4A0F2B']];

const ZONES = [['aligned', 'Aligned', '#14613A', '#E3F3EA'], ['passionzone', 'Passion', '#8A4B0B', '#FDF0E1'], ['competencezone', 'Competence', '#5B2E9A', '#F1EAFB'], ['misaligned', 'Misaligned', '#8A2A1A', '#FBE7E3']];
const Scale = ({ from, to, color }: { from: string; to: string; color: string }) => <div className="df-scale" aria-hidden="true"><i style={{ background: `linear-gradient(90deg, #E9ECF1, ${color})` }} /><span>{from}</span><span>{to}</span></div>;

interface Section { id: string; title: string; lead: string; ids: string[]; shown: string[]; join: string; body: ReactNode; directorsOnly?: boolean }

/** ids = every word under the header. shown = the few a closed header displays, joined by an arrow, a dot or the signs in `join`. */
const SECTIONS: Section[] = [
  {
    id: 'responsible', title: 'Who is responsible', lead: 'From one responsibility, to a group of them, to the person who carries the groups.',
    ids: ['owner', 'role', 'position', 'department', 'superdirector', 'director', 'temporary'], shown: ['owner', 'role', 'position'], join: '>',
    body: <>
      <Flow>{[
        <Card key="o" id="owner" dark rule="Every project has an owner and every task has an owner. Nothing is ownerless."><Example rows={[['Pesach Seder', 'Project', 'Chaya'], ['Book the caterer', 'Task', 'Yossi']]} /></Card>,
        <Card key="r" id="role" dark rule="Take on the role and you own everything inside it."><Example title="Yom Tov meals" rows={[['Pesach Seder'], ['Rosh Hashanah dinner']]} /></Card>,
        <Card key="p" id="position" dark rule="A position belongs to a person. One person can hold several positions."><Example title="Program director" who="Chaya" rows={[['Yom Tov meals'], ['Women’s programs'], ['Newcomers']]} /></Card>,
      ]}</Flow>
      <Grid ids={['department', 'superdirector', 'director', 'temporary']} />
    </>,
  },
  {
    id: 'work', title: 'The work', lead: 'Everything we do is logged as one of five types.',
    ids: ['item', ...TYPES.map((x) => x[0])], shown: ['item', ...TYPES.map((x) => x[0])], join: '·',
    body: <div className="df-flow df-work">
      <div className="df-item"><Tile name="item" style={{ background: 'var(--accent-tag)' }} /><h3>Item</h3><Def id="item" /><Eg id="item" /></div>
      <Arrow />
      <div className="df-five">{TYPES.map(([id, color, tint]) => <div className="df-type" key={id}><Tile name={TERMS[id].icon} style={{ color, background: tint }} /><h3>{TERMS[id].name}</h3><Def id={id} /><Eg id={id} low /></div>)}</div>
    </div>,
  },
  {
    id: 'tasks', title: 'Tasks and routines', lead: 'A task is done once. A routine keeps coming back.',
    ids: ['task', 'routine', 'rolled', 'subtask', 'template', 'personal'], shown: ['task', 'routine', 'rolled', 'subtask', 'template'], join: '·',
    body: <>
      <div className="df-tasks">
        <div className="cell"><div className="df-item"><Tile name="item" style={{ background: 'var(--accent-tag)' }} /><h3>Project, or any item</h3><p className="df-text">The whole piece of work. It gets done through its tasks and its routines.</p></div></div>
        <Fork lines={[[50, 25], [50, 75]]} /><div className="df-down"><Arrow /></div>
        <div className="df-rows">
          <div className="cell"><div className="df-card df-term main"><Tile name="task" dark /><div className="grow"><h3>Task</h3><Def id="task" /><Eg id="task" /></div></div></div>
          <div className="cell"><div className="df-card df-term main"><Tile name="routine" dark /><div className="grow"><h3>Routine</h3><Def id="routine" /><div className="df-rhythm"><Label /><dl><div><dt>Every week</dt><dd>Set up for kiddush</dd></div><div><dt>Every month</dt><dd>Send the newsletter</dd></div><div><dt>Every year</dt><dd>Order the matzah</dd></div></dl></div></div></div></div>
        </div>
        <Fork lines={[[25, 16.67], [25, 50], [75, 50], [75, 83.33]]} /><div className="df-down"><Arrow /></div>
        <div className="df-rows"><Part id="rolled" of="A task only" /><Part id="subtask" of="A task or a routine" both /><Part id="template" of="A routine only" /></div>
      </div>
      <Grid ids={['personal']} two />
    </>,
  },
  {
    id: 'meetings', title: 'The three meetings', lead: 'The summit sets the dates, the quarterly meeting pivots, and the weekly meeting tracks.',
    ids: ['summit', 'quarterly', 'weekly', 'tracking', 'pivot', 'issue', 'debrief'], shown: ['summit', 'quarterly', 'weekly'], join: '>',
    body: <>
      <div className="df-flow">
        <Meeting id="summit" when="Full day, every summer" defines="Dates" icon="one" asks="What are we doing, and when?" leaves={[['Vision and mission', 'read again and sharpened'], ['10-year plan', 'what the community needs'], ['3-year plan', 'what is now within reach'], ['Calendar', 'everything we are doing this year, with its date']]} />
        <Arrow label="sets the dates" />
        <Meeting id="quarterly" when="2 hours, every quarter" defines="Pivoting" icon="pivot" asks="What do we change, and what number are we going for?" leaves={[['Tracking', 'how last quarter’s goals came out'], ['Issues solved', 'from the top of the list'], ['The pivot', 'what we push, change or stop'], ['Goals set', 'an actual number for each one'], ['Tasks set', 'the first steps toward each goal']]} />
        <Arrow label="sets the goals" />
        <Meeting id="weekly" when="1 hour, every week" defines="Tracking" icon="track" asks="Are we on track or off track?" leaves={[['Tracking', 'every project marked on or off track'], ['Issues solved', 'from the top of the list'], ['Tasks set', 'each with an owner, for this week']]} />
      </div>
      <Grid ids={['tracking', 'pivot', 'issue', 'debrief']} two />
    </>,
  },
  {
    id: 'going', title: 'Where we are going', lead: 'How a dream becomes something we do this quarter.',
    ids: ['vision', 'mission', 'values', 'dream', 'plan10', 'plan3', 'plan1', 'goal'], shown: ['dream', 'plan10', 'plan3', 'plan1', 'goal'], join: '>',
    body: <><Grid ids={['vision', 'mission', 'values']} /><Flow>{['dream', 'plan10', 'plan3', 'plan1', 'goal'].map((id) => <Step key={id} id={id} />)}</Flow></>,
  },
  {
    id: 'year', title: 'The year and its goals', lead: 'From how often, to when, to whether we are on course.',
    ids: ['rhythm', 'keydate', 'quarter', 'planning', 'ontrack', 'offtrack', 'priority', 'active', 'inactive'], shown: ['rhythm', 'keydate', 'quarter', 'planning', 'ontrack'], join: '>',
    body: <>
      <Flow>{['rhythm', 'keydate', 'quarter', 'planning'].map((id) => <Step key={id} id={id} />)}</Flow>
      <div className="df-quarters"><span className="row"><Label>Suggested quarters</Label><span className="small muted">The exact dates are set each year at the annual summit.</span></span>
        <Flow>{QUARTERS.map(([name, from, to]) => <div className="df-quarter" key={name}><h3>{name}</h3><span>{from}<br />{to}</span></div>)}</Flow>
      </div>
      <Grid ids={['ontrack', 'offtrack']} two />
      <Grid ids={['priority', 'active', 'inactive']} />
    </>,
  },
  {
    id: 'alignment', title: 'Alignment', lead: 'How well the work fits the one who does it.',
    ids: ['passion', 'competence', 'alignment', 'aligned', 'passionzone', 'competencezone', 'misaligned'], shown: ['passion', 'competence', 'alignment'], join: '+=',
    body: <>
      <div className="df-flow"><Card id="passion" sub="0 to 50"><Scale from="Draining" to="Empowering" color="#C2410C" /></Card><div className="df-sign">+</div><Card id="competence" sub="0 to 50"><Scale from="Not my strength" to="I’m great at it" color="#5B2E9A" /></Card><div className="df-sign">=</div><Card id="alignment" sub="0 to 100" /></div>
      <div className="df-four">{ZONES.map(([id, name, color, background]) => <div key={id}><span className="tag" style={{ color, background }}>{name}</span><Def id={id} /><Eg id={id} /></div>)}</div>
    </>,
  },
  {
    id: 'community', title: 'Community advancement', lead: 'How we follow each person’s growth.', directorsOnly: true,
    ids: ['touch', 'kamus', 'eichus', 'level0', 'level1', 'level2', 'level3', 'level4', 'level5'], shown: ['touch', 'kamus', 'eichus'], join: '>',
    body: <>
      <div className="df-flow"><Card id="touch" sub="One point each" /><Arrow label="add up to" /><Card id="kamus" sub="Quantity" /><Arrow label="leads to" /><Card id="eichus" sub="Quality" /></div>
      <div className="df-five six">{LEVELS.map(([id, color, back], i) => <div className="df-level" key={id}><h3 style={{ color, background: back }}>{TERMS[id].name} ({i})</h3><Def id={id} /><Eg id={id} low /></div>)}</div>
    </>,
  },
  {
    id: 'mosed', title: 'The Mosed', lead: 'The house itself, and where it keeps what it builds.',
    ids: ['mosed', 'mos', 'missiondoc', 'library', 'shelf'], shown: ['mosed', 'mos', 'missiondoc', 'library', 'shelf'], join: '·',
    body: <div className="df-five plain">{['mosed', 'mos', 'missiondoc', 'library', 'shelf'].map((id) => <Step key={id} id={id} />)}</div>,
  },
];

function Summary({ shown, join }: Pick<Section, 'shown' | 'join'>) {
  return (
    <span className="df-sum">
      {shown.map((id, i) => (
        <Fragment key={id}>
          {i > 0 && (join === '>' ? <svg aria-hidden="true" width="16" height="10" viewBox="0 0 16 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M1 5h13M10.5 1.5L14 5l-3.5 3.5" /></svg> : <i aria-hidden="true">{join.length > 1 ? join[i - 1] : join}</i>)}
          <span className="df-chip"><span><Icon name={TERMS[id].icon} size={16} /></span><b>{TERMS[id].name}</b></span>
        </Fragment>
      ))}
    </span>
  );
}

export function Definitions() {
  const { snap, reload } = useSnap();
  const [open, setOpen] = useState<Record<string, boolean>>({ responsible: true });
  const [find, setFind] = useState('');
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const { busy, error, run } = useAction();
  const sections = SECTIONS.filter((s) => !s.directorsOnly || snap.director);
  const kept = (key: string) => snap.definitions[key] || wording(key)!.original;
  const text = (key: string) => draft?.[key] ?? kept(key);
  const allOpen = sections.every((s) => open[s.id]);
  const openAll = (on: boolean) => setOpen(Object.fromEntries(sections.map((s) => [s.id, on])));
  const save = () => run(async () => {
    const texts = Object.fromEntries(Object.entries(draft || {}).filter(([id, v]) => v.trim() !== kept(id)));
    if (Object.keys(texts).length) { await api('PUT', '/definitions', { texts }); await reload(); }
    setDraft(null);
  });
  const q = find.trim().toLowerCase();
  const hits = q ? sections.flatMap((s) => s.ids.map((id) => ({ id, section: s.title }))).filter(({ id }) => TERMS[id].name.toLowerCase().includes(q) || text(id).toLowerCase().includes(q) || (!!TERMS[id].example && text(`${id}.example`).toLowerCase().includes(q)))
    .sort((a, b) => Number(TERMS[b.id].name.toLowerCase().includes(q)) - Number(TERMS[a.id].name.toLowerCase().includes(q))) : [];

  return (
    <Words.Provider value={{ text, editing: !!draft, change: (id, v) => setDraft({ ...draft, [id]: v }) }}>
      <div className="head">
        <h1>Board of Definitions</h1>
        <div className="row">
          {!draft && <input className="input" type="search" placeholder="Find a word" aria-label="Find a word" value={find} onChange={(e) => setFind(e.target.value)} style={{ width: 180 }} />}
          {!q && <button className="btn quiet" onClick={() => openAll(!allOpen)}>{allOpen ? 'Close all' : 'Open all'}</button>}
          {snap.director && !draft && <button className="btn" onClick={() => { setFind(''); openAll(true); setDraft({}); }}>Edit</button>}
          {draft && <><button className="btn quiet" onClick={() => setDraft(null)}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>Save changes</button></>}
        </div>
      </div>
      {error && <div className="err" role="alert">{error}</div>}
      <p className="df-why">The heart of an operating system is its definitions: once the whole team defines each thing the same way, according to its nature, how we run it is only the second step.</p>
      {q ? (
        <div className="card df-hits" aria-live="polite">
          {hits.map(({ id, section }) => <div key={id} className="df-term"><Tile name={TERMS[id].icon} /><div className="grow"><h3>{TERMS[id].name} <span className="small muted">{section}</span></h3><Def id={id} /><Eg id={id} /></div></div>)}
          {!hits.length && <span className="muted">No word matches “{find.trim()}”.</span>}
        </div>
      ) : (
        <div className="defs">
          {sections.map((s) => (
            <section className="df-sec" key={s.id}>
              <h2><button type="button" className="df-head" aria-expanded={!!open[s.id]} onClick={() => setOpen({ ...open, [s.id]: !open[s.id] })}>
                <svg className="df-turn" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
                <span className="df-title">{s.title}{s.directorsOnly && <span className="tag" style={{ color: 'var(--none)', background: 'var(--none-bg)' }}>Directors only</span>}</span>
                {!open[s.id] && <Summary shown={s.shown} join={s.join} />}
                <span className="df-count">{s.ids.length} words</span>
              </button></h2>
              {open[s.id] && <div className="df-body"><p className="muted" style={{ margin: 0 }}>{s.lead}</p>{s.body}</div>}
            </section>
          ))}
        </div>
      )}
    </Words.Provider>
  );
}
