import { useState } from 'react';
import { api } from '../api';
import { useAction, useSnap } from '../App';
import { accentVars, MOS_COLOR } from '../brand';

const SWATCHES: Array<[string, string]> = [['MOS wine', MOS_COLOR], ['Navy', '#1B2A4A'], ['Teal', '#0B7285'], ['Green', '#14613A'], ['Purple', '#6D3FB0'], ['Maroon', '#8A1F3D'], ['Burnt orange', '#A8480A'], ['Charcoal', '#15181E']];

export function ColourPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="field"><span>Main colour · colours the buttons, links and highlights</span>
      <div className="row" role="group" aria-label="Main colour">
        {SWATCHES.map(([name, hex]) => <button type="button" key={hex} className="swatch" style={{ background: hex }} aria-label={name} title={name} aria-pressed={value.toLowerCase() === hex.toLowerCase()} onClick={() => onChange(hex)} />)}
        <input className="input" style={{ width: 110 }} aria-label="Colour code" value={value} onChange={(e) => onChange(e.target.value)} pattern="#[0-9a-fA-F]{6}" />
      </div>
    </div>
  );
}

/** Shrinks the chosen picture until it is small enough to keep in the Sheet. */
async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  for (const max of [128, 96, 64, 48]) {
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/png');
    if (url.length < 44000) return url;
  }
  throw new Error('too large');
}

export function LogoPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [error, setError] = useState('');
  return (
    <div className="field"><span>Logo · shows in the top corner of every page. Without one, the MOS mark shows.</span>
      <div className="row">
        {value ? <img src={value} alt="Your logo" style={{ width: 56, height: 56, objectFit: 'contain', borderRadius: 8, background: '#fff', border: '1px solid var(--line)' }} /> : <span className="muted small" style={{ width: 56, height: 56, display: 'grid', placeItems: 'center', border: '1.5px dashed var(--line2)', borderRadius: 8, textAlign: 'center' }}>No logo</span>}
        <label className="btn" style={{ display: 'inline-flex', alignItems: 'center' }}>Upload logo
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
            onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; try { onChange(await shrink(file)); setError(''); } catch { setError('That picture could not be read.'); } }} />
        </label>
        {value && <button type="button" className="btn quiet" onClick={() => onChange('')}>Remove</button>}
      </div>
      {error && <div className="err" role="alert">{error}</div>}
    </div>
  );
}

export function Settings() {
  const { snap, reload } = useSnap();
  const [f, setF] = useState({ name: snap.mosad.name, logo: snap.mosad.logo, color: snap.mosad.color || MOS_COLOR });
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  const save = () => run(async () => { await api('PUT', '/mosad', f); await reload(); setSaved(true); });
  return (
    <>
      <div className="head"><div><h1>Settings</h1><span className="muted">Directors only</span></div></div>
      <div className="card col" style={{ maxWidth: 640, ...accentVars(f.color) }}>
        <h2>Your mosad</h2>
        <label className="field"><span>Name</span><input value={f.name} onChange={(e) => { setF({ ...f, name: e.target.value }); setSaved(false); }} /></label>
        <LogoPicker value={f.logo} onChange={(logo) => { setF({ ...f, logo }); setSaved(false); }} />
        <ColourPicker value={f.color} onChange={(color) => { setF({ ...f, color }); setSaved(false); }} />
        <div className="row"><span className="small muted">How it looks</span><span className="btn primary" style={{ display: 'inline-flex', alignItems: 'center' }}>Join meeting</span><span className="pill" aria-pressed="true" style={{ display: 'inline-flex', alignItems: 'center' }}>2 Track</span><a href="#/settings">Open the year</a></div>
        {error && <div className="err" role="alert">{error}</div>}
        <div className="row"><button className="btn primary" disabled={busy} onClick={save}>Save</button>{saved && <span className="small" style={{ color: 'var(--on)' }}>Saved.</span>}</div>
      </div>
      <div className="card col" style={{ maxWidth: 640 }}>
        <h2>Connections</h2>
        <span className="muted">The two Google Sheets are connected. A contact system (CRM), a campaign system, an outside task list and Google Calendar will be added here in a later version.</span>
      </div>
    </>
  );
}
