/**
 * User model (API shape).
 *
 * Database ki `User` row mein password_hash jaisi cheezein hain jo kabhi bahar
 * nahi jaani chahiye. Yeh mapper sirf safe fields chunta hai. Ise DTO
 * (Data Transfer Object) kehte hain.
 */
import type { Address, User } from "../generated/prisma/client";

export interface UserDto {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "CUSTOMER" | "ADMIN";
  hasPassword: boolean;
  createdAt: string;
}

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    hasPassword: user.passwordHash !== null,
    createdAt: user.createdAt.toISOString(),
  };
}

export interface AddressDto {
  id: string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export function toAddressDto(address: Address): AddressDto {
  return {
    id: address.id,
    recipientName: address.recipientName,
    phone: address.phone,
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2,
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    country: address.country,
    isDefault: address.isDefault,
  };
}
