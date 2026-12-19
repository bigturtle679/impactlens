import { product } from '../repositories/products';
export function reserve(sku: string) {
  const item = product(sku);
  if (!item.stock) throw Error('Sold out');
  item.stock--;
  return item.price;
}
