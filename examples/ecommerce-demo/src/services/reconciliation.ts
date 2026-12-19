import { receipt } from './paymentService';
import { track } from './audit';
export function reconcile(id: string) {
  track(id);
  return receipt(id).amount;
}
