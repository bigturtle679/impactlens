import { receipt } from '../services/paymentService';
export const statements = (ids: string[]) => ids.map(receipt);
