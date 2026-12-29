import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, type Snapshot, type Status } from './api';
import { accentVars, Logo, MOS_COLOR, MosMark } from './brand';
import { Board } from './pages/Board';
import { Dashboard } from './pages/Dashboard';
import { People } from './pages/People';
import { Year } from './pages/Year';
import { Settings, ColourPicker, LogoPicker } from './pages/Settings';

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

function PinField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="field"><span>{label}</span>
      <input type="password" inputMode="numeric" autoComplete="off" pattern="\d{4,8}" maxLength={8} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} required />
    </label>
  );
}

function Setup({ token, onDone }: { token: string; onDone: () => void }) {
  const [f, setF] = useState({ mosadName: '', name: '', pin: '', color: MOS_COLOR, logo: '', starterSet: true });
  const { busy, error, run } = useAction();
  const submit = (e: FormEvent) => { e.preventDefault(); run(async () => { await api('POST', '/bootstrap', { ...f, token }); location.hash = '/board'; onDone(); }); };
  return (
    <div className="center" style={accentVars(f.color)}>
      <form className="card" onSubmit={submit}>
        <MosMark size={48} />
        <div><h1>Set up your mosad</h1><p className="muted" style={{ margin: '4px 0 0' }}>Asked once. A director can change any of it later in Settings.</p></div>
        <label className="field"><span>Name of the mosad</span><input value={f.mosadName} onChange={(e) => setF({ ...f, mosadName: e.target.value })} required /></label>
        <LogoPicker value={f.logo} onChange={(logo) => setF({ ...f, logo })} />
        <ColourPicker value={f.color} onChange={(color) => setF({ ...f, color })} />
        <label className="field"><span>Your name (you become the first director)</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label>
        <PinField label="Choose your PIN, 4 to 8 digits" value={f.pin} onChange={(pin) => setF({ ...f, pin })} />
        <label className="row"><input type="checkbox" checked={f.starterSet} onChange={(e) => setF({ ...f, starterSet: e.target.checked })} style={{ width: 18, height: 18 }} /><span>Start with a typical Chabad house’s departments, roles and yearly items</span></label>
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn primary" disabled={busy}>{busy ? 'Setting up…' : 'Finish setup'}</button>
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
        <Logo src={status.mosad.logo} size={48} />
        <div><h1>Welcome to {status.mosad.name || 'MOS'}</h1><p className="muted" style={{ margin: '4px 0 0' }}>Choose a PIN. This phone will be remembered, and from now on the app will ask only for your PIN.</p></div>
        <PinField label="Choose your PIN, 4 to 8 digits" value={pin} onChange={setPin} />
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn primary" disabled={busy}>Save my PIN and sign in</button>
      </form>
    </div>
  );
}

function SignIn({ status, onDone }: { status: Status; onDone: () => void }) {
  const [pin, setPin] = useState('');
  const { busy, error, run } = useAction();
  if (!status.rememberedName) {
    return <div className="center"><div className="card"><Logo src={status.mosad.logo} size={48} /><h1>{status.mosad.name || 'MOS'}</h1><p style={{ margin: 0 }}>This phone is not signed in. Ask a director for your sign-in link and open it on this phone.</p></div></div>;
  }
  const submit = (e: FormEvent) => { e.preventDefault(); run(async () => { await api('POST', '/login', { pin }); onDone(); }).then((ok) => { if (!ok) setPin(''); }); };
  return (
    <div className="center">
      <form className="card" onSubmit={submit}>
        <Logo src={status.mosad.logo} size={48} />
        <div><h1>Hello, {status.rememberedName}</h1><p className="muted" style={{ margin: '4px 0 0' }}>{status.mosad.name}</p></div>
        <PinField label="Your PIN" value={pin} onChange={setPin} />
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn primary" disabled={busy}>Sign in</button>
        <button type="button" className="btn quiet" onClick={() => run(async () => { await api('POST', '/logout', { forget: true }); onDone(); })}>I am not {status.rememberedName}</button>
      </form>
    </div>
  );
}

const PAGES: Array<[path: string, label: string, directorOnly?: boolean]> = [
  ['/board', 'My board'], ['/dashboard', 'Dashboard'], ['/year', 'Year'], ['/people', 'People and roles'], ['/settings', 'Settings', true],
];

function Shell({ hash, children }: { hash: string; children: ReactNode }) {
  const { snap, reload } = useSnap();
  const current = '/' + hash.split('/')[1];
  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <div className="brand">
          <Logo src={snap.mosad.logo} />
          <span><strong>{snap.mosad.name}</strong><br /><span className="small muted">MOS</span></span>
        </div>
        {PAGES.filter((p) => !p[2] || snap.director).map(([path, label]) => (
          <a key={path} className="link" href={`#${path}`} aria-current={current === path ? 'page' : undefined}>{label}</a>
        ))}
        <div className="navfoot" style={{ marginTop: 'auto', padding: '12px 10px 0' }}>
          <div className="small muted">{snap.me.name}{snap.director ? ' · director' : ''}</div>
          <button className="btn quiet" style={{ marginTop: 8, width: '100%' }} onClick={async () => { await api('POST', '/logout', {}); await reload(); }}>Sign out</button>
        </div>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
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

  const color = snap?.mosad.color || status?.mosad.color;
  useEffect(() => { for (const [k, v] of Object.entries(accentVars(color || MOS_COLOR))) document.documentElement.style.setProperty(k, String(v)); }, [color]);
  useEffect(() => { document.title = snap?.mosad.name || status?.mosad.name || 'MOS'; }, [snap, status]);

  if (error) return <div className="center"><div className="card"><MosMark size={48} /><h1>MOS</h1><div className="err" role="alert">{error}</div><button className="btn" onClick={reload}>Try again</button></div></div>;
  if (!status) return <div className="center muted">Loading…</div>;

  const [, page, arg] = hash.split('/');
  if (status.needsSetup) return page === 'setup' && arg ? <Setup token={arg} onDone={reload} /> : <div className="center"><div className="card"><MosMark size={48} /><h1>MOS</h1><p style={{ margin: 0 }}>This mosad is not set up yet. Open the setup link you were given.</p></div></div>;
  if (page === 'join' && arg && !status.signedIn) return <Join token={arg} status={status} onDone={reload} />;
  if (!snap) return <SignIn status={status} onDone={reload} />;

  return (
    <SnapCtx.Provider value={{ snap, reload }}>
      <Shell hash={hash}>
        {page === 'dashboard' || page === 'registry' ? <Dashboard /> : page === 'year' ? <Year /> : page === 'people' ? <People /> : page === 'settings' && snap.director ? <Settings /> : <Board />}
      </Shell>
    </SnapCtx.Provider>
  );
}
