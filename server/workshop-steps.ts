// The workshop as MOS comes with it, in two phases: the vision, and then the structure.
// The super director can reword, retime, reorder or switch off any step and add steps of their own; only what differs from this file is kept in the Sheet.

export type StepKind =
  | 'mosed' | 'talk' | 'vision' | 'mission' | 'values' | 'slogan' | 'plan10' | 'plan3' | 'plan1' // the vision
  | 'team' | 'theory' | 'list' | 'sort' | 'work' | 'rhythm' | 'dates' | 'roles' | 'owners' | 'align' | 'levels' | 'agreed'; // the structure
export interface Step {
  id: string; kind: StepKind; phase: 1 | 2; title: string; minutes: number;
  /** What the team reads. */ text: string;
  /** Questions that get people thinking, one on each line. */ prompts: string;
  /** What the list, the sample lines or the slides of this step hold, one on each line. */ examples: string;
  /** How we know it is right, one on each line. */ checks: string;
  /** For the one who leads. Nobody else sees it. */ notes: string;
}

export const PHASES: Record<number, [name: string, text: string]> = {
  1: ['Vision', 'Who we are, where we are going, and what it takes to get there.'],
  2: ['Structure', 'Who does what, and when. We learn it by playing it on our own work.'],
};

const lines = (...x: string[]) => x.join('\n');
const s = (phase: 1 | 2, kind: StepKind, id: string, minutes: number, title: string, text: string, more: Partial<Pick<Step, 'prompts' | 'examples' | 'checks' | 'notes'>> = {}): Step => ({ id, kind, phase, title, minutes, text, prompts: '', examples: '', checks: '', notes: '', ...more });

