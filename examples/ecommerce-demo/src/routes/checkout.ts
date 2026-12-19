import { placeOrder } from '../services/orderService';
import { authorize } from '../middleware/auth';
export const checkout = (token: string, sku: string) => placeOrder(authorize(token), sku);
