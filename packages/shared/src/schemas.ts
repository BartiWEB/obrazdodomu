import { z } from 'zod';
import { PrintConfigurationSchema } from './pricing';

// ---------- Auth ----------

export const EmailSchema = z.string().trim().toLowerCase().email('Nieprawidłowy adres e-mail').max(254);

/** Min. 10 znaków, litera i cyfra. Limit 128 chroni przed DoS na hashowaniu. */
export const PasswordSchema = z
  .string()
  .min(10, 'Hasło musi mieć co najmniej 10 znaków')
  .max(128, 'Hasło może mieć maksymalnie 128 znaków')
  .regex(/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]/, 'Hasło musi zawierać literę')
  .regex(/\d/, 'Hasło musi zawierać cyfrę');

export const RegisterSchema = z
  .object({
    email: EmailSchema,
    password: PasswordSchema,
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: 'Wymagana akceptacja regulaminu' }) }),
    marketingConsent: z.boolean().default(false),
    /** Rejestracja jako malarz (konto wymaga moderacji). */
    asArtist: z.boolean().default(false),
  })
  .strict();
export type RegisterInput = z.input<typeof RegisterSchema>;

export const LoginSchema = z
  .object({
    email: EmailSchema,
    password: z.string().min(1).max(128),
  })
  .strict();
export type LoginInput = z.infer<typeof LoginSchema>;

// ---------- Adres ----------

export const PolishPostalCodeSchema = z.string().trim().regex(/^\d{2}-\d{3}$/, 'Kod pocztowy w formacie 00-000');
export const PhoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^(\+48)?\d{9}$/, 'Nieprawidłowy numer telefonu'));

export const AddressSchema = z
  .object({
    fullName: z.string().trim().min(3).max(120),
    company: z.string().trim().max(160).optional(),
    nip: z
      .string()
      .trim()
      .regex(/^\d{10}$/, 'NIP: 10 cyfr')
      .optional(),
    street: z.string().trim().min(3).max(160),
    postalCode: PolishPostalCodeSchema,
    city: z.string().trim().min(2).max(80),
    country: z.literal('PL').default('PL'),
    phone: PhoneSchema,
  })
  .strict();
export type AddressInput = z.input<typeof AddressSchema>;

// ---------- Koszyk / checkout ----------

export const CartLineSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('PRINT'),
      /** Projekt/grafika z katalogu sklepu. */
      artworkId: z.string().cuid(),
      configuration: PrintConfigurationSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal('ORIGINAL'),
      /** Oryginalny obraz malarza — zawsze 1 sztuka. */
      originalId: z.string().cuid(),
    })
    .strict(),
]);
export type CartLine = z.infer<typeof CartLineSchema>;
export type CartLineInput = z.input<typeof CartLineSchema>;

export const SHIPPING_METHODS = ['INPOST_LOCKER', 'INPOST_COURIER', 'DPD', 'DHL', 'GLS'] as const;
export const ShippingMethodSchema = z.enum(SHIPPING_METHODS);
export type ShippingMethod = z.infer<typeof ShippingMethodSchema>;

export const CheckoutSchema = z
  .object({
    email: EmailSchema,
    lines: z.array(CartLineSchema).min(1).max(30),
    shippingAddress: AddressSchema,
    billingAddress: AddressSchema.optional(),
    shippingMethod: ShippingMethodSchema,
    /** Kod paczkomatu InPost, wymagany dla INPOST_LOCKER. */
    lockerCode: z
      .string()
      .trim()
      .regex(/^[A-Z0-9-]{3,16}$/)
      .optional(),
    notes: z.string().trim().max(1000).optional(),
    acceptTerms: z.literal(true),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.shippingMethod === 'INPOST_LOCKER' && !v.lockerCode) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['lockerCode'], message: 'Wybierz paczkomat' });
    }
  });
export type CheckoutInput = z.input<typeof CheckoutSchema>;

// ---------- Statusy ----------

export const ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'PAID',
  'IN_PRODUCTION',
  'PARTIALLY_SHIPPED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Oczekuje na płatność',
  PAID: 'Opłacone',
  IN_PRODUCTION: 'W realizacji',
  PARTIALLY_SHIPPED: 'Wysłane częściowo',
  SHIPPED: 'Wysłane',
  DELIVERED: 'Dostarczone',
  CANCELLED: 'Anulowane',
  REFUNDED: 'Zwrócone',
};

export const PRINT_JOB_STATUSES = ['QUEUED', 'FILES_READY', 'SENT_TO_PARTNER', 'IN_PRINT', 'SHIPPED', 'FAILED'] as const;
export type PrintJobStatus = (typeof PRINT_JOB_STATUSES)[number];

/** Aktualizacja statusu przez drukarnię partnerską. */
export const PrintPartnerStatusUpdateSchema = z
  .object({
    status: z.enum(['IN_PRINT', 'SHIPPED']),
    carrier: ShippingMethodSchema.optional(),
    trackingNumber: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9-]{6,40}$/, 'Nieprawidłowy numer listu przewozowego')
      .optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.status === 'SHIPPED' && !v.trackingNumber) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['trackingNumber'], message: 'Podaj numer listu przewozowego' });
    }
  });
export type PrintPartnerStatusUpdate = z.infer<typeof PrintPartnerStatusUpdateSchema>;

// ---------- Paginacja ----------

export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(24),
});
export type Pagination = z.infer<typeof PaginationSchema>;
