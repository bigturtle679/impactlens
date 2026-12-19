import { reconcile } from './reconciliation';
import { events } from '../config/database';
export function track(id: string) {
  events.push(id);
}
export const retry = (id: string) => reconcile(id);
