import { z } from 'zod';

export const LANGUAGES = ['uk', 'cs', 'en'];
export const CURRENCIES = ['EUR', 'UAH', 'CZK', 'USD', 'PLN'];
export const PROPERTY_TYPES = ['apartment', 'studio', 'house', 'room', 'commercial'];
export const DEFAULT_CURRENCY = { uk: 'UAH', cs: 'CZK', en: 'EUR' };

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => !Number.isNaN(Date.parse(s)));

export const monthString = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8).max(200),
  name: z.string().trim().max(100).optional().default(''),
  language: z.enum(LANGUAGES).optional().default('en'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

export const profileSchema = z
  .object({
    name: z.string().trim().max(100),
    language: z.enum(LANGUAGES),
    currency: z.enum(CURRENCIES),
  })
  .partial();

export const propertySchema = z.object({
  name: z.string().trim().min(1).max(120),
  address: z.string().trim().min(1).max(200),
  type: z.enum(PROPERTY_TYPES),
  rooms: z.coerce.number().int().min(0).max(99),
  area: z.coerce.number().min(0).max(100000),
  rent: z.coerce.number().min(0).max(10000000),
});

export const tenantSchema = z
  .object({
    propertyId: z.string().min(1).max(64),
    name: z.string().trim().min(1).max(120),
    phone: z.string().trim().max(50).optional().default(''),
    email: z.union([z.literal(''), z.string().trim().email().max(200)]).optional().default(''),
    language: z.enum(LANGUAGES).optional().default('en'),
    leaseStart: isoDate,
    leaseEnd: isoDate,
    deposit: z.coerce.number().min(0).max(10000000).optional().default(0),
    payDay: z.coerce.number().int().min(1).max(28),
  })
  .refine((t) => t.leaseEnd > t.leaseStart);

export const paidSchema = z.object({ paidDate: isoDate.optional() });
export const generateSchema = z.object({ month: monthString.optional() });
