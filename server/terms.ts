// Every term in MOS, what it means, and an example. This is the wording MOS comes with; a Mosed can reword any of it on the Definitions page.
// MOS uses its own words: nothing here is taken from EOS.

export interface Term { name: string; icon: string; text: string; example: string; directorsOnly?: boolean }

const t = (name: string, icon: string, text: string, example = '', directorsOnly?: boolean): Term => ({ name, icon, text, example, directorsOnly });

export const TERMS: Record<string, Term> = {
  owner: t('Owner', 'owner', 'The one person responsible for seeing a project or a task through to the end and getting the result.', ''),
  role: t('Role', 'role', 'A collection of ownerships that are similar in nature.', ''),
  position: t('Position', 'position', 'A constellation of roles held together by one person.', ''),
  department: t('Department', 'department', 'A major division of the Mosed, with its own owner and color. Every project sits in one.', 'Youth, owned by Rivky.'),
  superdirector: t('Super director', 'summit', 'Sets the Mosed up, leads its workshop and decides how the workshop goes. Sits above the directors.', 'Mendel opens the workshop for a new Mosed.'),
  director: t('Director', 'director', 'One of the people who lead the Mosed. Directors decide who holds which role and have the final call.', 'Mendel and Chaya.'),
  temporary: t('Temporary role', 'temp', 'A role its holder is looking to hand to someone else.', 'Mendel runs Communications until someone else can take it.'),

  item: t('Item', 'item', 'Any piece of work on the dashboard. It has one owner, sits in one department, and is always one of five types.', 'The Purim party, the new website, the welcome packet.'),
  project: t('Project', 'project', 'Work with a date and a team. It can come around daily, weekly, monthly or annually.', 'Purim party'),
  infrastructure: t('Infrastructure', 'infra', 'Work behind the scenes that everything else stands on.', 'New website'),
  product: t('Product', 'product', 'Something made once that then stays on the shelf, ready to use.', 'Welcome packet'),
  campaign: t('Campaign', 'campaign', 'A marketing push to bring one message to many people.', 'School enrollment'),
  system: t('System', 'system', 'The set way we do something, written step by step so anyone can do it the same way.', 'Welcoming a new family'),

  task: t('Task', 'task', 'A one-off thing to do. It has one owner and a time frame, and once it is done, it is done.', 'Book the hall for the Purim party.'),
  routine: t('Routine', 'routine', 'A task that keeps coming back, on a rhythm of its own.', ''),
  rolled: t('Rolled over', 'late', 'A task not done on time moves to next week. After three misses, it is suggested as an issue.', 'Calling the caterer was due last week, so it is on this week’s list.'),
  subtask: t('Subtask', 'subtask', 'One slice of a task or a routine, with its own time frame. It stays with the same owner.', 'This week, get three prices. Next week, sign the contract.'),
  template: t('Template', 'template', 'The saved list of routines a project starts with each time it comes back. It gets better every year.', 'Pesach Seder: book the hall, order the matzah, send the invitations.'),
  personal: t('Personal task', 'personal', 'A task on your own list, for your own week. Only you see it.', 'Prepare my class for Shabbos.'),

  summit: t('Annual summit', 'summit', 'To decide what we are doing this year, and when.', 'The Purim party is on for 14 Adar. The Teen Shabbaton comes off this year.'),
  quarterly: t('Quarterly meeting', 'quarterly', 'To pivot where we need to, and set the goals for the quarter.', 'Hebrew School sign-ups were slow, so it moves to Sundays. The goal: 45 students.'),
  weekly: t('Weekly meeting', 'weekly', 'To see where everything stands, and move it forward.', 'The Purim party is off track, so Rivky will call ten families by Thursday.'),
  tracking: t('Tracking', 'track', 'The step where every project with a goal is marked on track or off track by its owner.', 'Yossi marks the Hebrew School enrollment on track.'),
  pivot: t('Pivot', 'pivot', 'A change of course for the quarter ahead: what we push, what we change and what we stop.', 'Hebrew School moves from Wednesdays to Sundays.'),
  issue: t('Issue', 'issue', 'Anything that needs to be talked through. Anyone can add one at any time. The team ranks them and solves them from the top.', 'Friday night dinner is running out of room.'),
  debrief: t('Debrief', 'debrief', 'A short look back once a project is over: what worked, what to change, and what goes into next year’s template.', 'Chanukah lighting: the music worked. Next year, start half an hour earlier.'),

  vision: t('Vision', 'vision', 'Where we are headed: the community we are working to bring about.', 'Every Jew in Long Beach feels at home at the Chabad House.'),
  mission: t('Mission', 'mission', 'What we do, every day, to get there.', 'Bring Yiddishkeit to every Jew we meet, one mitzvah at a time.'),
  values: t('Values', 'values', 'How we act along the way, and what we look for when we hire.', 'Every person matters. We never judge.'),
  dream: t('Dream', 'dream', 'An idea for one day, with no owner and no date yet. It goes up on the dream board.', 'A place where every teen in town belongs.'),
  plan10: t('10-year plan', 'ten', 'What the community needs and we have the passion to do, even if we can’t see how yet.', 'A second couple, just for the teens.'),
  plan3: t('3-year plan', 'three', 'What is now within reach: the people and the means are in sight.', 'A youth director, and a teen night every week.'),
  plan1: t('1-year plan', 'one', 'The calendar for the year, locked in at the annual summit.', 'A teen night every month, starting after Tishrei.'),
  goal: t('Goal', 'goal', 'The actual number a project must reach by the end of the quarter.', '20 teens at teen night.'),

  rhythm: t('Rhythm', 'rhythm', 'How often an item comes around: daily, weekly, monthly, seasonal, annual, one-time or as needed. Seasonal runs for part of the year, then rests. As needed has no schedule and starts when someone needs it.', 'Friday night dinner is weekly. JLI is seasonal. A bris is as needed.'),
  keydate: t('Key date', 'date', 'The day it happens. It can be a Hebrew date, an English date or a Chabad date.', 'Purim party: 14 Adar.'),
  quarter: t('Quarter', 'quarterly', 'One of four parts of the year. Each one closes after a big event, so the team can regroup.', ''),
  planning: t('Planning number', 'plan', 'A goal for the preparation itself, set in the quarter before the event.', 'Purim party: 10 sponsors by the end of Quarter 2.'),
  ontrack: t('On track', 'track', 'The owner expects to reach the goal by the end of the quarter.', 'Pesach Seder: reservations are coming in toward 80 guests.'),
  offtrack: t('Off track', 'off', 'At this pace the goal will be missed, so the team adds tasks to bring it back.', 'Teen Shabbaton: the flyer is late and sign-ups are slow.'),
  priority: t('Priority', 'priority', 'A project the team puts first this quarter. It shows at the top of every list.', 'The Purim party, in Quarter 3.'),
  active: t('Active', 'active', 'Running now. It comes up in meetings.', 'Hebrew School, during the school year.'),
  inactive: t('Inactive', 'inactive', 'Resting. It stays on the dashboard but does not come up in meetings.', 'Summer day camp, until it is time to plan it in Quarter 4.'),

  passion: t('Passion', 'passion', 'How empowering or draining an item or a task is for you.', 'Teen trips leave Rivky full of energy: 50.'),
  competence: t('Competence', 'competence', 'How good you are at an item or a task.', 'Rivky runs them well and is still learning: 30.'),
  alignment: t('Alignment', 'alignment', 'How well a piece of work fits the person who owns it. Every item has one score.', 'Rivky and the Teen Shabbaton: 80.'),
  aligned: t('Aligned', 'alignment', 'High passion, high competence', 'Rivky loves teen trips and runs them well.'),
  passionzone: t('Passion zone', 'passion', 'High passion, low competence', 'Yossi loves writing the newsletter and is still learning how.'),
  competencezone: t('Competence zone', 'competence', 'High competence, low passion', 'Mendel keeps the accounts well and finds them draining.'),
  misaligned: t('Misaligned', 'alignment', 'Low passion, low competence', 'Building repairs drain Chaya and are not her strength.'),

  touch: t('Touch', 'touch', 'One moment of contact with Chabad, big or small: an event, a call, a meeting, a campaign.', 'Sarah came to the Chanukah lighting.', true),
  kamus: t('Kamus', 'kamus', 'How many touches a person has had.', 'Sarah has 9 touches this year.', true),
  eichus: t('Eichus', 'eichus', 'How deep the connection goes, on six levels.', 'Sarah is moving from Annual (2) to Engaged (3).', true),
  level0: t('Lead', 'eichus', 'A Jew living in our community who we know about but have had no connection with yet.', 'A family that moved in on the next block. We have not met them.', true),
  level1: t('Unaffiliated', 'eichus', 'Not affiliated with us or part of our programs yet, but the connection has begun. These are the first touches.', 'The man you put on tefillin with on mivtzoim.', true),
  level2: t('Annual', 'eichus', 'Believes in the Mosed and is happy we are in town, but only drops in occasionally. We are not part of their rhythm.', 'Comes for Yom Kippur, or for a yahrzeit.', true),
  level3: t('Engaged', 'eichus', 'Sees the Mosed as part of their life. We are in their weekly or monthly rhythm.', 'Comes to Torah class every week.', true),
  level4: t('Educated', 'eichus', 'Understands what we are about and what our mission is. Their mind is with us.', 'Learns Chassidus, and can explain to a friend why we do what we do.', true),
  level5: t('Ambassador', 'eichus', 'Carries the mission to others and represents the Mosed.', 'Goes out on mivtzoim and teaches others.', true),

  mosed: t('Mosed', 'mosed', 'The Chabad House as a whole: its people, its work and its mission.', ''),
  mos: t('MOS', 'mos', 'Mosed Operating System. This app, and the way of working behind it.', 'The weekly meeting, run from one screen.'),
  missiondoc: t('Mission document', 'debrief', 'A page that spells out the vision and mission of one project.', 'Purim party: why we hold it, and who it is for.'),
  library: t('Systems library', 'library', 'Where every system is kept, ready to follow.', 'Setting up Friday night dinner, in 11 steps.'),
  shelf: t('The shelf', 'product', 'Where finished products live, ready for anyone to use again.', 'The welcome packet, ready for the next new family.'),
};

export const isTerm = (id: string) => Object.prototype.hasOwnProperty.call(TERMS, id);

/** What can be reworded: a term's definition under its own id, and its example under "<id>.example". */
export function wording(key: string): { term: Term; original: string; label: string } | null {
  const [id, part, ...rest] = key.split('.');
  if (!isTerm(id) || rest.length || (part !== undefined && part !== 'example')) return null;
  const term = TERMS[id];
  if (part && !term.example) return null;
  return { term, original: part ? term.example : term.text, label: part ? `example for ${term.name}` : `definition of ${term.name}` };
}
