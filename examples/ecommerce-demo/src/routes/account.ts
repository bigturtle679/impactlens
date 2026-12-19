import { authorize } from '../middleware/auth';
import { ledger } from '../repositories/payments';
export const balance = (token: string) =>
  ledger(authorize(token)).reduce((sum, p) => sum + p.amount, 0);
