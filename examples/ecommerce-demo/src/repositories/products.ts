import { products } from '../config/database';
export const product = (sku: string) => products.get(sku)!;
