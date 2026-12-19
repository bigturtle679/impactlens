import { orders } from '../config/database';
export const saveOrder = (id: string, sku: string) => orders.set(id, sku);
