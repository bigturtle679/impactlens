import { reverse } from '../services/refundService';
import { authorize } from '../middleware/auth';
export const refund = (token: string, id: string) => reverse(authorize(token), id);
