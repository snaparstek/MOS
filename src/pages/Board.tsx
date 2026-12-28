import { api, civil, hebrew } from '../api';
import { useSnap } from '../App';
import { ItemTags, carriesGoal, lookups, planningQuarter } from './shared';

export function Board() {
  const { snap, reload } = useSnap();
  const L = lookups(snap);
  const q = snap.calendar.quarter;
  const mine = snap.items.filter((i) => i.owner_id === snap.me.id && i.active === 'yes');
  const live = mine.filter((i) => !i.live_quarter || Number(i.live_quarter) === q);
  const planning = mine.filter((i) => i.cadence === 'Annual' && i.live_quarter && planningQuarter(Number(i.live_quarter)) === q);
  const row = (i: (typeof mine)[number], note?: string) => {
    const goal = L.goalOf(i.id);
    return (
      <div className="item" key={i.id}>
        <span className="stripe" style={{ background: L.color(i) }} aria-hidden="true" />
        <span className="grow"><strong>{i.name}</strong><br /><span className="row" style={{ gap: 6, marginTop: 2 }}><ItemTags item={i} priority={goal?.priority === 'yes'} />{note && <span className="small muted">{note}</span>}</span></span>
        {carriesGoal(i) ? (goal ? <span style={{ textAlign: 'right' }}><strong style={{ font: "600 18px 'Space Grotesk', sans-serif" }}>{goal.target}</strong><br /><span className="small muted">{goal.counts}</span></span> : <span className="small muted">No number yet</span>) : <span className="small muted">Tasks only</span>}
      </div>
    );
  };
  return (
    <>
      <div className="head"><div><span className="muted">{civil(snap.today)} · {hebrew(snap.today)} · Quarter {q}</span><h1>My board</h1></div><button className="btn quiet only-phone" onClick={async () => { await api('POST', '/logout', {}); await reload(); }}>Sign out</button></div>
      <section className="col" style={{ gap: 8 }}>
        <h2>My items this quarter</h2>
        {live.length ? <div className="list">{live.map((i) => row(i))}</div> : <div className="card muted">You own no items that are live this quarter.</div>}
      </section>
      {planning.length > 0 && (
        <section className="col" style={{ gap: 8 }}>
          <h2>Planning this quarter</h2>
          <div className="list">{planning.map((i) => row(i, `live in Quarter ${i.live_quarter}`))}</div>
        </section>
      )}
      <div className="card muted">Tasks, the weekly check-in and the For the next meeting list arrive with the weekly meeting, the next part of the build.</div>
    </>
  );
}
