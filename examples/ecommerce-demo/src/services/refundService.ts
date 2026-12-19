import { charge, receipt } from './paymentService';
import { send } from './notifications';
export function reverse(user: string, id: string) {
  const original = receipt(id);
  if (original.user !== user) throw Error('Owner mismatch');
  send(user, 'Refund requested');
  return charge(user, -original.amount);
}
