import { civil, hebrew } from '../api';
import { useSnap } from '../App';
import { lookups, planningQuarter } from './shared';

export function Year() {
  const { snap } = useSnap();
  const L = lookups(snap);
  const active = snap.items.filter((i) => i.active === 'yes');
  const allYear = active.filter((i) => ['Weekly', 'Daily', 'Monthly'].includes(i.rhythm));
  const onCall = active.filter((i) => i.rhythm === 'As needed' && !i.live_quarter);
  const dated = active.filter((i) => !allYear.includes(i) && !onCall.includes(i));
  const chip = (i: (typeof active)[number], planned = false) => (
    <div className={`chip${planned ? ' planned' : ''}`} key={i.id + planned}><span className="stripe" style={{ background: L.color(i), minHeight: 18 }} aria-hidden="true" /><span>{i.name}</span></div>
  );
  return (
    <>
      <div className="head"><div><h1>Year {snap.calendar.year}</h1><span className="muted">Your year, quarter by quarter</span></div></div>
      <div className="quarters">
        {snap.calendar.quarters.map((q) => {
          const live = dated.filter((i) => Number(i.live_quarter) === q.quarter);
          const planned = dated.filter((i) => i.rhythm === 'Annual' && i.live_quarter && planningQuarter(Number(i.live_quarter)) === q.quarter);
          const now = q.quarter === snap.calendar.quarter;
          return (
            <section className="card col" key={q.quarter} style={{ gap: 8, borderColor: now ? 'var(--accent)' : undefined, borderWidth: now ? 2 : 1 }}>
              <div className="row"><h2>Quarter {q.quarter}</h2>{now && <span className="tag priority right">Now</span>}</div>
              <span className="small muted">{hebrew(q.start)} to {hebrew(q.end)}<br />{civil(q.start)} to {civil(q.end)}</span>
              <span className="small muted" style={{ fontWeight: 600 }}>HAPPENING</span>
              {live.length ? live.map((i) => chip(i)) : <span className="small muted">Nothing yet</span>}
              {planned.length > 0 && <><span className="small muted" style={{ fontWeight: 600 }}>PLANNING FOR QUARTER {q.quarter === 4 ? 1 : q.quarter + 1}</span>{planned.map((i) => chip(i, true))}</>}
            </section>
          );
        })}
      </div>
      {allYear.length > 0 && <section className="card row"><strong>All year</strong>{allYear.map((i) => <span className="chip" key={i.id}><span className="stripe" style={{ background: L.color(i), minHeight: 18 }} aria-hidden="true" />{i.name} · {i.rhythm.toLowerCase()}</span>)}</section>}
      {onCall.length > 0 && <section className="card row"><strong>As needed</strong>{onCall.map((i) => <span className="chip" key={i.id}><span className="stripe" style={{ background: L.color(i), minHeight: 18 }} aria-hidden="true" />{i.name}</span>)}</section>}
      {dated.some((i) => !i.live_quarter) && <div className="note"><strong>Not scheduled yet:</strong> {dated.filter((i) => !i.live_quarter).map((i) => i.name).join(', ')}. Add a key date to place them in a quarter.</div>}
    </>
  );
}
