/**
 * JWT tokens.
 *
 * Login ke baad server ek signed token banata hai aur use HttpOnly cookie mein
 * rakhta hai. Har agli request par browser woh cookie bhejta hai; server
 * signature check karke pehchaan leta hai ki user kaun hai. Token ko JWT_SECRET
 * ke bina koi bana ya badal nahi sakta.
 */
import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env";

const ALGORITHM = "HS256" as const;

interface SessionPayload {
  sub: string;
  purpose: "session";
}

interface PasswordResetPayload {
  sub: string;
  purpose: "password-reset";
  /** Purane password-hash ki "fingerprint": password badalte hi purana reset link bekaar ho jata hai. */
  fp: string;
}

export function signSessionToken(userId: string): string {
  const payload: SessionPayload = { sub: userId, purpose: "session" };
  return jwt.sign(payload, env.jwtSecret, { algorithm: ALGORITHM, expiresIn: `${env.sessionDays}d` });
}

export function verifySessionToken(token: string): string | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] });
    if (typeof decoded === "string" || decoded["purpose"] !== "session" || typeof decoded.sub !== "string") {
      return null;
    }
    return decoded.sub;
  } catch {
    return null;
  }
}

export function passwordFingerprint(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("hex").slice(0, 24);
}

export function signPasswordResetToken(userId: string, passwordHash: string): string {
  const payload: PasswordResetPayload = {
    sub: userId,
    purpose: "password-reset",
    fp: passwordFingerprint(passwordHash),
  };
  return jwt.sign(payload, env.jwtSecret, { algorithm: ALGORITHM, expiresIn: "30m" });
}

export function verifyPasswordResetToken(token: string): { userId: string; fingerprint: string } | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] });
    if (
      typeof decoded === "string" ||
      decoded["purpose"] !== "password-reset" ||
      typeof decoded.sub !== "string" ||
      typeof decoded["fp"] !== "string"
    ) {
      return null;
    }
    return { userId: decoded.sub, fingerprint: decoded["fp"] };
  } catch {
    return null;
  }
}
