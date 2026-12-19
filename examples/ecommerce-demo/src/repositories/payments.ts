import { payments } from '../config/database';
import type { Payment } from '../models/payment';
export const record = (p: Payment) => payments.set(p.id, p);
export const lookup = (id: string) => payments.get(id)!;
export const ledger = (user: string) => [...payments.values()].filter((p) => p.user === user);
