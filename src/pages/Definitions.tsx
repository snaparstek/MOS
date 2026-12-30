import { createContext, Fragment, useContext, useState, type ReactNode } from 'react';
import { TERMS } from '../../server/terms';
import { api } from '../api';
import { useAction, useSnap } from '../App';
import { Icon } from '../icons';

/** The wording on screen: the Mosed's own where it has one, and a box to type in while a director is editing. */
const Words = createContext<{ text: (id: string) => string; editing: boolean; change: (id: string, text: string) => void }>({ text: (id) => TERMS[id].text, editing: false, change: () => {} });

function Def({ id, className = 'df-text' }: { id: string; className?: string }) {
  const { text, editing, change } = useContext(Words);
  if (!editing) return <p className={className}>{text(id)}</p>;
  return (
    <span className="df-edit">
      <textarea aria-label={`Definition of ${TERMS[id].name}`} value={text(id)} maxLength={400} rows={Math.max(3, Math.ceil(text(id).length / 28))} onChange={(e) => change(id, e.target.value)} />
      {text(id) !== TERMS[id].text && <button type="button" onClick={() => change(id, TERMS[id].text)}>Original wording</button>}
    </span>
  );
}

const Tile = ({ name, dark, style }: { name: string; dark?: boolean; style?: React.CSSProperties }) => <span className={`df-tile${dark ? ' dark' : ''}`} style={style}><Icon name={name} size={20} /></span>;
const Arrow = ({ label }: { label?: string }) => <div className="df-arrow">{label && <span>{label}</span>}<svg aria-hidden="true" width="32" height="14" viewBox="0 0 32 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 7h27M23 1.5L29 7l-6 5.5" /></svg></div>;

/** Icon beside the word and its definition. */
const Term = ({ id }: { id: string }) => <div className="df-term"><Tile name={TERMS[id].icon} /><div className="grow"><h3>{TERMS[id].name}</h3><Def id={id} /></div></div>;
/** Icon above the word: one step of a longer flow. */
const Step = ({ id }: { id: string }) => <div className="df-step"><Tile name={TERMS[id].icon} /><h3>{TERMS[id].name}</h3><Def id={id} /></div>;
const Grid = ({ ids }: { ids: string[] }) => <div className="df-grid">{ids.map((id) => <Term key={id} id={id} />)}</div>;
/** Steps from left to right, joined by arrows. */
const Flow = ({ children }: { children: ReactNode[] }) => <div className="df-flow">{children.map((c, i) => <Fragment key={i}>{i > 0 && <Arrow />}{c}</Fragment>)}</div>;

