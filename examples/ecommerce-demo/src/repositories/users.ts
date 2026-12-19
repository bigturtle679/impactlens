import { users } from '../config/database';
export const email = (id: string) => users.get(id)!.email;
