import { z } from 'zod';
import { sessions } from '../config/sessions';
export const authorize = (token: string) => z.string().parse(sessions.get(token));
