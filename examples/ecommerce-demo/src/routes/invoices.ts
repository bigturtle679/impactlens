import { receipt } from '../services/paymentService';
import { formatPrice } from '../utils/currency';
export const invoice = (id: string) => formatPrice(receipt(id).amount);
