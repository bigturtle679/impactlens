import { charge } from './paymentService';
import { reserve } from './inventoryService';
import { saveOrder } from '../repositories/orders';
import { send } from './notifications';
export function placeOrder(user: string, sku: string) {
  const price = reserve(sku);
  const payment = charge(user, price);
  saveOrder(payment.id, sku);
  send(user, 'Order placed');
  return payment.id;
}
