import { record, lookup } from '../repositories/payments';
import { randomUUID } from 'node:crypto';
import type { Payment } from '../models/payment';
export const receipt = lookup;
export function charge(user: string, amount: number): Payment {
  const entry = { user, amount, id: randomUUID() };
  record(entry);
  return entry;
}
