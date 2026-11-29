import { z } from 'zod';

const secret = z.string().min(32, 'Sekret musi mieć co najmniej 32 znaki');
const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.trim().length > 0 ? v.trim() : undefined));

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().default(4000),
  WEB_URL: z.string().url(),
  API_URL: z.string().url(),

  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),

  JWT_ACCESS_SECRET: secret,
  JWT_REFRESH_SECRET: secret,
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  COOKIE_DOMAIN: z.string().default('localhost'),
  PRINT_PARTNER_LINK_SECRET: secret,
  /** 32 bajty base64 — szyfrowanie sekretów drukarni w bazie (AES-256-GCM). */
  ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'ENCRYPTION_KEY: 32 bajty zakodowane base64'),

  S3_ENDPOINT: optionalString,
  S3_REGION: z.string().default('auto'),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  S3_BUCKET_PUBLIC: z.string().min(1),
  S3_BUCKET_PRIVATE: z.string().min(1),
  S3_PUBLIC_BASE_URL: z.string().url(),
  S3_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),

  STRIPE_SECRET_KEY: optionalString,
  STRIPE_WEBHOOK_SECRET: optionalString,
  PLATFORM_COMMISSION_BPS: z.coerce.number().int().min(0).max(10_000).default(2000),

  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: optionalString,
  SMTP_PASS: optionalString,
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  MAIL_FROM: z.string().min(3),
  ADMIN_NOTIFY_EMAIL: z.string().email(),

  OPENAI_API_KEY: optionalString,
  REPLICATE_API_TOKEN: optionalString,
});

export type Env = z.infer<typeof EnvSchema>;

let cached: Env | null = null;

/** Waliduje zmienne środowiskowe przy starcie — aplikacja nie wystartuje z błędną konfiguracją. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  if (cached) return cached;
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Nieprawidłowa konfiguracja środowiska (.env):\n${issues}`);
  }
  if (parsed.data.NODE_ENV === 'production' && parsed.data.JWT_ACCESS_SECRET.startsWith('change_me')) {
    throw new Error('Ustaw produkcyjne sekrety JWT przed uruchomieniem w trybie production');
  }
  cached = parsed.data;
  return cached;
}

export const ENV = Symbol('ENV');
