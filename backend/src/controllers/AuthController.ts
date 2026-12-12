/**
 * AuthController — auth aur profile ke HTTP endpoints.
 *
 * Controller ka kaam (Tier 1 — Presentation/API layer) sirf itna hai:
 *   1. Request se data nikalo aur Zod se validate karo
 *   2. Sahi service method call karo
 *   3. HTTP response bhejo
 * Koi business rule ya database query yahan nahi hoti.
 *
 * Methods arrow functions hain taaki router ko dene par `this` sahi rahe.
 */
import type { Request, Response } from "express";
import { SESSION_COOKIE, currentUser, sessionCookieOptions } from "../middlewares/auth";
import type { AuthService } from "../services/AuthService";
import { sendSuccess } from "../utils/apiResponse";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from "../validators/auth.validators";

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response) => {
    const input = registerSchema.parse(req.body);
    const { user, token } = await this.authService.register(input);
    res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
    sendSuccess(res, { user }, 201);
  };

  login = async (req: Request, res: Response) => {
    const input = loginSchema.parse(req.body);
    const { user, token } = await this.authService.login(input);
    // Token JSON mein nahi, HttpOnly cookie mein jata hai — JavaScript use padh nahi sakta.
    res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
    sendSuccess(res, { user });
  };

  logout = (_req: Request, res: Response) => {
    const { maxAge: _maxAge, ...options } = sessionCookieOptions();
    res.clearCookie(SESSION_COOKIE, options);
    sendSuccess(res, { signedOut: true });
  };

  /** Frontend page load par poochta hai: "kya koi signed in hai?" Na ho to user: null (error nahi). */
  me = async (req: Request, res: Response) => {
    const user = req.user ? await this.authService.getProfile(req.user.id) : null;
    sendSuccess(res, { user });
  };

  forgotPassword = async (req: Request, res: Response) => {
    const { email } = forgotPasswordSchema.parse(req.body);
    await this.authService.requestPasswordReset(email);
    // Email registered ho ya na ho — jawab hamesha same.
    sendSuccess(res, { message: "If an account exists for this email, a reset link has been sent." });
  };

  resetPassword = async (req: Request, res: Response) => {
    const { token, password } = resetPasswordSchema.parse(req.body);
    await this.authService.resetPassword(token, password);
    sendSuccess(res, { message: "Your password has been changed. Please sign in." });
  };

  updateProfile = async (req: Request, res: Response) => {
    const input = updateProfileSchema.parse(req.body);
    const user = await this.authService.updateProfile(currentUser(req).id, input);
    sendSuccess(res, { user });
  };

  changePassword = async (req: Request, res: Response) => {
    const input = changePasswordSchema.parse(req.body);
    await this.authService.changePassword(currentUser(req).id, input.currentPassword, input.newPassword);
    sendSuccess(res, { message: "Password updated." });
  };
}