export const STEPS: Step[] = [
  // ---- Phase 1: Vision ----
  s(1, 'mosed', 'mosed', 5, 'Our Mosed', 'Our name, our logo and our color. From here on, the app is ours.', {
    notes: lines(
      'Say: Today has two phases. First the vision: who we are and where we are going. Then the structure: who does what, and when.',
      'Say: There are no wrong answers in the first. The second is a game, and somebody wins it.',
      'Have the logo ready on the computer before people arrive.',
      'Keep this page open on your phone. Nobody else sees it, and you can move the big screen from here. Press Play along to answer like everyone else.'),
  }),
  s(1, 'talk', 'welcome', 10, 'Why we’re here', 'Before we plan anything, we hear from everyone.', {
    prompts: lines('What first brought you to this Mosed?', 'Who is one person whose life is different because of it?', 'What do you want to be true by the time we finish today?'),
    notes: lines(
      'Go around the room. One minute each, and you go last.',
      'Write down the stories from the second question. You will come back to them for the mission and the values.',
      'Watch for: a report instead of a story. Ask: Who was it? What happened?',
      'Move on when everyone has spoken once.'),
  }),
  s(1, 'vision', 'vision', 30, 'Our vision', 'The community we are working to bring about, seen as if it were already here.', {
    prompts: lines(
      'It’s a Shabbos morning ten years from now, and everything worked. You walk in. What do you see?',
      'Who is in the room that isn’t here today?',
      'What does a Jewish family in our town do differently because of us?',
      'If we closed tomorrow, what would this town be missing?',
      'Moshiach comes, and he visits our town. What do we want to show him?'),
    examples: lines('We envision ', 'A community where ', 'Every Jew in our town '),
    checks: lines('Can you close your eyes and see it?', 'Is it about the community, and not about our building or our programs?', 'Would it still be true if every one of our programs changed?', 'Could a child repeat it?'),
    notes: lines(
      'Say: The vision is a picture. We are describing what we see, not what we do.',
      'Give each question two quiet minutes before anyone talks. The quiet ones will surprise you.',
      'Watch for: programs. When someone says “a bigger Hebrew School,” ask: And because of that, what is different in those homes?',
      'After the last question, everyone stars the answers that gave them a chill. Three stars each is plenty.',
      'Write it together from the starred answers. One person holds the pen. Do not polish commas as a group.',
      'Read it out loud, standing. Then go through the four questions under it.',
      'Move on when people nod before you finish reading.'),
  }),
  s(1, 'mission', 'mission', 30, 'Our mission', 'The vision is where we are going. The mission is what we do every day to get there.', {
    prompts: lines(
      'Who are we here for? Think of real people, not groups.',
      'What do we do for them that nobody else does?',
      'What is different about a person after a year with us?',
      'What does someone feel the first time they walk in?',
      'Finish the sentence: We exist so that…'),
    examples: lines('Our mission is to ', 'We are here to ', 'We exist so that '),
    checks: lines('Does it say who, what and how?', 'Would it help us say no to a good idea that isn’t ours?', 'Is it what we already do on a good day?', 'Can everyone here say it without looking?'),
    notes: lines(
      'Say: The vision we may never finish. The mission we can do this afternoon.',
      'Go back to the stories from the opening. Ask: What did we actually do for that person?',
      'Watch for: and, and, and. If there are three verbs, ask which one the others come from.',
      'A test that works: read it with another organization’s name in it. If it still fits, it isn’t ours yet.',
      'Move on when two people can say it back to you from memory.'),
  }),
  s(1, 'values', 'values', 45, 'Our values', 'How we act along the way, and what we look for when someone joins us. We leave with three to seven.', {
    prompts: 'Think of three people who show our Mosed at its best. Keep the names to yourself. What is it about them?',
    checks: lines('Will it still matter in ten years?', 'Can each of us remember a time someone here lived it?', 'Would we pass on a talented person who doesn’t have it?', 'Would we keep it even when it costs us?'),
    notes: lines(
      'Say: We aren’t inventing values today. We are finding the ones we already live by.',
      '1. Our best people. Five quiet minutes. Describe them, no names. This is what keeps the list honest.',
      '2. Choose. Everyone picks up to ten, from their own words and from the list. No talking yet.',
      '3. Bring together. Read the list from the most chosen down. Join words that mean the same to us, and let go of the ones nobody fights for. Get down to about twelve.',
      'Ask: If we kept only one of these two, which would it be? Most pairs settle themselves.',
      '4. Vote. Five votes each, all at once, so nobody follows the boss. You vote last.',
      '5. Say it our way. Take the top few through the four questions. One “no” and it goes back. Then put it in our own words, with what it looks like here.',
      'Watch for: words every organization has, like “excellence.” Ask: What do we do that shows it? Use that instead.',
      'Watch for: what we wish we were. It can go in the 10-year plan. It isn’t a value yet.',
      'Three is enough. Seven is the most. If you are stuck between six and five, choose five.'),
  }),
  s(1, 'slogan', 'slogan', 10, 'In one line', 'Who we are in a few words, and then in one paragraph.', {
    prompts: lines('You are in an elevator with someone who has never heard of us. What do you say?', 'What do people already say about us when we aren’t in the room?', 'Only three words. Which three?'),
    notes: lines('Keep it light. This one should be fun, right after the values.', 'If nothing clicks in ten minutes, move on. The line often comes at the end of the day.', 'The paragraph can be written later by one person, from the vision and the mission.'),
  }),
  s(1, 'plan10', 'plan10', 30, 'The 10-year plan', 'What our community needs and we have the passion to do, even if we can’t see how yet.', {
    prompts: lines(
      'What does our community need that nobody is giving it?',
      'What would you start tomorrow if you knew it couldn’t fail?',
      'Which thing we do today should be ten times its size?',
      'Who will lead what in ten years? What are they doing today?',
      'What do we have by then that we don’t have now: a building, a team, a school?'),
    checks: lines('Does it scare us a little?', 'Does it bring the vision closer?', 'Is somebody in this room burning to do it?'),
    notes: lines(
      'Say: Two things make a 10-year plan. Our community needs it, and we have the passion for it. How we get there is not today’s question.',
      'Watch for: “We can’t afford that.” Say: Good. Write it down.',
      'Watch for: small. If it could be done by next summer, save it for the 1-year plan.',
      'Put in no more than ten. If everything is in, nothing is.',
      'Anything that doesn’t make it goes on the dream board, so nobody’s dream is lost.'),
  }),
  s(1, 'plan3', 'plan3', 25, 'The 3-year plan', 'What is now within reach: the people and the means are in sight.', {
    prompts: lines(
      'Look at the 10-year plan. What has to be standing three years from now for it to happen?',
      'Which of these already has a person who wants it?',
      'Give it a number. How many people, how often, by when?',
      'What would we have to stop doing to make room for it?'),
    checks: lines('Do we know who would do it?', 'Can we see where the money would come from?', 'Will we be able to tell whether it happened?'),
    notes: lines(
      'Say: In ten years we dream. In three years we can see it.',
      'Take the 10-year plan line by line. Ask: What is the first real piece of this?',
      'Push for numbers. “More teens” is a wish. “Forty teens every month” is a plan.',
      'Watch for: everything landing on one person. Ask who else, or what goes.',
      'Five to seven lines is plenty.'),
  }),
  s(1, 'plan1', 'plan1', 25, 'The 1-year plan', 'The calendar: what we are doing this year, and when.', {
    prompts: lines('What from the 3-year plan starts this year?', 'Which ten dates would people miss if we skipped them?', 'What did we do last year that we shouldn’t do again?'),
    checks: lines('Does every line have a date?', 'Is there a quarter with too much in it?', 'Did we leave ourselves time to plan?'),
    notes: lines(
      'Say: The 1-year plan is the calendar. If it isn’t on a date, it isn’t happening.',
      'Start with ten dates. They drop into their quarters by themselves.',
      'Point at the fullest quarter. Ask: What moves, and what goes?',
      'Say: An annual event is planned in the quarter before it. So look at what the quarter before is already carrying.',
      'This closes the first phase. Read the vision out loud once more, and take a real break.'),
  }),

  // ---- Phase 2: Structure ----
  s(2, 'team', 'team', 10, 'Get the app', 'Open your link, choose a PIN, and you’re in. Everything from here happens on your phone.', {
    notes: lines(
      'Get each person’s link and send it to them on WhatsApp, or hold up the screen.',
      'On an iPhone: Share, then Add to Home Screen. On Android: the menu, then Add to Home screen.',
      'Put anyone without a phone next to someone with one. They can play as a pair.',
      'Move on when everyone here says Joined.'),
  }),
  s(2, 'theory', 'theory', 15, 'How it works', 'A little theory, and then we play.', {
    examples: lines(
      'An operating system is a set of definitions | When all of us use the same words in the same way, most of the work is done. Running it comes second.',
      'Everything we do is an item, a task or a routine | An item is a whole piece of work. Tasks and routines are what get it done. | item, task, routine',
      'An item is one of five kinds | Each kind is run differently, so we have to agree on which it is. | project, infrastructure, product, campaign, system',
      'Every item has a rhythm | It tells us when to plan, when to run and when to rest. | rhythm',
      'Nothing is without an owner | One person sees it through to the end. Others can help. | owner',
      'Ownerships make a role. Roles make a position | Similar things go together in a role. The roles one person holds are their position. | owner, role, position',
      'The year has four quarters | Each one closes after a big event, so we can breathe and look again. | quarter, goal',
      'Three meetings keep it moving | The summit sets the dates, the quarterly changes course, and the weekly keeps track. | summit, quarterly, weekly',
      'The right person is the one it fits | We ask two things: does it give you energy, and are you good at it? | passion, competence, alignment'),
    notes: lines(
      'Say: The biggest step is that we all define things the same way. How we run it is the second step.',
      'One minute a slide. Give one example of your own on each, from this Mosed.',
      'Don’t take questions on the hard cases yet. Say: Hold that one for the game.',
      'The slide people fight over is the five kinds. Good. The next games are about exactly that.'),
  }),
  s(2, 'list', 'list', 10, 'Ten, ten and ten', 'Ten things that have to get done, ten roles and ten real people. Whatever comes to mind first is right.', {
    examples: lines('Hebrew School', 'Friday night dinner', 'Ordering the matzah', 'The website', 'The welcome packet', 'Setting up for kiddush', 'Koshering a kitchen'),
    notes: lines(
      'Everyone adds from their own phone. Three minutes, all at once, and make it loud.',
      'Things to do: mix big and small. “Purim” and “buy cups” both belong here. That is what makes the first game work.',
      'Roles: what people look after, such as Gabbai, Camp director, Donor care. Not names.',
      'People: real people from the community. Pick ones who are very different from each other.',
      'If the room is slow, bring some in from a typical Chabad House.'),
  }),
  s(2, 'sort', 'sort', 10, 'Item, task or routine?', 'Is it a whole piece of work, or something we do to get one done?', {
    notes: lines(
      'Say: Ask yourself, could this have tasks of its own? Then it’s an item. Is it done once? A task. Does it keep coming back? A routine.',
      'Press Start the clock, let everyone answer, then show the answers.',
      'When the room splits, don’t decide right away. Ask one person from each side to say why.',
      'For a task or a routine, choose what it’s part of.'),
  }),
  s(2, 'work', 'work', 15, 'What kind of item?', 'Five kinds. Every item is exactly one of them.', {
    notes: lines(
      'Project: it has a date and a team. Infrastructure: everything else stands on it. Product: made once, then on the shelf. Campaign: one message to many people. System: the set way we do something.',
      'The one people mix up is a project and a system. Ask: Are we running it, or writing down how it’s run?',
      'Something can look like two kinds. Hebrew School is a project. Hebrew School sign-ups are a campaign. Split it into two items.'),
  }),
  s(2, 'rhythm', 'rhythm', 10, 'How often?', 'How often does it come around?', {
    notes: lines(
      'The two people forget are Seasonal and As needed. Seasonal runs for part of the year and then rests, like JLI. As needed starts when someone needs it, like a bris.',
      'Watch for: everything being called monthly. Ask: Did it really happen every month last year?'),
  }),
  s(2, 'dates', 'dates', 5, 'Which quarter?', 'Put every date in the quarter it happens in.', {
    notes: lines('Quick round. The app knows the right answer, so nobody can argue.', 'Say: It happens in this quarter. So in which quarter do we plan it? The one before.'),
  }),
  s(2, 'roles', 'roles', 15, 'Which role?', 'A role is a collection of things that belong together. Which role does each one go to?', {
    notes: lines(
      'Say: Forget who does it today. Ask what it’s similar to.',
      'If nothing fits, we’re missing a role. Add it.',
      'If one role ends up with everything, it’s two roles. Split it.'),
  }),
  s(2, 'owners', 'owners', 15, 'Take ownership', 'Who sees it through to the end? Every role gets one name.', {
    notes: lines(
      'This is the heart of the day. Slow down.',
      'Read a role and what’s in it. Whoever wants it presses I want this on their phone.',
      'One name only. When two people want it, ask who would lose sleep over it.',
      'Nobody wants it? Say so out loud, and mark it. That is your first hire.',
      'Then give each person’s roles a position name, if they have one.',
      'When you move on, it all goes into the dashboard.'),
  }),
  s(2, 'align', 'align', 15, 'How does it feel?', 'Does it give you energy, and are you good at it? Warm up together, and then score what you own.', {
    examples: lines('“I love it, and people say I’m great at it.” | Aligned', '“I do it well, but I don’t enjoy it.” | Competence', '“I can’t wait to do it. I’m still learning how.” | Passion', '“It drains me, and it isn’t my strength.” | Misaligned'),
    notes: lines(
      'Say: This isn’t a grade. It’s about you and this piece of work, and it changes.',
      'Play the sample lines together. Then it goes quiet, and everyone scores their own.',
      'Only the directors see the scores. Say it twice.',
      'Go first with something of yours that drains you. It makes it safe.'),
  }),
  s(2, 'levels', 'levels', 15, 'Who is where?', 'How close is someone to the Mosed? Warm up on the sample people first.', {
    examples: lines(
      'A family that just moved in on the next block. We haven’t met them. | Lead',
      'The man who put on tefillin with you outside the bakery last Friday. | Unaffiliated',
      'Comes every Yom Kippur, and sends a check in December. | Annual',
      'At the Torah class every week, and at most of the kiddushes. | Engaged',
      'Learns Chassidus, and can explain what we’re about to a friend. | Educated',
      'Brings three friends to everything, and runs the Purim booth. | Ambassador'),
    notes: lines(
      'Say: We’re not ranking how good a Jew someone is. We’re asking how close the connection is, and what the next step could be.',
      'Everyone plays the sample people. The real names are for the directors only, on their phones, never on the big screen.',
      'For each real person, ask: What’s the one thing that would bring them one step closer?'),
  }),
  s(2, 'agreed', 'agreed', 5, 'What we agreed', 'What we decided today, who won, and what goes into the app.', {
    notes: lines('Announce the winner. Have a prize.', 'Read out the words to go over again. Those are the ones to practice next week.', 'Say when the first weekly meeting is, before anyone leaves the room.', 'Finish by reading the vision one more time.'),
  }),
];
/** The steps that are played for points. */
export const GAMES: StepKind[] = ['sort', 'work', 'rhythm', 'dates', 'roles', 'align', 'levels'];
