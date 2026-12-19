import type { Payment } from '../models/payment';
import type { Product } from '../models/product';
import type { User } from '../models/user';
export const payments = new Map<string, Payment>();
export const products = new Map<string, Product>();
export const users = new Map<string, User>();
export const orders = new Map<string, string>();
export const events: string[] = [];
