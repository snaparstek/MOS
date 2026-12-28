import type { Row, Snapshot } from '../api';

/** Quick look-ups over a snapshot. */
export function lookups(snap: Snapshot) {
  const by = (rows: Row[]) => new Map(rows.map((r) => [r.id, r]));
  const people = by(snap.people), roles = by(snap.roles), departments = by(snap.departments);
  const goalOf = (itemId: string, quarter = snap.calendar.quarter) =>
    snap.goals.find((g) => g.item_id === itemId && g.year === String(snap.calendar.year) && g.quarter === String(quarter));
  return {
    people, roles, departments, goalOf,
    name: (id: string) => people.get(id)?.name || '',
    color: (item: Row) => departments.get(item.department_id)?.color || '#9AA3B2',
  };
}

export const carriesGoal = (item: Row) => !(item.type === 'Project' && (item.cadence === 'Weekly' || item.cadence === 'Daily'));
export const planningQuarter = (live: number) => (live === 1 ? 4 : live - 1);

export function ItemTags({ item, priority }: { item: Row; priority?: boolean }) {
  return (
    <>
      <span className={`tag ${item.type}`}>{item.type}</span>
      <span className="tag plain">{item.cadence}</span>
      {priority && <span className="tag priority">Priority</span>}
    </>
  );
}
