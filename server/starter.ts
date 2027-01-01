// A typical Chabad House: its departments, the roles in them, and what each role looks after.
// Put together from what Chabad Houses list on Chabad.org's directory and on their own sites.
// A Mosed picks what fits and leaves the rest. Departments marked "extra" are for the ones that have them.

export type StarterItem = [name: string, type: string, rhythm: string, keyDate?: string];
export type StarterRole = [role: string, items: StarterItem[]];
export type StarterDepartment = [department: string, color: string, roles: StarterRole[], extra?: 'extra'];

export const STARTER: StarterDepartment[] = [
  ['Shul', '#2447C9', [
    ['Shul rabbi', [['Shabbos services', 'Project', 'Weekly'], ['Morning minyan', 'Project', 'Daily']]],
    ['Gabbai', [['Yahrzeit reminders', 'Infrastructure', 'Weekly'], ['Shabbos kiddush', 'Project', 'Weekly']]],
    ['Shabbos host', [['Friday night dinner', 'Project', 'Weekly'], ['Shabbos guests', 'Project', 'Weekly']]],
    ['Farbrengens', [['Yud-Tes Kislev farbrengen', 'Project', 'Annual', 'H:19 Kislev'], ['Yud Shevat farbrengen', 'Project', 'Annual', 'H:10 Shevat'], ['Yud-Aleph Nissan farbrengen', 'Project', 'Annual', 'H:11 Nisan'], ['Gimmel Tammuz farbrengen', 'Project', 'Annual', 'H:3 Tamuz']]],
  ]],
  ['Holidays', '#8A1F3D', [
    ['High Holidays', [['Rosh Hashanah services', 'Project', 'Annual', 'H:1 Tishri'], ['Shofar in the park', 'Project', 'Annual', 'H:2 Tishri'], ['Yom Kippur services', 'Project', 'Annual', 'H:10 Tishri']]],
    ['Sukkos and Simchas Torah', [['Lulav and esrog sale', 'Project', 'Annual', 'H:15 Tishri'], ['Sukkah party', 'Project', 'Annual', 'H:17 Tishri'], ['Simchas Torah', 'Project', 'Annual', 'H:23 Tishri']]],
    ['Chanukah and Purim', [['Public menorah lighting', 'Project', 'Annual', 'H:25 Kislev'], ['Purim party', 'Project', 'Annual', 'H:14 Adar'], ['Mishloach manos packages', 'Product', 'Annual', 'H:14 Adar']]],
    ['Pesach to Shavuos', [['Shmurah matzah delivery', 'Campaign', 'Annual', 'H:14 Nisan'], ['Selling the chametz', 'System', 'Annual', 'H:14 Nisan'], ['Pesach Seder', 'Project', 'Annual', 'H:15 Nisan'], ['Lag BaOmer barbecue', 'Project', 'Annual', 'H:18 Iyar'], ['Shavuos ice cream party', 'Project', 'Annual', 'H:6 Sivan']]],
  ]],
  ['Adult Education', '#0B7285', [
    ['Torah classes', [['Weekly Parsha class', 'Project', 'Weekly'], ['Tanya class', 'Project', 'Weekly'], ['Lunch and Learn', 'Project', 'Monthly'], ['One-on-one learning', 'Project', 'As needed']]],
    ['JLI instructor', [['JLI courses', 'Project', 'Seasonal'], ['JLI course sign-ups', 'Campaign', 'As needed'], ['JLI Retreat', 'Project', 'Annual']]],
    ['Moshiach education', [['Moshiach Education and Awareness', 'Project', 'Monthly']]],
  ]],
  ['Youth', '#B45309', [
    ['CKids director', [['CKids', 'Project', 'Monthly'], ['Shabbos kids program', 'Project', 'Weekly'], ['Model matzah bakery', 'Project', 'Annual', 'H:1 Nisan'], ['Mommy and Me', 'Project', 'Seasonal']]],
    ['CTeen director', [['CTeen', 'Project', 'Monthly'], ['CTeen Shabbaton', 'Project', 'Annual']]],
    ['Bar and Bat Mitzvah teacher', [['Bar and Bat Mitzvah lessons', 'Project', 'As needed'], ['Bat Mitzvah Club', 'Project', 'Seasonal']]],
  ]],
  ['Hebrew School', '#14613A', [
    ['School director', [['Hebrew School', 'Project', 'Weekly'], ['Curriculum and school calendar', 'Infrastructure', 'Annual'], ['Hiring teachers', 'System', 'As needed'], ['End-of-year celebration', 'Project', 'Annual']]],
    ['School enrollment', [['Hebrew School enrollment', 'Campaign', 'Annual']]],
  ]],
  ['Camp', '#9A3412', [
    ['Camp director', [['Camp Gan Israel', 'Project', 'Annual', 'H:15 Tamuz'], ['Winter camp', 'Project', 'Annual'], ['Hiring counselors', 'Project', 'Annual']]],
    ['Camp enrollment', [['Camp sign-ups', 'Campaign', 'Annual']]],
  ]],
  ['Women', '#9C2257', [
    ['Women’s programs', [['Jewish Women’s Circle', 'Project', 'Monthly'], ['Rosh Chodesh Society', 'Project', 'Monthly'], ['Community challah bake', 'Project', 'Annual']]],
  ]],
  ['Rabbi Services', '#3F3D9E', [
    ['Visits and counseling', [['Counseling', 'System', 'As needed'], ['Hospital visits', 'System', 'As needed'], ['Home visits', 'System', 'As needed'], ['Prison visits', 'System', 'As needed']]],
    ['Simchas', [['Brises and baby namings', 'System', 'As needed'], ['Weddings', 'System', 'As needed'], ['Marriage classes', 'Project', 'As needed']]],
    ['Funerals and shiva', [['Funerals', 'System', 'As needed'], ['Shiva visits', 'System', 'As needed']]],
    ['Mezuzahs, tefillin and kosher homes', [['Mezuzah and tefillin checking', 'System', 'As needed'], ['Koshering a kitchen', 'System', 'As needed']]],
  ]],
  ['Community', '#1F6F78', [
    ['Newcomers', [['Welcoming a new family', 'System', 'As needed'], ['Welcome packet', 'Product', 'One-time']]],
    ['Mivtzoim', [['Friday mivtzoim', 'Project', 'Weekly']]],
    ['Caring for families', [['Meals for a family in need', 'System', 'As needed'], ['Food packages', 'Project', 'Monthly'], ['Holiday packages for seniors', 'Campaign', 'Annual']]],
    ['Volunteers', [['Finding volunteers', 'Campaign', 'As needed'], ['Volunteer thank-you evening', 'Project', 'Annual']]],
  ]],
  ['Fundraising', '#6D3FB0', [
    ['Donor care', [['Thank-you calls', 'System', 'As needed'], ['Monthly partners', 'Campaign', 'Monthly']]],
    ['Campaigns', [['Annual campaign', 'Campaign', 'Annual'], ['Annual dinner', 'Project', 'Annual'], ['Yizkor book', 'Product', 'Annual', 'H:10 Tishri'], ['Grants', 'Project', 'As needed']]],
  ]],
  ['Marketing', '#7A2E8A', [
    ['Communications', [['Weekly email', 'Infrastructure', 'Weekly'], ['Social media', 'Infrastructure', 'Daily'], ['WhatsApp group', 'Infrastructure', 'Daily'], ['Website', 'Infrastructure', 'One-time'], ['Making a flyer', 'System', 'As needed']]],
    ['Jewish calendar', [['Jewish art calendar', 'Product', 'Annual', 'H:1 Tishri']]],
  ]],
  ['Office', '#4A5464', [
    ['Office manager', [['Calls and messages', 'Infrastructure', 'Daily'], ['Contact list', 'Infrastructure', 'One-time'], ['Calendar for the year', 'Infrastructure', 'Annual']]],
    ['Bookkeeper', [['Bookkeeping', 'Infrastructure', 'Monthly'], ['Insurance and filings', 'Infrastructure', 'Annual']]],
  ]],
  ['Logistics', '#7A5C00', [
    ['Event setup', [['Running an event', 'System', 'As needed']]],
    ['Kitchen', [['Kitchen and catering', 'Infrastructure', 'Weekly']]],
    ['Supplies', [['Ordering supplies', 'Infrastructure', 'Weekly']]],
  ]],
  ['Building', '#5B4636', [
    ['Building manager', [['Cleaning', 'Infrastructure', 'Weekly'], ['Maintenance walk-through', 'Infrastructure', 'Monthly'], ['Repairs and improvements', 'Infrastructure', 'As needed']]],
    ['Security', [['Security', 'Infrastructure', 'Weekly']]],
  ]],

  ['Preschool', '#B0356B', [
    ['Preschool director', [['Preschool', 'Project', 'Daily'], ['Preschool enrollment', 'Campaign', 'Annual'], ['License and inspections', 'Infrastructure', 'Annual']]],
  ], 'extra'],
  ['Young Professionals', '#1D5FA8', [
    ['CYP director', [['CYP event', 'Project', 'Monthly'], ['CYP Shabbos dinner', 'Project', 'Monthly']]],
  ], 'extra'],
  ['Campus', '#2F6B2F', [
    ['Campus director', [['Student Shabbos dinner', 'Project', 'Weekly'], ['Table on campus', 'Project', 'Weekly'], ['Sinai Scholars', 'Project', 'Seasonal']]],
  ], 'extra'],
  ['Friendship Circle', '#C2410C', [
    ['Friendship Circle director', [['Friends at Home', 'Project', 'Weekly'], ['Holiday program for children with special needs', 'Project', 'Seasonal']]],
  ], 'extra'],
  ['Seniors', '#57534E', [
    ['Seniors director', [['Seniors’ club', 'Project', 'Monthly'], ['Nursing-home visits', 'Project', 'Weekly']]],
  ], 'extra'],
  ['Mikvah', '#0E7490', [
    ['Mikvah director', [['Mikvah appointments', 'System', 'As needed'], ['Mikvah upkeep', 'Infrastructure', 'Weekly']]],
  ], 'extra'],
  ['Kosher and Judaica', '#854D0E', [
    ['Store manager', [['Judaica store', 'Infrastructure', 'Daily'], ['Kosher food orders', 'Project', 'Weekly'], ['Challah orders', 'Project', 'Weekly']]],
  ], 'extra'],
];

export const TYPICAL = STARTER.filter((d) => !d[3]);

/** What the starter knows about something by its name. */
export const STARTER_ITEMS = new Map(STARTER.flatMap(([department, , roles]) => roles.flatMap(([role, items]) => items.map(([name, type, rhythm, date]) => [name.toLowerCase(), { name, type, rhythm, date: date || '', role, department }] as const))));
