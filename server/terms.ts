// Every term in MOS and what it means. This is the wording MOS comes with; a Mosed can reword any of it on the Definitions page.
// MOS uses its own words: nothing here is taken from EOS.

export interface Term { name: string; icon: string; text: string; directorsOnly?: boolean }

const t = (name: string, icon: string, text: string, directorsOnly?: boolean): Term => ({ name, icon, text, directorsOnly });

export const TERMS: Record<string, Term> = {
  owner: t('Owner', 'owner', 'The one person responsible for seeing a project or a task through to the end and getting the result.'),
  role: t('Role', 'role', 'A collection of ownerships that are similar in nature.'),
  position: t('Position', 'position', 'A constellation of roles held together by one person.'),
  department: t('Department', 'department', 'A major division of the Mosed, with its own owner and color. Every project sits in one.'),
  director: t('Director', 'director', 'One of the people who lead the Mosed. Directors decide who holds which role and have the final call.'),
  temporary: t('Temporary role', 'temp', 'A role its holder is looking to hand to someone else.'),

  item: t('Item', 'item', 'Any piece of work on the dashboard. It has one owner, sits in one department, and is always one of five types.'),
  project: t('Project', 'project', 'Work with a date and a team. It can come around daily, weekly, monthly or annually.'),
  infrastructure: t('Infrastructure', 'infra', 'Work behind the scenes that everything else stands on.'),
  product: t('Product', 'product', 'Something made once that then stays on the shelf, ready to use.'),
  campaign: t('Campaign', 'campaign', 'A marketing push to bring one message to many people.'),
  system: t('System', 'system', 'The set way we do something, written step by step so anyone can do it the same way.'),

  routine: t('Routine', 'routine', 'A task that keeps coming back: every week, every month, every year, or on any steady rhythm.'),
  task: t('Task', 'task', 'A one-off thing to do. It has one owner and a time frame, and once it is done, it is done.'),
  subtask: t('Subtask', 'subtask', 'One slice of a task, with its own time frame. It stays with the owner of the task.'),
  template: t('Template', 'template', 'The list of tasks a returning project starts with, carried over from last year and improved each time.'),
  rolled: t('Rolled over', 'late', 'A task not done on time moves to next week. After three misses, it is suggested as an issue.'),
  personal: t('Personal task', 'personal', 'A task on your own list, for your own week. Only you see it.'),

  summit: t('Annual summit', 'summit', 'To step back from the day-to-day and decide where the Mosed is going.'),
  quarterly: t('Quarterly meeting', 'quarterly', 'To close out the last quarter and decide what this one must achieve.'),
  weekly: t('Weekly meeting', 'weekly', 'To keep the quarter moving: catch what is slipping early and solve it together.'),
  tracking: t('Tracking', 'track', 'The step where every project with a goal is marked on track or off track by its owner.'),
  issue: t('Issue', 'issue', 'Anything that needs to be talked through. Anyone can add one at any time. The team ranks them and solves them from the top.'),
  debrief: t('Debrief', 'debrief', 'A short look back once a project is over: what worked, what to change, and what goes into next year’s template.'),

  vision: t('Vision', 'vision', 'Where we are headed: the community we are working to bring about.'),
  mission: t('Mission', 'mission', 'What we do, every day, to get there.'),
  values: t('Values', 'values', 'How we act along the way, and what we look for when we hire.'),
  dream: t('Dream', 'dream', 'An idea for one day, with no owner and no date yet.'),
  plan10: t('10-year plan', 'ten', 'What the community needs and we have the passion to do, even if we can’t see how yet.'),
  plan3: t('3-year plan', 'three', 'What is now within reach: the people and the means are in sight.'),
  plan1: t('1-year plan', 'one', 'The calendar for the year, locked in at the annual summit.'),
  goal: t('Goal', 'goal', 'The number a project must reach by the end of the quarter. Always a number.'),

  cadence: t('Cadence', 'cadence', 'How often a project comes around: daily, weekly, monthly, annually or one time.'),
  keydate: t('Key date', 'date', 'The day it happens. It can be a Hebrew date, an English date or a Chabad date.'),
  quarter: t('Quarter', 'quarterly', 'One of four parts of the year, each closing after a big event. Quarter 1 starts after Gimmel Tammuz.'),
  planning: t('Planning number', 'plan', 'A goal for the preparation itself, set in the quarter before the event.'),
  ontrack: t('On track', 'track', 'The owner expects to reach the goal by the end of the quarter.'),
  offtrack: t('Off track', 'off', 'At this pace the goal will be missed, so the team adds tasks to bring it back.'),
  priority: t('Priority', 'priority', 'A project the team puts first this quarter. It shows at the top of every list.'),
  active: t('Active', 'active', 'Running now. It comes up in meetings.'),
  inactive: t('Inactive', 'inactive', 'Resting. It stays on the dashboard but does not come up in meetings.'),

  passion: t('Passion', 'passion', 'How much the work gives you energy.'),
  competence: t('Competence', 'competence', 'How good you are at doing it.'),
  alignment: t('Alignment', 'alignment', 'How well a piece of work fits the person who owns it. Every item has one score.'),
  aligned: t('Aligned', 'alignment', 'High passion, high competence'),
  misaligned: t('Misaligned', 'alignment', 'Low passion, low competence'),

  touch: t('Touch', 'touch', 'One moment of contact with Chabad, big or small: an event, a call, a meeting, a campaign.', true),
  kamus: t('Kamus', 'kamus', 'How many touches a person has had.', true),
  eichus: t('Eichus', 'eichus', 'How deep the connection goes, on five levels.', true),
  level1: t('Unaffiliated', 'eichus', 'A beginner, not officially part of the community yet.', true),
  level2: t('Annual', 'eichus', 'Comes once or twice a year: Yom Kippur, a yahrzeit, Yizkor.', true),
  level3: t('Engaged', 'eichus', 'Takes part in programs every month or every week.', true),
  level4: t('Educated', 'eichus', 'Learned in our mission and in Chassidus. Thinks with us.', true),
  level5: t('Ambassador', 'eichus', 'Goes out on mivtzoim, teaches others and represents the Mosed.', true),

  mosed: t('Mosed', 'mosed', 'The Chabad House as a whole: its people, its work and its mission.'),
  mos: t('MOS', 'mos', 'Mosed Operating System. This app, and the way of working behind it.'),
  missiondoc: t('Mission document', 'debrief', 'A page that spells out the vision and mission of one project.'),
  library: t('Systems library', 'library', 'Where every system is kept, ready to follow.'),
  shelf: t('The shelf', 'product', 'Where finished products live, ready for anyone to use again.'),
};

export const isTerm = (id: string) => Object.prototype.hasOwnProperty.call(TERMS, id);
