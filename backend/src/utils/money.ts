/**
 * Paise ka hisaab.
 *
 * JavaScript ke normal numbers "floating point" hote hain: 0.1 + 0.2 = 0.30000000000000004.
 * Paise mein aisi galti nahi chal sakti, isliye saara hisaab Decimal type se hota hai
 * (database mein bhi NUMERIC(12,2) hai). API response mein amount string ke roop mein
 * jata hai, jaise "499.00".
 */
import { Prisma } from "../generated/prisma/client";

export type Money = Prisma.Decimal;

/** Jo bhi cheez Decimal ban sakti hai: Decimal, number, ya "499.00" jaisa string. */
export type DecimalInput = Prisma.Decimal | number | string;

export const money = (value: DecimalInput): Money => new Prisma.Decimal(value);

export const ZERO: Money = new Prisma.Decimal(0);

/** Do decimal places tak round karta hai (paise). */
export const roundMoney = (value: Money): Money => value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

/** API response ke liye: Decimal -> "499.00" */
export const formatMoney = (value: DecimalInput): string => new Prisma.Decimal(value).toFixed(2);

/** MRP ke mukable kitne percent ki chhoot hai (poore number mein). */
export function discountPercent(mrp: Money, sellingPrice: Money): number {
  if (mrp.lte(0) || sellingPrice.gte(mrp)) return 0;
  return mrp.minus(sellingPrice).div(mrp).times(100).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toNumber();
}
