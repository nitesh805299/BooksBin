import { z } from "zod";
import { nullableText, phoneSchema } from "./common.validators";

/** Email ko trim + lowercase karte hain, taaki "A@X.com" aur "a@x.com" ek hi account ho. */
const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.").max(255));

/** bcrypt 72 bytes se zyada ignore karta hai, isliye upper limit 72. */
const newPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be at most 72 characters.")
  .regex(/[A-Za-z]/, "Password must contain a letter.")
  .regex(/\d/, "Password must contain a number.");

const fullNameSchema = z.string().trim().min(2, "Enter your full name.").max(120);

export const registerSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(72),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: newPasswordSchema,
});

export const updateProfileSchema = z.object({
  fullName: fullNameSchema,
  phone: phoneSchema.or(z.literal("")).nullish().transform((value) => (value ? value : null)),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: newPasswordSchema,
});

export const addressSchema = z.object({
  recipientName: z.string().trim().min(2, "Enter the recipient's name.").max(120),
  phone: phoneSchema,
  addressLine1: z.string().trim().min(5, "Enter house number, building and street.").max(255),
  addressLine2: nullableText(255),
  city: z.string().trim().min(2, "Enter the city.").max(100),
  state: z.string().trim().min(2, "Enter the state.").max(100),
  postalCode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit PIN code."),
  isDefault: z.boolean().optional().default(false),
});
export type AddressInput = z.infer<typeof addressSchema>;
