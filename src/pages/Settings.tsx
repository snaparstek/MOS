import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../api';
import { PinField, useAction, useSnap } from '../App';
import { accentVars, MOS_COLOR } from '../brand';
import { isHex, mainColors, readable } from '../color';

const SWATCHES: Array<[string, string]> = [['Wine', MOS_COLOR], ['Navy', '#1B2A4A'], ['Teal', '#0B7285'], ['Green', '#14613A'], ['Purple', '#6D3FB0'], ['Burnt orange', '#A8480A'], ['Charcoal', '#15181E']];

export interface Brand { logo: string; color: string }

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img); img.onerror = () => reject(new Error('unreadable')); img.src = url;
  });
}

function draw(img: HTMLImageElement, max: number) {
  const w = img.naturalWidth || 512, h = img.naturalHeight || 512; // an SVG may state no size of its own
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, pixels: () => ctx.getImageData(0, 0, canvas.width, canvas.height).data };
}

/** The colors to offer for a logo. A light one also comes in a deeper shade. */
async function logoColors(url: string) {
  const found = mainColors(draw(await loadImage(url), 256).pixels());
  const deeper = found.length && readable(found[0]) !== found[0] ? [readable(found[0])] : [];
  return [...found, ...deeper].slice(0, 4);
}

/** Shrinks the chosen picture until it is small enough to keep in the Sheet. */
async function shrink(url: string): Promise<string> {
  const img = await loadImage(url);
  for (const max of [160, 128, 96, 64, 48]) {
    const out = draw(img, max).canvas.toDataURL('image/png');
    if (out.length < 44000) return out;
  }
  throw new Error('too large');
}

/** Logo and main color together: a new logo brings its own colors with it, until a color is picked by hand. */
export function BrandFields({ value, onChange }: { value: Brand; onChange: (v: Brand) => void }) {
  const [error, setError] = useState('');
  const [found, setFound] = useState<string[]>([]);
  const byHand = useRef(value.color.toUpperCase() !== MOS_COLOR);
  const same = (hex: string) => value.color.toUpperCase() === hex.toUpperCase();

  // A logo that is already there when the page opens.
  useEffect(() => { if (value.logo) logoColors(value.logo).then(setFound, () => {}); }, []);

  const upload = async (file: File) => {
    const url = URL.createObjectURL(file);
    try {
      const [logo, colors] = await Promise.all([shrink(url), logoColors(url)]);
      setError(''); setFound(colors);
      onChange({ logo, color: colors.length && !byHand.current ? colors[0] : value.color });
    } catch { setError('We couldn’t read that picture. Try a PNG or JPG.'); } finally { URL.revokeObjectURL(url); }
  };
  const remove = () => { setFound([]); onChange({ logo: '', color: byHand.current ? value.color : MOS_COLOR }); };
  const pick = (color: string) => { byHand.current = true; onChange({ ...value, color }); };
  const swatch = (hex: string, name: string) => <button type="button" key={hex} className="swatch" style={{ background: hex }} aria-label={name} title={name} aria-pressed={same(hex)} onClick={() => pick(hex)} />;
  const custom = isHex(value.color) && ![...SWATCHES.map((s) => s[1]), ...found].some(same);

  return (
    <>
      <div className="field"><span>Logo</span>
        <div className="row">
          {value.logo ? <img src={value.logo} alt="Your logo" className="logobox" /> : <span className="logobox empty small" aria-hidden="true">Logo</span>}
          <label className="btn upload">{value.logo ? 'Change logo' : 'Upload logo'}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) upload(file); }} />
          </label>
          {value.logo && <button type="button" className="btn quiet" onClick={remove}>Remove</button>}
        </div>
        {error && <div className="err" role="alert">{error}</div>}
      </div>
      <div className="field"><span>Main color</span>
        {found.length > 0 && <div className="row" role="group" aria-label="Colors from your logo" style={{ marginBottom: 6 }}>{found.map((hex, i) => swatch(hex, `From your logo ${i + 1}`))}<span className="hint">From your logo</span></div>}
        <div className="row" role="group" aria-label="More colors" style={{ gap: 9 }}>
          {SWATCHES.map(([name, hex]) => swatch(hex, name))}
          <label className="swatch any" title="Any color" aria-current={custom || undefined} style={{ background: custom ? value.color : 'conic-gradient(#E5484D, #F5A524, #46A758, #0091FF, #8E4EC6, #E5484D)', boxShadow: custom ? '0 0 0 2px var(--ink)' : undefined }}>
            <input type="color" aria-label="Any color" value={isHex(value.color) ? value.color.toLowerCase() : '#000000'} onChange={(e) => pick(e.target.value.toUpperCase())} />
          </label>
        </div>
      </div>
    </>
  );
}

