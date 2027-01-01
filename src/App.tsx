import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, type Snapshot, type Status } from './api';
import { accentVars, Logo, MOS_COLOR, MosMark } from './brand';
import { Alignment, Hiring } from './pages/Alignment';
import { Board } from './pages/Board';
import { Community } from './pages/Community';
import { Dashboard } from './pages/Dashboard';
import { Definitions } from './pages/Definitions';
import { Dreams } from './pages/Dreams';
import { Meeting, Meetings } from './pages/Meeting';
import { People } from './pages/People';
import { Settings } from './pages/Settings';
import { Structures } from './pages/Structures';
import { Systems } from './pages/Systems';
import { Issues, Tasks } from './pages/Tasks';
import { Vision } from './pages/Vision';
import { Workshop } from './pages/Workshop';
import { withMine } from './overlay';
import { Year } from './pages/Year';

interface Ctx { snap: Snapshot; reload: () => Promise<void>; redraw: () => void }
const SnapCtx = createContext<Ctx | null>(null);
export const useSnap = () => useContext(SnapCtx)!;

function useHash() {
  const [hash, setHash] = useState(location.hash.replace(/^#/, '') || '/board');
  useEffect(() => {
    const on = () => setHash(location.hash.replace(/^#/, '') || '/board');
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return hash;
}

/** Changes go out one after the other, in the order they were made. */
let line: Promise<unknown> = Promise.resolve();

/** Runs an action, shows its error, and tells the caller when it is busy.
 *  `save` is for a field that saves as you leave it: nothing is greyed out meanwhile, so the click that left the field still counts. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = useCallback(async (fn: () => Promise<unknown>, quiet: boolean) => {
    if (!quiet) setBusy(true);
    setError('');
    const mine = line.then(fn);
    line = mine.catch(() => {});
    try { await mine; return true; } catch (e) { setError(e instanceof Error ? e.message : String(e)); return false; } finally { if (!quiet) setBusy(false); }
  }, []);
  const run = useCallback((fn: () => Promise<unknown>) => go(fn, false), [go]), save = useCallback((fn: () => Promise<unknown>) => go(fn, true), [go]);
  return { busy, error, run, save, setError };
}

export function PinField({ value, onChange, label, isNew, id = 'pin' }: { value: string; onChange: (v: string) => void; label: string; isNew?: boolean; id?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field"><span><label htmlFor={id}>{label}</label></span>
      <span className="pin">
        <input id={id} type={show ? 'text' : 'password'} inputMode="numeric" autoComplete="off" pattern="\d{4,8}" title="4 to 8 digits" maxLength={8} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} aria-describedby={isNew ? `${id}-hint` : undefined} required />
        <button type="button" aria-label={show ? 'Hide PIN' : 'Show PIN'} onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
      </span>
      {isNew && <span className="hint" id={`${id}-hint`}>4 to 8 digits. You’ll use it to sign in.</span>}
    </div>
  );
}

const DRAFT = 'mos-setup';
function readDraft(): object {
  try { return JSON.parse(sessionStorage.getItem(DRAFT) || '{}'); } catch { return {}; }
}

/** The first screen of a new Mosed. Only the name and a PIN are asked for here: the workshop does the rest. */
function Setup({ token, onDone }: { token: string; onDone: () => void }) {
  const [f, setF] = useState(() => ({ mosedName: '', name: '', ...readDraft(), pin: '' }));
  const [code, setCode] = useState(token);
  const [askCode, setAskCode] = useState(!token);
  const { busy, error, run } = useAction();
  useEffect(() => { if (token) setCode(token); }, [token]);
  // What is typed here survives a refresh in this tab. The PIN is never kept.
  useEffect(() => { try { sessionStorage.setItem(DRAFT, JSON.stringify({ mosedName: f.mosedName, name: f.name })); } catch { /* private window */ } }, [f]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      try { await api('POST', '/bootstrap', { ...f, token: code, starterSet: false }); } catch (x) { if ((x as { status?: number }).status === 403) setAskCode(true); throw x; }
      try { sessionStorage.removeItem(DRAFT); } catch { /* private window */ }
      location.hash = '/workshop'; onDone();
    });
  };
  return (
    <div className="center">
      <form className="card" style={{ gap: 18 }} onSubmit={submit}>
        <MosMark size={48} />
        <div><h1>Set up your Mosed</h1><p className="muted" style={{ margin: '4px 0 0' }}>Start with these three. The rest is filled in with your team, in the workshop that opens next.</p></div>
        <label className="field"><span>Name of your Mosed</span><input value={f.mosedName} onChange={(e) => setF({ ...f, mosedName: e.target.value })} autoComplete="organization" required /></label>
        <label className="field"><span>Your name</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" required /></label>
        <PinField label="Create a PIN" isNew value={f.pin} onChange={(pin) => setF({ ...f, pin })} />
        {askCode && <label className="field"><span>Setup code</span><input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} required /><span className="hint">It’s in your Mosed’s Google Sheet, on the tab named Mosed. You can paste the whole link.</span></label>}
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn primary" style={{ minHeight: 46, fontSize: 15 }} disabled={busy}>{busy ? 'Setting up…' : 'Continue'}</button>
      </form>
    </div>
  );
}

function Join({ token, status, onDone }: { token: string; status: Status; onDone: () => void }) {
  const [pin, setPin] = useState('');
  const { busy, error, run } = useAction();
  const submit = (e: FormEvent) => { e.preventDefault(); run(async () => { await api('POST', '/join', { token, pin }); location.hash = '/board'; onDone(); }); };
  return (
    <div className="center">
      <form className="card" onSubmit={submit}>
        <Logo src={status.mosed.logo} size={64} />
        <div><h1>Welcome to {status.mosed.name || 'MOS'}</h1><p className="muted" style={{ margin: '4px 0 0' }}>Create a PIN to get started. We’ll remember you on this device.</p></div>
        <PinField label="Create a PIN" isNew value={pin} onChange={setPin} />
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn primary" disabled={busy}>Continue</button>
      </form>
    </div>
  );
}

function SignIn({ status, onDone }: { status: Status; onDone: () => void }) {
  const [pin, setPin] = useState('');
  const { busy, error, run } = useAction();
  if (!status.rememberedName) {
    return <div className="center"><div className="card"><Logo src={status.mosed.logo} size={64} /><h1>{status.mosed.name || 'MOS'}</h1><p style={{ margin: 0 }}>To sign in on this device, ask a director for a sign-in link and open it here.</p></div></div>;
  }
  const submit = (e: FormEvent) => { e.preventDefault(); run(async () => { await api('POST', '/login', { pin }); onDone(); }).then((ok) => { if (!ok) setPin(''); }); };
  return (
    <div className="center">
      <form className="card" onSubmit={submit}>
        <Logo src={status.mosed.logo} size={64} />
        <div><h1>Hello, {status.rememberedName}</h1><p className="muted" style={{ margin: '4px 0 0' }}>{status.mosed.name}</p></div>
        <PinField label="PIN" value={pin} onChange={setPin} />
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn primary" disabled={busy}>Sign in</button>
        <button type="button" className="btn quiet" onClick={() => run(async () => { await api('POST', '/logout', { forget: true }); onDone(); })}>Not {status.rememberedName}?</button>
      </form>
    </div>
  );
}

type Page = [path: string, label: string, who?: 'director' | 'super'];
const PAGES: Array<[group: string, pages: Page[]]> = [
  ['', [['/board', 'My board'], ['/meetings', 'Meetings'], ['/tasks', 'Tasks'], ['/issues', 'Issues']]],
  ['Our work', [['/dashboard', 'Dashboard'], ['/year', 'Year'], ['/vision', 'Vision and plans'], ['/dreams', 'Dream board']]],
  ['Our people', [['/community', 'Community advancement'], ['/structures', 'Visual structures'], ['/people', 'People and roles'], ['/alignment', 'Alignment']]],
  ['How we work', [['/definitions', 'Definitions'], ['/systems', 'Systems library'], ['/workshop', 'Workshop'], ['/settings', 'Settings', 'director']]],
];
const ON_PHONE = ['/board', '/meetings', '/tasks', '/dashboard'];
const HOME: Record<string, string> = { '/meeting': '/meetings', '/hiring': '/alignment', '/registry': '/dashboard' };

function Shell({ hash, children }: { hash: string; children: ReactNode }) {
  const { snap, reload } = useSnap();
  const [more, setMore] = useState(false);
  useEffect(() => { setMore(false); scrollTo(0, 0); }, [hash]);
  const at = '/' + hash.split('/')[1], current = HOME[at] || at, may = (p: Page) => !p[2] || (p[2] === 'super' ? snap.super_director : snap.director);
  const link = ([path, label]: Page, cls = 'link') => <a key={path} className={cls} href={`#${path}`} aria-current={current === path ? 'page' : undefined}>{label}</a>;
  const role = snap.super_director ? ' · Super director' : snap.director ? ' · Director' : '';
  const out = async () => { await api('POST', '/logout', {}); await reload(); };
  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <div className="brand">
          <Logo src={snap.mosed.logo} />
          <span><strong>{snap.mosed.name}</strong><br /><span className="small muted">MOS</span></span>
        </div>
        {PAGES.map(([group, pages]) => <div className="navgroup" key={group}>{group && <span className="small muted">{group}</span>}{pages.filter(may).map((p) => link(p))}</div>)}
        <div className="navfoot" style={{ marginTop: 'auto', padding: '12px 10px 0' }}>
          <div className="small muted">{snap.me.name}{role}</div>
          <button className="btn quiet" style={{ marginTop: 8, width: '100%' }} onClick={out}>Sign out</button>
        </div>
        <div className="navphone">{PAGES.flatMap((g) => g[1]).filter((p) => ON_PHONE.includes(p[0])).map((p) => link(p))}<button className="link" aria-expanded={more} aria-current={!ON_PHONE.includes(current) ? 'page' : undefined} onClick={() => setMore(!more)}>More</button></div>
      </nav>
      {more && <div className="moremenu" role="dialog" aria-label="All pages"><div className="row"><h2 className="grow">{snap.mosed.name}</h2><button className="btn quiet" onClick={() => setMore(false)}>Close</button></div>{PAGES.map(([group, pages]) => <div key={group}>{group && <span className="small muted">{group}</span>}{pages.filter(may).map((p) => link(p))}</div>)}<div className="row small muted"><span className="grow">{snap.me.name}{role}</span><button className="btn quiet" onClick={out}>Sign out</button></div></div>}
      <main className="main">{children}</main>
    </div>
  );
}

function unescapeCode(s: string) {
  try { return decodeURIComponent(s).trim(); } catch { return s.trim(); }
}

const PAGE: Record<string, (arg: string | undefined, snap: Snapshot) => ReactNode> = {
  dashboard: () => <Dashboard />, registry: () => <Dashboard />, year: () => <Year />, vision: () => <Vision />, dreams: () => <Dreams />,
  meetings: () => <Meetings />, meeting: (id) => <Meeting key={id} id={id || ''} />, tasks: () => <Tasks />, issues: () => <Issues />,
  community: () => <Community />, structures: () => <Structures />, people: () => <People />, alignment: () => <Alignment />, hiring: () => <Hiring />,
  definitions: () => <Definitions />, systems: () => <Systems />, workshop: (part) => <Workshop key={part} part={part} />,
  settings: (_, snap) => (snap.director ? <Settings /> : <Board />),
};

export function App() {
  const hash = useHash();
  const [status, setStatus] = useState<Status | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      const s = await api<Status>('GET', '/status');
      if (s.signedIn) setSnap(withMine(await api<Snapshot>('GET', '/snapshot?fresh=1')));
      setStatus(s);
      if (!s.signedIn) setSnap(null);
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, []);
  const redraw = useCallback(() => setSnap((s) => s && withMine(s)), []);
  useEffect(() => { reload(); }, [reload]);
  // In a meeting or the workshop every screen follows along. Elsewhere it catches up when you come back to it.
  const together = /^\/(meeting\/|workshop(\/notes|\/play)?$)/.test(hash) && !!snap;
  useEffect(() => {
    if (!snap) return;
    const look = async () => { if (document.hidden) return; try { setSnap(withMine(await api<Snapshot>('GET', '/snapshot'))); } catch (e) { if ((e as { status?: number }).status === 401) reload(); } };
    const t = together ? setInterval(look, 5000) : undefined;
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, [together, !!snap, reload]);

  const color = snap?.mosed.color || status?.mosed.color;
  useEffect(() => { for (const [k, v] of Object.entries(accentVars(color || MOS_COLOR))) document.documentElement.style.setProperty(k, String(v)); }, [color]);
  useEffect(() => { document.title = snap?.mosed.name || status?.mosed.name || 'MOS'; }, [snap, status]);

  if (error) return <div className="center"><div className="card"><MosMark size={48} /><h1>MOS</h1><div className="err" role="alert">{error}</div><button className="btn" onClick={reload}>Try again</button></div></div>;
  if (!status) return <div className="center muted">Loading…</div>;

  const [, page, arg] = hash.split('/');
  // Everything after /setup/ is the code, whatever characters it holds. The browser may have escaped some of them.
  if (status.needsSetup) return page === 'setup' ? <Setup token={unescapeCode(hash.replace(/^\/setup\/?/, ''))} onDone={reload} /> : <div className="center"><div className="card"><MosMark size={48} /><h1>Welcome to MOS</h1><p style={{ margin: 0 }}>To get your Mosed up and running, open your setup link. It’s in your Mosed’s Google Sheet, on the tab named Mosed.</p><a className="btn" href="#/setup" style={{ textDecoration: 'none' }}>Enter it here instead</a></div></div>;
  if (page === 'join' && arg && !status.signedIn) return <Join token={arg} status={status} onDone={reload} />;
  if (!snap) return <SignIn status={status} onDone={reload} />;

  return (
    <SnapCtx.Provider value={{ snap, reload, redraw }}>
      <Shell hash={hash}>
        {PAGE[page] ? PAGE[page](arg, snap) : <Board />}
      </Shell>
    </SnapCtx.Provider>
  );
}
