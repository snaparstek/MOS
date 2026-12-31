import type { Row } from './schema';

/** Monthly, seasonal, annual and one-time items carry a goal number. Weekly and daily projects run through their tasks,
 *  and as-needed work (a bris, a shiva visit) is never counted toward a number, unless it is a campaign. */
export const goalEligible = (item: Row) => !(item.type === 'Project' && (item.rhythm === 'Weekly' || item.rhythm === 'Daily')) && !(item.rhythm === 'As needed' && item.type !== 'Campaign');
