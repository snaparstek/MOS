// Writes the starter set (starter.ts) into a new Mosed's Sheet.

import type { Store } from './store';
import { keyDateIn } from './api';
import { quartersOf } from './calendar';
import { STARTER } from './starter';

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
