/**
 * Browser se backend API call karne ka ek hi tareeka.
 *
 * Har request relative `/api/...` par jaati hai; next.config.ts use backend tak proxy karta hai.
 * Login cookie (HttpOnly) browser apne aap bhejta hai — JavaScript use kabhi nahi chhoota.
 */
import type { PaginationMeta } from "@/types/api";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ErrorBody {
  success: false;
  error?: { code?: string; message?: string; details?: unknown };
}

function toFieldErrors(details: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (Array.isArray(details)) {
    for (const item of details) {
      if (item && typeof item === "object" && "field" in item && "message" in item) {
        const field = String(item.field);
        if (!(field in result)) result[field] = String(item.message);
      }
    }
  }
  return result;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<{ data: T; meta?: PaginationMeta }> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "We could not reach BooksBin. Check your connection and try again.");
  }

  const json = (await response.json().catch(() => null)) as ({ data: T; meta?: PaginationMeta } & ErrorBody) | null;

  if (!response.ok || !json) {
    const error = json?.error;
    throw new ApiError(
      response.status,
      error?.code ?? "UNKNOWN",
      error?.message ?? "Something went wrong. Please try again.",
      toFieldErrors(error?.details),
    );
  }
  return { data: json.data, meta: json.meta };
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path).then((result) => result.data),
  getPage: <T>(path: string) => request<T[]>("GET", path) as Promise<{ data: T[]; meta: PaginationMeta }>,
  post: <T>(path: string, body: unknown = {}) => request<T>("POST", path, body).then((result) => result.data),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body).then((result) => result.data),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body).then((result) => result.data),
  delete: <T>(path: string) => request<T>("DELETE", path).then((result) => result.data),
};

/** Kisi bhi error ko user ko dikhane layak message mein badlo. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "Something went wrong. Please try again.";
}
