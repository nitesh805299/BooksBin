/**
 * Environment configuration.
 *
 * ".env" file se settings padhta hai, Zod se validate karta hai, aur poori
 * application ko ek typed `env` object deta hai. Agar koi zaroori setting
 * missing ya galat ho to server start hi nahi hota — galti turant dikhti hai.
 *
 * Baaki code kabhi seedha process.env nahi padhega; hamesha yahan se `env` lega.
 */
import { z } from "zod";

// ".env" load karo (Node.js built-in). Pehle se set variables overwrite nahi hote,
// isliye tests apni values pehle set kar sakte hain.
try {
  process.loadEnvFile();
} catch {
  // .env nahi mili — values system environment se aayengi (production mein aisa hi hota hai).
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  FRONTEND_URL: z.url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  SESSION_DAYS: z.coerce.number().int().positive().default(7),
  PAYMENT_PROVIDER: z.enum(["none", "demo"]).default("none"),
  PAYMENT_WEBHOOK_SECRET: z.string().min(16).optional(),
  SHIPPING_FLAT_FEE: z.coerce.number().nonnegative().default(49),
  FREE_SHIPPING_THRESHOLD: z.coerce.number().nonnegative().default(499),
  RESERVATION_TIMEOUT_MINUTES: z.coerce.number().int().positive().default(30),
  /** Production mein app kitne proxies ke peeche hai (client ka asli IP pehchanne ke liye). */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  /** Render apne aap set karta hai: service ka public URL (jaise https://booksbin-api.onrender.com). */
  RENDER_EXTERNAL_URL: z.url().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid environment configuration:\n${problems}`);
}

if (parsed.data.PAYMENT_PROVIDER === "demo" && !parsed.data.PAYMENT_WEBHOOK_SECRET) {
  throw new Error("PAYMENT_WEBHOOK_SECRET is required when PAYMENT_PROVIDER=demo");
}

export const env = {
  nodeEnv: parsed.data.NODE_ENV,
  isProduction: parsed.data.NODE_ENV === "production",
  isTest: parsed.data.NODE_ENV === "test",
  port: parsed.data.PORT,
  frontendUrl: parsed.data.FRONTEND_URL.replace(/\/$/, ""),
  databaseUrl: parsed.data.DATABASE_URL,
  jwtSecret: parsed.data.JWT_SECRET,
  sessionDays: parsed.data.SESSION_DAYS,
  paymentProvider: parsed.data.PAYMENT_PROVIDER,
  paymentWebhookSecret: parsed.data.PAYMENT_WEBHOOK_SECRET ?? "",
  shippingFlatFee: parsed.data.SHIPPING_FLAT_FEE,
  freeShippingThreshold: parsed.data.FREE_SHIPPING_THRESHOLD,
  reservationTimeoutMinutes: parsed.data.RESERVATION_TIMEOUT_MINUTES,
  trustProxyHops: parsed.data.TRUST_PROXY_HOPS,
  /** Server ka apna public URL; sirf Render par milta hai, local par undefined. */
  publicUrl: parsed.data.RENDER_EXTERNAL_URL?.replace(/\/$/, ""),
} as const;
