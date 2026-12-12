/**
 * AppError — hamari apni error class.
 *
 * Services jab koi business rule tootta dekhti hain to `throw AppError.notFound(...)`
 * jaisa error phenkti hain. Unhe HTTP ke baare mein kuch nahi pata hota; central
 * error handler (middlewares/errorHandler.ts) is error ko sahi HTTP response mein badalta hai.
 */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }

  static badRequest(message: string, code = "BAD_REQUEST", details?: unknown) {
    return new AppError(400, code, message, details);
  }

  static unauthorized(message = "Please sign in to continue.", code = "UNAUTHORIZED") {
    return new AppError(401, code, message);
  }

  static forbidden(message = "You do not have permission to do this.", code = "FORBIDDEN") {
    return new AppError(403, code, message);
  }

  static notFound(message = "Resource not found.", code = "NOT_FOUND") {
    return new AppError(404, code, message);
  }

  static conflict(message: string, code = "CONFLICT", details?: unknown) {
    return new AppError(409, code, message, details);
  }
}
