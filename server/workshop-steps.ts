// The workshop as MOS comes with it. The super director can reword, retime, reorder or switch off any step and add steps of their own;
// only what differs from this file is kept in the Sheet.

export type StepKind = 'mosed' | 'team' | 'list' | 'work' | 'tasks' | 'dates' | 'owners' | 'align' | 'levels' | 'agreed' | 'talk';
export interface Step { id: string; kind: StepKind; title: string; text: string; minutes: number; examples: string; directorsOnly?: boolean }

export const STEPS: Step[] = [
  { id: 'mosed', kind: 'mosed', title: 'Our Mosed', minutes: 10, text: 'Start with who we are: our name and look, where we are headed, what we do every day to get there, and the values we live by.', examples: '' },
  { id: 'team', kind: 'team', title: 'Our team', minutes: 5, text: 'Add everyone who runs the Mosed with you, and send each of them their sign-in link. From here on, everyone answers on their own phone.', examples: '' },
  { id: 'list', kind: 'list', title: 'Our list', minutes: 10, text: 'Fill the three lists together: 10 things we do, 10 dates on our calendar, and 10 people in our community. Whatever comes to mind first is right.', examples: 'Hebrew School\nFriday night dinner\nPurim party\nThe website\nThe welcome packet' },
  { id: 'work', kind: 'work', title: 'The work', minutes: 15, text: 'Take each thing on the list and decide what it is, and how often it comes around. Everyone answers first, then we look together.', examples: '' },
  { id: 'tasks', kind: 'tasks', title: 'Tasks and routines', minutes: 10, text: 'Think of the jobs behind the work. Is each one done once, or does it keep coming back?', examples: 'Book the hall\nSet up for kiddush\nOrder the matzah\nFix the front door\nSend the newsletter' },
  { id: 'dates', kind: 'dates', title: 'Dates', minutes: 10, text: 'Put every date in its quarter. An annual event is planned in the quarter before it.', examples: '' },
  { id: 'owners', kind: 'owners', title: 'Ownership', minutes: 15, text: 'Give everything one owner. Then group what is similar into roles, and give each role its department.', examples: '' },
  { id: 'align', kind: 'align', title: 'Alignment', minutes: 10, text: 'Warm up together on the sample lines. Then everyone scores the items they own: how empowering or draining it is, and how good they are at it. Your scores stay between you and the directors.', examples: '“I love it, and people say I’m great at it.” | Aligned\n“I do it well, but I don’t enjoy it.” | Competence\n“I can’t wait to do it. I’m still learning how.” | Passion\n“It drains me, and it isn’t my strength.” | Misaligned' },
  { id: 'levels', kind: 'levels', title: 'Our people', minutes: 10, directorsOnly: true, text: 'Give each person on the list the level that fits them today.', examples: '' },
  { id: 'agreed', kind: 'agreed', title: 'What we agreed', minutes: 5, text: 'Look over what the team decided, and the words worth going over again. Then finish, and it is all in your app.', examples: '' },
];
