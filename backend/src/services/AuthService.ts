/**
 * AuthService — registration, login aur password ke business rules.
 *
 * Yeh Tier 2 (Business Logic) hai: ise HTTP, cookies ya Express ke baare mein kuch nahi pata.
 * Controller ise data deta hai, yeh rules lagata hai aur repository se database ka kaam karwata hai.
 */
import { env } from "../config/env";
import { type UserDto, toUserDto } from "../models/user.model";
import type { UserRepository } from "../repositories/UserRepository";
import type { AuthUser } from "../types/auth";
import { AppError } from "../utils/AppError";
import { hashPassword, verifyPassword } from "../utils/password";
import {
  passwordFingerprint,
  signPasswordResetToken,
  signSessionToken,
  verifyPasswordResetToken,
  verifySessionToken,
} from "../utils/tokens";
import type { LoginInput, RegisterInput } from "../validators/auth.validators";
import type { NotificationService } from "./NotificationService";

export interface AuthResult {
  user: UserDto;
  /** Session token — controller ise HttpOnly cookie mein rakhta hai. */
  token: string;
}

// Ek "nakli" hash. Jab email exist nahi karta tab bhi hum isse compare karte hain, taaki
// response ka time hamesha ek jaisa rahe aur attacker time se pata na laga sake ki email registered hai ya nahi.
const DUMMY_HASH = "$2b$12$CwTycUXWue0Thq9StjUM0uJ8rVhKLxQGqJ8F0fH6nA0m3xH0mWn2a";

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly notifications: NotificationService,
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await this.users.findByEmail(input.email);
    if (existing) {
      throw AppError.conflict("An account with this email already exists.", "EMAIL_TAKEN");
    }

    const passwordHash = await hashPassword(input.password);
    // Role hamesha CUSTOMER. Koi bhi request body mein "role": "ADMIN" bhej kar admin nahi ban sakta.
    const user = await this.users.create({
      fullName: input.fullName,
      email: input.email,
      passwordHash,
      role: "CUSTOMER",
    });

    return { user: toUserDto(user), token: signSessionToken(user.id) };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.users.findByEmail(input.email);
    const passwordMatches = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);

    // Galat email aur galat password — dono ke liye ek hi message, taaki koi registered emails guess na kar sake.
    if (!user || !user.passwordHash || !passwordMatches) {
      throw AppError.unauthorized("Incorrect email or password.", "INVALID_CREDENTIALS");
    }
    if (user.accountStatus !== "ACTIVE") {
      throw AppError.forbidden("This account is not active. Please contact support.", "ACCOUNT_INACTIVE");
    }

    return { user: toUserDto(user), token: signSessionToken(user.id) };
  }

  /**
   * Cookie ke token se user nikalta hai. Har request par database se user dobara
   * padha jata hai, isliye block kiya gaya user turant bahar ho jata hai.
   */
  async getUserFromSessionToken(token: string): Promise<AuthUser | null> {
    const userId = verifySessionToken(token);
    if (!userId) return null;

    const user = await this.users.findById(userId);
    if (!user || user.accountStatus !== "ACTIVE") return null;

    return { id: user.id, email: user.email, fullName: user.fullName, role: user.role };
  }

  async getProfile(userId: string): Promise<UserDto> {
    const user = await this.users.findById(userId);
    if (!user) throw AppError.notFound("Account not found.");
    return toUserDto(user);
  }

  async updateProfile(userId: string, data: { fullName: string; phone: string | null }): Promise<UserDto> {
    const user = await this.users.updateProfile(userId, data);
    return toUserDto(user);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) throw AppError.notFound("Account not found.");
    if (!user.passwordHash || !(await verifyPassword(currentPassword, user.passwordHash))) {
      throw AppError.badRequest("Your current password is incorrect.", "INVALID_CREDENTIALS");
    }
    await this.users.updatePasswordHash(userId, await hashPassword(newPassword));
  }

  /**
   * Password reset shuru karta hai. Email registered ho ya na ho, yeh function hamesha
   * chup-chaap poora hota hai — warna koi is endpoint se pata laga leta ki kaun registered hai.
   */
  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user || !user.passwordHash || user.accountStatus !== "ACTIVE") return;

    const token = signPasswordResetToken(user.id, user.passwordHash);
    const link = `${env.frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
    this.notifications.passwordReset(user.email, link);
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const invalid = AppError.badRequest("This reset link is invalid or has expired.", "INVALID_RESET_TOKEN");

    const payload = verifyPasswordResetToken(token);
    if (!payload) throw invalid;

    const user = await this.users.findById(payload.userId);
    // Fingerprint match nahi = password pehle hi badal chuka hai, yani link ek baar use ho chuka.
    if (!user || !user.passwordHash || passwordFingerprint(user.passwordHash) !== payload.fingerprint) {
      throw invalid;
    }

    await this.users.updatePasswordHash(user.id, await hashPassword(newPassword));
  }
}
