/**
 * Password hashing.
 *
 * Password kabhi database mein seedha save nahi hota. bcrypt use ek "hash" mein
 * badalta hai jise wapas password mein nahi badla ja sakta. Login ke time hum
 * diye gaye password ko dobara hash karke compare karte hain.
 */
import bcrypt from "bcryptjs";
import { env } from "../config/env";

// "Cost" jitna zyada, hash utna slow — aur attacker ke liye utna mehenga.
// Tests mein kam rakhte hain taaki tests tez chalein.
const COST = env.isTest ? 4 : 12;

export const hashPassword = (plain: string): Promise<string> => bcrypt.hash(plain, COST);

export const verifyPassword = (plain: string, hash: string): Promise<boolean> => bcrypt.compare(plain, hash);
