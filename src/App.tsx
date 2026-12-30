import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, type Snapshot, type Status } from './api';
import { accentVars, Logo, MOS_COLOR, MosMark } from './brand';
import { Board } from './pages/Board';
import { Dashboard } from './pages/Dashboard';
import { People } from './pages/People';
import { Year } from './pages/Year';
import { Definitions } from './pages/Definitions';
import { BrandFields, Settings } from './pages/Settings';
import { STARTER } from '../server/starter';

interface Ctx { snap: Snapshot; reload: () => Promise<void> }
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

/** Runs an action, shows its error, and tells the caller when it is busy. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = useCallback(async (fn: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await fn(); return true; } catch (e) { setError(e instanceof Error ? e.message : String(e)); return false; } finally { setBusy(false); }
  }, []);
  return { busy, error, run, setError };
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

function Setup({ token, onDone }: { token: string; onDone: () => void }) {
  const [f, setF] = useState(() => ({ mosedName: '', name: '', color: MOS_COLOR, logo: '', starterSet: true, ...readDraft(), pin: '' }));
  const [code, setCode] = useState(token);
  const [askCode, setAskCode] = useState(!token);
  const { busy, error, run } = useAction();
  useEffect(() => { if (token) setCode(token); }, [token]);
  // What is typed here survives a refresh in this tab. The PIN is never kept.
  useEffect(() => { try { sessionStorage.setItem(DRAFT, JSON.stringify({ ...f, pin: undefined })); } catch { /* private window */ } }, [f]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      try { await api('POST', '/bootstrap', { ...f, token: code }); } catch (x) { if ((x as { status?: number }).status === 403) setAskCode(true); throw x; }
      try { sessionStorage.removeItem(DRAFT); } catch { /* private window */ }
      location.hash = '/board'; onDone();
    });
  };
  return (
    <div className="center" style={accentVars(f.color)}>
      <form className="card" style={{ gap: 18 }} onSubmit={submit}>
        <MosMark size={48} />
        <div><h1>Set up your Mosed</h1><p className="muted" style={{ margin: '4px 0 0' }}>You can change everything later in Settings.</p></div>
        <label className="field"><span>Name of your Mosed</span><input value={f.mosedName} onChange={(e) => setF({ ...f, mosedName: e.target.value })} autoComplete="organization" required /></label>
        <BrandFields value={f} onChange={(b) => setF({ ...f, ...b })} />
        <label className="field"><span>Your name</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" required /></label>
        <PinField label="Create a PIN" isNew value={f.pin} onChange={(pin) => setF({ ...f, pin })} />
        <div className="choice">
          <input id="starter" type="checkbox" checked={f.starterSet} onChange={(e) => setF({ ...f, starterSet: e.target.checked })} />
          <div className="grow">
            <label htmlFor="starter"><strong>Start with a typical Chabad House</strong><br /><span className="hint">Departments, roles, and projects, ready for you to edit.</span></label>
            <details className="peek"><summary>See what’s included</summary>
              <ul>{STARTER.map(([name, color, roles]) => <li key={name}><span className="stripe" style={{ background: color }} aria-hidden="true" /><span><strong>{name}</strong><br /><span className="muted">{roles.flatMap(([role, items]) => (items.length ? items.map((i) => i[0]) : [role])).join(', ')}</span></span></li>)}</ul>
            </details>
          </div>
        </div>
        {askCode && <label className="field"><span>Setup code</span><input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} required /><span className="hint">It’s in your Mosed’s Google Sheet, on the tab named Mosed. You can paste the whole link.</span></label>}
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn primary" style={{ minHeight: 46, fontSize: 15 }} disabled={busy}>{busy ? 'Setting up…' : 'Finish setup'}</button>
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

const PAGES: Array<[path: string, label: string, directorOnly?: boolean]> = [
  ['/board', 'My board'], ['/dashboard', 'Dashboard'], ['/definitions', 'Definitions'], ['/year', 'Year'], ['/people', 'People and roles'], ['/settings', 'Settings', true],
];

function Shell({ hash, children }: { hash: string; children: ReactNode }) {
  const { snap, reload } = useSnap();
  const current = '/' + hash.split('/')[1];
  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <div className="brand">
          <Logo src={snap.mosed.logo} />
          <span><strong>{snap.mosed.name}</strong><br /><span className="small muted">MOS</span></span>
        </div>
        {PAGES.filter((p) => !p[2] || snap.director).map(([path, label]) => (
          <a key={path} className="link" href={`#${path}`} aria-current={current === path ? 'page' : undefined}>{label}</a>
        ))}
        <div className="navfoot" style={{ marginTop: 'auto', padding: '12px 10px 0' }}>
          <div className="small muted">{snap.me.name}{snap.director ? ' · Director' : ''}</div>
          <button className="btn quiet" style={{ marginTop: 8, width: '100%' }} onClick={async () => { await api('POST', '/logout', {}); await reload(); }}>Sign out</button>
        </div>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}

function unescapeCode(s: string) {
  try { return decodeURIComponent(s).trim(); } catch { return s.trim(); }
}

export function App() {
  const hash = useHash();
  const [status, setStatus] = useState<Status | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      const s = await api<Status>('GET', '/status');
      setStatus(s);
      setSnap(s.signedIn ? await api<Snapshot>('GET', '/snapshot') : null);
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, []);
  useEffect(() => { reload(); }, [reload]);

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
    <SnapCtx.Provider value={{ snap, reload }}>
      <Shell hash={hash}>
        {page === 'dashboard' || page === 'registry' ? <Dashboard /> : page === 'definitions' ? <Definitions /> : page === 'year' ? <Year /> : page === 'people' ? <People /> : page === 'settings' && snap.director ? <Settings /> : <Board />}
      </Shell>
    </SnapCtx.Provider>
  );
}
