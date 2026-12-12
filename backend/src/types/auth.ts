import type { UserRole } from "../generated/prisma/client";

/** Signed-in user ki woh jaankari jo har request ke saath chalti hai. */
export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}
