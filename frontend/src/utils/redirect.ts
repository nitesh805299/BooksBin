/** Login ke baad kahan jaana hai — sirf apni site ke andar (open-redirect se bachav). */
export function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}
