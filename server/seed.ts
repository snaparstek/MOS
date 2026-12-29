// The starter set: a typical Chabad house's departments, roles and yearly items.
// It is loaded once at setup, all held by the first director, and then edited to fit the Mosed.

import type { Store } from './store';
import { keyDateIn } from './api';
import { quartersOf } from './calendar';

type SeedItem = [name: string, type: string, cadence: string, keyDate?: string];
type SeedRole = [role: string, items: SeedItem[]];

const STARTER: Array<[department: string, color: string, roles: SeedRole[]]> = [
  ['Shabbos and Yom Tov', '#2447C9', [
    ['Farbrengens', [['Yud Shevat farbrengen', 'Project', 'Annual', 'H:10 Shevat'], ['Gimmel Tammuz farbrengen', 'Project', 'Annual', 'H:3 Tamuz']]],
    ['Yom Tov meals', [['Rosh Hashanah dinner', 'Project', 'Annual', 'H:1 Tishri'], ['Pesach Seder', 'Project', 'Annual', 'H:15 Nisan']]],
    ['Yom Tov programs', [['Yom Kippur services', 'Project', 'Annual', 'H:10 Tishri'], ['Sukkah party', 'Project', 'Annual', 'H:17 Tishri'], ['Chanukah lighting', 'Project', 'Annual', 'H:25 Kislev'], ['Shavuos ice cream party', 'Project', 'Annual', 'H:6 Sivan']]],
    ['Shabbos host', [['Friday night dinner', 'Project', 'Weekly'], ['Shabbos kiddush', 'Project', 'Weekly']]],
    ['Gabbai', [['Morning minyan', 'Project', 'Daily']]],
  ]],
  ['Education', '#0B7285', [
    ['School director', [['Hebrew School', 'Project', 'Monthly'], ['Model matzah bakery', 'Project', 'Annual', 'H:1 Nisan']]],
    ['Adult classes', [['Torah class', 'Project', 'Weekly']]],
  ]],
  ['Youth', '#B45309', [
    ['Youth events', [['Purim party', 'Project', 'Annual', 'H:14 Adar'], ['Lag BaOmer parade', 'Project', 'Annual', 'H:18 Iyar']]],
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

export async function seedStarterSet(store: Store, directorId: string, year: number) {
  const quarters = quartersOf(year);
  for (const [name, color, roles] of STARTER) {
    const dept = await store.insert('Departments', { name, owner_id: directorId, color });
    for (const [roleName, items] of roles) {
      const role = await store.insert('Roles', { name: roleName, department_id: dept.id, reports_to: '', holder_id: directorId, temporary: 'no' });
      for (const [itemName, type, cadence, keyDate] of items) {
        const civil = keyDate ? keyDateIn(year, keyDate) : null;
        const live = civil ? quarters.find((q) => q.start <= civil && civil <= q.end)?.quarter : undefined;
        await store.insert('Items', {
          name: itemName, year: String(year), type, cadence, department_id: dept.id, role_id: role.id,
          active: 'yes', live_quarter: live ? String(live) : '', key_date: keyDate || '',
        });
      }
    }
  }
}
