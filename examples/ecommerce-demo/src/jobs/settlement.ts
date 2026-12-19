import { reconcile } from '../services/reconciliation';
export const settle = (ids: string[]) => ids.map(reconcile);
