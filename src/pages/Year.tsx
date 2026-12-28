import { civil, hebrew } from '../api';
import { useSnap } from '../App';
import { lookups, planningQuarter } from './shared';

export function Year() {
  const { snap } = useSnap();
  const L = lookups(snap);
  const active = snap.items.filter((i) => i.active === 'yes');
  const allYear = active.filter((i) => ['Weekly', 'Daily', 'Monthly'].includes(i.cadence));
  const dated = active.filter((i) => !allYear.includes(i));
  const chip = (i: (typeof active)[number], planned = false) => (
    <div className={`chip${planned ? ' planned' : ''}`} key={i.id + planned}><span className="stripe" style={{ background: L.color(i), minHeight: 18 }} aria-hidden="true" /><span>{i.name}</span></div>
  );
  return (
    <>
      <div className="head"><div><h1>Year {snap.calendar.year}</h1><span className="muted">Each quarter closes after a big event and plans the next one</span></div></div>
      <div className="quarters">
        {snap.calendar.quarters.map((q) => {
          const live = dated.filter((i) => Number(i.live_quarter) === q.quarter);
          const planned = dated.filter((i) => i.cadence === 'Annual' && i.live_quarter && planningQuarter(Number(i.live_quarter)) === q.quarter);
          const now = q.quarter === snap.calendar.quarter;
          return (
            <section className="card col" key={q.quarter} style={{ gap: 8, borderColor: now ? 'var(--accent)' : undefined, borderWidth: now ? 2 : 1 }}>
              <div className="row"><h2>Quarter {q.quarter}</h2>{now && <span className="tag priority right">Now</span>}</div>
              <span className="small muted">{hebrew(q.start)} to {hebrew(q.end)}<br />{civil(q.start)} to {civil(q.end)}</span>
              <span className="small muted" style={{ fontWeight: 600 }}>LIVE</span>
              {live.length ? live.map((i) => chip(i)) : <span className="small muted">Nothing yet</span>}
              {planned.length > 0 && <><span className="small muted" style={{ fontWeight: 600 }}>PLANNED HERE FOR QUARTER {q.quarter === 4 ? 1 : q.quarter + 1}</span>{planned.map((i) => chip(i, true))}</>}
            </section>
          );
        })}
      </div>
      {allYear.length > 0 && <section className="card row"><strong>All year</strong>{allYear.map((i) => <span className="chip" key={i.id}><span className="stripe" style={{ background: L.color(i), minHeight: 18 }} aria-hidden="true" />{i.name} · {i.cadence.toLowerCase()}</span>)}</section>}
      {dated.some((i) => !i.live_quarter) && <div className="note">Some one-time items have no key date yet, so they are not placed in a quarter: {dated.filter((i) => !i.live_quarter).map((i) => i.name).join(', ')}.</div>}
    </>
  );
}
