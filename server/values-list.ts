// Values to choose from in the workshop. The words are the ones teams everywhere pick from, and some that belong to a Chabad House.
// Each has a few plain words of meaning, to get people talking. The Mosed says it in its own words at the end.

export const VALUE_GROUPS: Array<[group: string, values: Array<[name: string, meaning: string]>]> = [
  ['With people', [
    ['Warmth', 'People feel it the moment they walk in'], ['Kindness', 'We go out of our way'], ['Respect', 'Everyone’s dignity comes first'], ['Compassion', 'We feel it with them'],
    ['Generosity', 'We give first, and we give more'], ['Hospitality', 'There is always another seat'], ['Listening', 'We hear people before we answer'], ['Gratitude', 'We notice, and we say thank you'],
    ['Patience', 'People grow at their own pace'], ['Loyalty', 'We stay, in good times and hard ones'], ['Encouragement', 'We see what someone can become'], ['Judging favorably', 'We assume the best'],
    ['Belonging', 'Nobody is a guest here'], ['Personal attention', 'People, not crowds'],
  ]],
  ['Who we are', [
    ['Integrity', 'The same in private as in public'], ['Honesty', 'We tell the truth, kindly'], ['Trustworthy', 'You can count on our word'], ['Humility', 'It isn’t about us'],
    ['Courage', 'We do the right thing when it is hard'], ['Optimism', 'We expect it to work out'], ['Resilience', 'We get back up'], ['Sincerity', 'We mean it'],
    ['Selflessness', 'The mission before ourselves'], ['Discretion', 'What you tell us stays with us'], ['Fairness', 'The same for everyone'], ['Self-discipline', 'We do it without being asked'],
    ['Humor', 'We take the work seriously, not ourselves'], ['Calm', 'Steady when things get loud'],
  ]],
  ['How we work', [
    ['Accountability', 'We answer for what is ours'], ['Ownership', 'We see it through to the end'], ['Excellence', 'Good enough isn’t'], ['Reliability', 'It happens, every time'],
    ['Initiative', 'We don’t wait to be asked'], ['Follow-through', 'We finish what we start'], ['Hard work', 'We put in what it takes'], ['Focus', 'First things first'],
    ['Order', 'Everything has its place and its time'], ['Attention to detail', 'The small things count'], ['Resourcefulness', 'We find a way'], ['Professionalism', 'We do it properly'],
    ['Simplicity', 'We keep it clear'], ['Urgency', 'Today, not someday'],
  ]],
  ['As a team', [
    ['Teamwork', 'We win together'], ['Trust', 'We rely on each other'], ['Open communication', 'We say it to each other, not about each other'], ['Transparency', 'No surprises'],
    ['Healthy debate', 'We argue for the idea, then we agree'], ['Support', 'Nobody carries it alone'], ['Flexibility', 'We step in where we are needed'], ['Unity', 'One team, one direction'],
    ['Leadership', 'Each of us leads somewhere'], ['Celebrating each other', 'We notice the wins'],
  ]],
  ['How we grow', [
    ['Growth', 'Better than last year'], ['Curiosity', 'We ask before we assume'], ['Creativity', 'We find a fresh way in'], ['Innovation', 'We try what hasn’t been tried'],
    ['Always learning', 'Every one of us is a student'], ['Open to feedback', 'Tell us, we want to know'], ['Boldness', 'We think bigger than we are'], ['Adaptability', 'We change course when we need to'],
    ['Ambition', 'We aim high, for the right reasons'], ['Big-picture thinking', 'We plan for ten years, not ten days'],
  ]],
  ['Our Yiddishkeit', [
    ['Ahavas Yisroel', 'We love every Jew as they are'], ['Every Jew matters', 'We go to the ends of the earth for one person'], ['Simcha', 'We do it with joy'], ['Shlichus', 'We were sent here for a reason'],
    ['Mission-driven', 'The mission decides'], ['Mesiras nefesh', 'We give past the point of comfort'], ['Inspiring Torah learning', 'Torah that changes how you live'], ['Joyful mitzvahs', 'A mitzvah is a privilege'],
    ['Kiddush Hashem', 'How we act reflects on Him'], ['Bitachon', 'We do our part and trust Hashem with the rest'], ['Hiskashrus', 'We keep our bond with the Rebbe alive'], ['Living with Moshiach', 'We work with the goal in sight'],
    ['Mentschlichkeit', 'First, be a mentsch'], ['Without judgment', 'Come as you are'],
  ]],
];
export const VALUE_MEANING = new Map(VALUE_GROUPS.flatMap(([, v]) => v).map(([n, m]) => [n.toLowerCase(), m]));
export const MOST_VALUES = 7, FEWEST_VALUES = 3, PICKS = 10, VOTES = 5;