/** Your own name and PIN. */
function You() {
  const { snap, reload } = useSnap();
  const [f, setF] = useState({ name: snap.me.name, change: false, current_pin: '', pin: '' });
  const [saved, setSaved] = useState('');
  const { busy, error, run } = useAction();
  const set = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setSaved(''); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api('PUT', '/me', { name: f.name, ...(f.change ? { current_pin: f.current_pin, pin: f.pin } : {}) });
      await reload();
      setSaved(f.change ? 'Saved. Use your new PIN from now on.' : 'Saved');
      setF({ ...f, change: false, current_pin: '', pin: '' });
    });
  };
  return (
    <form className="card col" style={{ maxWidth: 640 }} onSubmit={submit}>
      <h2>You</h2>
      <label className="field"><span>Your name</span><input value={f.name} onChange={(e) => set({ name: e.target.value })} required /></label>
      {f.change ? <><PinField id="current-pin" label="Current PIN" value={f.current_pin} onChange={(current_pin) => set({ current_pin })} /><PinField id="new-pin" label="New PIN" isNew value={f.pin} onChange={(pin) => set({ pin })} /></> : <div><button type="button" className="btn quiet" onClick={() => set({ change: true })}>Change PIN</button></div>}
      {error && <div className="err" role="alert">{error}</div>}
      <div className="row"><button className="btn primary" disabled={busy}>Save changes</button>{f.change && <button type="button" className="btn quiet" onClick={() => set({ change: false, current_pin: '', pin: '' })}>Cancel</button>}{saved && <span className="small" role="status" style={{ color: 'var(--on)' }}>{saved}</span>}</div>
    </form>
  );
}

export function Settings() {
  const { snap, reload } = useSnap();
  const [f, setF] = useState({ name: snap.mosed.name, logo: snap.mosed.logo, color: snap.mosed.color || MOS_COLOR, meeting_day: snap.mosed.meeting_day || '1', mission_builder: snap.mosed.mission_builder || '' });
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  const save = () => run(async () => { await api('PUT', '/mosed', f); await reload(); setSaved(true); });
  return (
    <>
      <div className="head"><h1>Settings</h1></div>
      <div className="card col" style={{ maxWidth: 640, ...accentVars(f.color) }}>
        <h2>Your Mosed</h2>
        <label className="field"><span>Name</span><input value={f.name} onChange={(e) => { setF({ ...f, name: e.target.value }); setSaved(false); }} /></label>
        <BrandFields value={f} onChange={(b) => { setF({ ...f, ...b }); setSaved(false); }} />
        <label className="field"><span>Day of the weekly meeting</span><select value={f.meeting_day} onChange={(e) => { setF({ ...f, meeting_day: e.target.value }); setSaved(false); }}>{['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((d, i) => <option key={d} value={i}>{d}</option>)}</select><span className="hint">Tasks come back on this day.</span></label>
        <label className="field"><span>Mission Doc builder</span><input type="url" placeholder="Paste its link" value={f.mission_builder} onChange={(e) => { setF({ ...f, mission_builder: e.target.value }); setSaved(false); }} /></label>
        <div className="field"><span>Preview</span><div className="row" aria-hidden="true"><span className="btn primary">Button</span><span className="btn">Button</span><span className="pill" aria-pressed="true" style={{ display: 'inline-flex', alignItems: 'center' }}>Selected</span><span className="tag priority">Priority</span><span style={{ color: 'var(--accent-text)', textDecoration: 'underline' }}>Link</span></div></div>
        {error && <div className="err" role="alert">{error}</div>}
        <div className="row"><button className="btn primary" disabled={busy} onClick={save}>Save changes</button>{saved && <span className="small" role="status" style={{ color: 'var(--on)' }}>Saved</span>}</div>
      </div>
      <You />
      <div className="card row" style={{ maxWidth: 640 }}>
        <span className="grow"><h2>Google Sheets</h2><span className="muted">Where your data is kept</span></span>
        <span className="tag" style={{ color: 'var(--on)', background: 'var(--on-bg)' }}>Connected</span>
      </div>
    </>
  );
}