function Card({ id, sub, rule, children, dark }: { id: string; sub?: string; rule?: string; children?: ReactNode; dark?: boolean }) {
  return (
    <div className="df-card">
      <div className="df-cardhead"><Tile name={TERMS[id].icon} dark={dark} /><div><h3>{TERMS[id].name}</h3>{sub && <span className="muted">{sub}</span>}</div></div>
      <Def id={id} className="df-lead" />
      {rule && <p className="df-rule">{rule}</p>}
      {children && <div className="df-foot">{children}</div>}
    </div>
  );
}
const Example = ({ title, who, rows }: { title?: string; who?: string; rows: Array<[text: string, tag?: string, who?: string]> }) => (
  <div className="df-example"><span className="small muted">For example</span>{title && <span className="row"><strong>{title}</strong>{who && <strong className="right">{who}</strong>}</span>}
    {rows.map(([text, tag, name], i) => <span key={text} className={i === 0 ? 'hi' : ''}>{text}{tag && <span className={`tag ${tag}`}>{tag}</span>}{name && <strong className="right">{name}</strong>}</span>)}
  </div>
);
const Meeting = ({ id, when, happens, asks, leaves }: { id: string; when: string; happens: string; asks: string; leaves: string }) => (
  <Card id={id} sub={when}><dl>{[['What happens', happens], ['The question it asks', asks], ['What we leave with', leaves]].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></Card>
);

const TYPES: Array<[id: string, color: string, tint: string, example: string]> = [
  ['project', '#8A4B0B', '#FDF0E1', 'Purim party'], ['infrastructure', '#1F5468', '#E3EEF3', 'New website'], ['product', '#5B2E9A', '#F1EAFB', 'Welcome packet'],
  ['campaign', '#9C2257', '#FCE8F1', 'School enrollment'], ['system', '#3D4654', '#E9ECF1', 'Welcoming a new family'],
];
const LEVELS: Array<[id: string, color: string, back: string]> = [['level1', '#4A0F2B', '#FBE6EC'], ['level2', '#4A0F2B', '#F3C9D6'], ['level3', '#3A0B21', '#E39AB3'], ['level4', '#FFFFFF', '#9C3A62'], ['level5', '#FFFFFF', '#4A0F2B']];

interface Section { id: string; title: string; lead: string; ids: string[]; shown: string[]; join: string; body: ReactNode; directorsOnly?: boolean }

/** ids = every word under the header. shown = the few a closed header displays, joined by an arrow, a dot or the signs in `join`. */
const SECTIONS: Section[] = [
  {
    id: 'responsible', title: 'Who is responsible', lead: 'From one responsibility, to a group of them, to the person who carries the groups.',
    ids: ['owner', 'role', 'position', 'department', 'director', 'temporary'], shown: ['owner', 'role', 'position'], join: '>',
    body: <>
      <Flow>{[
        <Card key="o" id="owner" dark rule="Every project has an owner and every task has an owner. Nothing is ownerless."><Example rows={[['Pesach Seder', 'Project', 'Chaya'], ['Book the caterer', 'Task', 'Yossi']]} /></Card>,
        <Card key="r" id="role" dark rule="Take on the role and you own everything inside it."><Example title="Yom Tov meals" rows={[['Pesach Seder'], ['Rosh Hashanah dinner']]} /></Card>,
        <Card key="p" id="position" dark rule="A position belongs to a person. One person can hold several positions."><Example title="Program director" who="Chaya" rows={[['Yom Tov meals'], ['Women’s programs'], ['Newcomers']]} /></Card>,
      ]}</Flow>
      <Grid ids={['department', 'director', 'temporary']} />
    </>,
  },
  {
    id: 'work', title: 'The work', lead: 'Everything we do is logged as one of five types.',
    ids: ['item', ...TYPES.map((x) => x[0])], shown: ['item', ...TYPES.map((x) => x[0])], join: '·',
    body: <div className="df-flow df-work">
      <div className="df-item"><Tile name="item" style={{ background: 'var(--accent-tag)' }} /><h3>Item</h3><Def id="item" /></div>
      <Arrow />
      <div className="df-five">{TYPES.map(([id, color, tint, example]) => <div className="df-type" key={id}><Tile name={TERMS[id].icon} style={{ color, background: tint }} /><h3>{TERMS[id].name}</h3><Def id={id} /><span className="small muted">{example}</span></div>)}</div>
    </div>,
  },
  {
    id: 'tasks', title: 'Tasks and routines', lead: 'How a project actually gets done.',
    ids: ['routine', 'task', 'subtask', 'template', 'rolled', 'personal'], shown: ['routine', 'task', 'subtask', 'template'], join: '·',
    body: <>
      <div className="df-tasks">
        <div className="df-card a"><Tile name="project" /><h3>Project, or any item</h3><p className="df-text">The whole piece of work. It gets done through its routines and its tasks.</p></div>
        <div className="b"><Arrow /></div>
        <div className="df-card c"><Term id="routine" /></div>
        <div className="d"><Arrow /></div>
        <dl className="df-rhythm e"><div><dt>Every week</dt><dd>Set up for kiddush</dd></div><div><dt>Every month</dt><dd>Send the newsletter</dd></div><div><dt>Every year</dt><dd>Order the matzah</dd></div></dl>
        <div className="df-card f"><Term id="task" /></div>
        <div className="g"><Arrow /></div>
        <div className="df-card h"><Term id="subtask" /></div>
      </div>
      <Grid ids={['template', 'rolled', 'personal']} />
    </>,
  },
  {
    id: 'meetings', title: 'The three meetings', lead: 'Each meeting sets up the next one.',
    ids: ['summit', 'quarterly', 'weekly', 'tracking', 'issue', 'debrief'], shown: ['summit', 'quarterly', 'weekly'], join: '>',
    body: <>
      <div className="df-flow">
        <Meeting id="summit" when="Full day, every summer" happens="The team talks through the plans, the dream board, the community and who is doing what." asks="What stays, what goes, and what is next?" leaves="The plans, the calendar for the year, and who holds which roles." />
        <Arrow label="sets the year" />
        <Meeting id="quarterly" when="2 hours, every quarter" happens="The team reviews every project, works through the issues, then plans the next big events." asks="What has to be true by the end of this quarter?" leaves="Each project’s owner and goal, and the priorities for the quarter." />
        <Arrow label="sets the goals" />
        <Meeting id="weekly" when="1 hour, every week" happens="Tracking first, then the task board, then issues. Everyone ends by choosing their tasks." asks="Are we on track or off track?" leaves="Each person’s tasks for the week." />
      </div>
      <Grid ids={['tracking', 'issue', 'debrief']} />
    </>,
  },
  {
    id: 'going', title: 'Where we are going', lead: 'How a dream becomes something we do this quarter.',
    ids: ['vision', 'mission', 'values', 'dream', 'plan10', 'plan3', 'plan1', 'goal'], shown: ['dream', 'plan10', 'plan3', 'plan1', 'goal'], join: '>',
    body: <><Grid ids={['vision', 'mission', 'values']} /><Flow>{['dream', 'plan10', 'plan3', 'plan1', 'goal'].map((id) => <Step key={id} id={id} />)}</Flow></>,
  },
  {
    id: 'year', title: 'The year and its goals', lead: 'From how often, to when, to whether we are on course.',
    ids: ['cadence', 'keydate', 'quarter', 'planning', 'ontrack', 'offtrack', 'priority', 'active', 'inactive'], shown: ['cadence', 'keydate', 'quarter', 'planning', 'ontrack'], join: '>',
    body: <>
      <Flow>{[...['cadence', 'keydate', 'quarter', 'planning'].map((id) => <Step key={id} id={id} />), <div className="df-step wide" key="track"><Term id="ontrack" /><Term id="offtrack" /></div>]}</Flow>
      <Grid ids={['priority', 'active', 'inactive']} />
    </>,
  },
  {
    id: 'alignment', title: 'Alignment', lead: 'How well the work fits the one who does it.',
    ids: ['passion', 'competence', 'alignment', 'aligned', 'misaligned'], shown: ['passion', 'competence', 'alignment'], join: '+=',
    body: <>
      <div className="df-flow"><Card id="passion" sub="0 to 50" /><div className="df-sign">+</div><Card id="competence" sub="0 to 50" /><div className="df-sign">=</div><Card id="alignment" sub="0 to 100" /></div>
      <div className="df-four">
        <div><span className="tag" style={{ color: '#14613A', background: '#E3F3EA' }}>Aligned</span><Def id="aligned" /></div>
        <div><span className="tag" style={{ color: '#8A4B0B', background: '#FDF0E1' }}>Passion</span><p className="df-text">High passion, low competence</p></div>
        <div><span className="tag" style={{ color: '#5B2E9A', background: '#F1EAFB' }}>Competence</span><p className="df-text">High competence, low passion</p></div>
        <div><span className="tag" style={{ color: '#8A2A1A', background: '#FBE7E3' }}>Misaligned</span><Def id="misaligned" /></div>
      </div>
    </>,
  },
  {
    id: 'community', title: 'Community advancement', lead: 'How we follow each person’s growth.', directorsOnly: true,
    ids: ['touch', 'kamus', 'eichus', 'level1', 'level2', 'level3', 'level4', 'level5'], shown: ['touch', 'kamus', 'eichus'], join: '>',
    body: <>
      <div className="df-flow"><Card id="touch" sub="One point each" /><Arrow label="add up to" /><Card id="kamus" sub="Quantity" /><Arrow label="leads to" /><Card id="eichus" sub="Quality" /></div>
      <div className="df-five">{LEVELS.map(([id, color, back], i) => <div className="df-level" key={id}><h3 style={{ color, background: back }}>{TERMS[id].name} ({i + 1})</h3><Def id={id} /></div>)}</div>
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
  const kept = (id: string) => snap.definitions[id] || TERMS[id].text;
  const text = (id: string) => draft?.[id] ?? kept(id);
  const allOpen = sections.every((s) => open[s.id]);
  const openAll = (on: boolean) => setOpen(Object.fromEntries(sections.map((s) => [s.id, on])));
  const save = () => run(async () => {
    const texts = Object.fromEntries(Object.entries(draft || {}).filter(([id, v]) => v.trim() !== kept(id)));
    if (Object.keys(texts).length) { await api('PUT', '/definitions', { texts }); await reload(); }
    setDraft(null);
  });
  const q = find.trim().toLowerCase();
  const hits = q ? sections.flatMap((s) => s.ids.map((id) => ({ id, section: s.title }))).filter(({ id }) => TERMS[id].name.toLowerCase().includes(q) || text(id).toLowerCase().includes(q))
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
          {hits.map(({ id, section }) => <div key={id} className="df-term"><Tile name={TERMS[id].icon} /><div className="grow"><h3>{TERMS[id].name} <span className="small muted">{section}</span></h3><Def id={id} /></div></div>)}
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
