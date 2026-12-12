/**
 * Customer ko dikhne wale IDs (order number, payment reference) banata hai.
 */
import { randomBytes, randomInt } from "node:crypto";

// Milte-julte characters (0/O, 1/I) hata diye hain taaki phone par padhna aasan ho.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function randomCode(length: number): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return code;
}

/**
 * Order number, jaise "BB-261212-7K3MPQ9X".
 * Beech mein date hai, aakhir mein crypto-random code — isliye agla number
 * guess nahi kiya ja sakta (1001, 1002... jaisa nahi hai).
 */
export function generateOrderNumber(now = new Date()): string {
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  return `BB-${yy}${mm}${dd}-${randomCode(8)}`;
}

/** Demo payment gateway ka reference, jaise "demo_pay_3f9c...". */
export function generateProviderPaymentId(provider: string): string {
  return `${provider}_pay_${randomBytes(12).toString("hex")}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}
