import { email } from '../repositories/users';
import { deliver } from './mailAdapter';
export const send = (user: string, message: string) => deliver(email(user), message);
