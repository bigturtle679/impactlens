import { retry } from '../services/audit';
export const retryLatest = (queue: string[]) => (queue.length ? retry(queue.pop()!) : undefined);
