// The starter set: a typical Chabad House's departments, roles and projects.
// It is loaded once at setup, all held by the first director, and then edited to fit the Mosed.

export type StarterItem = [name: string, type: string, rhythm: string, keyDate?: string];
export type StarterRole = [role: string, items: StarterItem[]];

export const STARTER: Array<[department: string, color: string, roles: StarterRole[]]> = [
  ['Shabbos and Yom Tov', '#2447C9', [
    ['Farbrengens', [['Yud Shevat farbrengen', 'Project', 'Annual', 'H:10 Shevat'], ['Gimmel Tammuz farbrengen', 'Project', 'Annual', 'H:3 Tamuz']]],
    ['Yom Tov meals', [['Rosh Hashanah dinner', 'Project', 'Annual', 'H:1 Tishri'], ['Pesach Seder', 'Project', 'Annual', 'H:15 Nisan']]],
    ['Yom Tov programs', [['Yom Kippur services', 'Project', 'Annual', 'H:10 Tishri'], ['Sukkah party', 'Project', 'Annual', 'H:17 Tishri'], ['Chanukah lighting', 'Project', 'Annual', 'H:25 Kislev'], ['Shavuos ice cream party', 'Project', 'Annual', 'H:6 Sivan']]],
    ['Shabbos host', [['Friday night dinner', 'Project', 'Weekly'], ['Shabbos kiddush', 'Project', 'Weekly']]],
    ['Gabbai', [['Morning minyan', 'Project', 'Daily']]],
  ]],
  ['Education', '#0B7285', [
    ['School director', [['Hebrew School', 'Project', 'Monthly'], ['Model matzah bakery', 'Project', 'Annual', 'H:1 Nisan']]],
    ['Adult classes', [['Torah class', 'Project', 'Weekly'], ['JLI', 'Project', 'Seasonal'], ['Moshiach Education and Awareness', 'Project', 'Monthly']]],
  ]],
  ['Youth', '#B45309', [
    ['Youth events', [['Purim party', 'Project', 'Annual', 'H:14 Adar'], ['Lag BaOmer parade', 'Project', 'Annual', 'H:18 Iyar']]],
    ['CKids director', [['CKids', 'Project', 'Monthly']]],
    ['CTeen director', [['CTeen', 'Project', 'Monthly']]],
    ['Camp director', [['Summer day camp', 'Project', 'Annual', 'H:15 Tamuz']]],
  ]],
  ['Development', '#6D3FB0', [
    ['Newcomers', [['Welcome packet', 'Product', 'One-time']]],
    ['Donor care', [['Thank-you calls', 'Campaign', 'One-time']]],
  ]],
  ['Operations', '#4A5464', [
    ['Communications', [['Website', 'Infrastructure', 'One-time']]],
    ['Building', []],
    ['Office', []],
  ]],
];
