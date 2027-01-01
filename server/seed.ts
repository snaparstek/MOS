// Writes the departments, roles and items of a typical Chabad House (starter.ts) into a new Mosed’s Sheet.

import { newId, type Store } from './store';
import type { Row } from './schema';
import { keyDateIn } from './api';
import { quartersOf } from './calendar';
import { TYPICAL } from './starter';

export async function seedStarterSet(store: Store, directorId: string, year: number) {
  const quarters = quartersOf(year);
  const departments: Row[] = [], allRoles: Row[] = [], allItems: Row[] = [];
  for (const [name, color, roles] of TYPICAL) {
    const department_id = newId();
    departments.push({ id: department_id, name, owner_id: directorId, color });
    for (const [roleName, items] of roles) {
      const role_id = newId();
      allRoles.push({ id: role_id, name: roleName, department_id, reports_to: '', holder_id: directorId, temporary: 'no' });
      for (const [itemName, type, rhythm, keyDate] of items) {
        const civil = keyDate ? keyDateIn(year, keyDate) : null;
        const live = civil ? quarters.find((q) => q.start <= civil && civil <= q.end)?.quarter : undefined;
        allItems.push({
          name: itemName, year: String(year), type, rhythm, department_id, role_id,
          active: 'yes', live_quarter: live ? String(live) : '', key_date: keyDate || '',
        });
      }
    }
  }
  // Three requests, however long the starter set grows.
  await store.insertMany('Departments', departments);
  await store.insertMany('Roles', allRoles);
  await store.insertMany('Items', allItems);
}
