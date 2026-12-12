"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { SelectField, TextField } from "@/components/ui/Field";
import { ApiError, api } from "@/services/api";
import type { Address } from "@/types/api";

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

export function AddressForm({
  address,
  onSaved,
  onCancel,
  submitLabel = "Save address",
}: {
  address?: Address;
  onSaved: (address: Address) => void;
  onCancel?: () => void;
  submitLabel?: string;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setFormError(null);
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const body = {
      recipientName: form.get("recipientName"),
      phone: form.get("phone"),
      addressLine1: form.get("addressLine1"),
      addressLine2: form.get("addressLine2"),
      city: form.get("city"),
      state: form.get("state"),
      postalCode: form.get("postalCode"),
      isDefault: form.get("isDefault") === "on",
    };
    try {
      const saved = address ? await api.put<Address>(`/addresses/${address.id}`, body) : await api.post<Address>("/addresses", body);
      onSaved(saved);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) setErrors(error.fieldErrors);
      else setFormError(error instanceof ApiError ? error.message : "Could not save the address.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      {formError && <p className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger sm:col-span-2">{formError}</p>}
      <TextField label="Full name" name="recipientName" defaultValue={address?.recipientName} autoComplete="name" error={errors.recipientName} />
      <TextField label="Mobile number" name="phone" type="tel" inputMode="numeric" defaultValue={address?.phone} autoComplete="tel-national" error={errors.phone} hint="10 digits, for delivery updates." />
      <TextField label="House, building, street" name="addressLine1" defaultValue={address?.addressLine1} autoComplete="address-line1" error={errors.addressLine1} wrapperClassName="sm:col-span-2" />
      <TextField label="Area or landmark (optional)" name="addressLine2" defaultValue={address?.addressLine2 ?? ""} autoComplete="address-line2" error={errors.addressLine2} wrapperClassName="sm:col-span-2" />
      <TextField label="City" name="city" defaultValue={address?.city} autoComplete="address-level2" error={errors.city} />
      <TextField label="PIN code" name="postalCode" inputMode="numeric" maxLength={6} defaultValue={address?.postalCode} autoComplete="postal-code" error={errors.postalCode} />
      <SelectField label="State" name="state" defaultValue={address?.state ?? ""} error={errors.state} wrapperClassName="sm:col-span-2">
        <option value="" disabled>
          Choose a state
        </option>
        {INDIAN_STATES.map((state) => (
          <option key={state} value={state}>
            {state}
          </option>
        ))}
      </SelectField>
      <label className="flex items-center gap-2.5 text-sm text-ink sm:col-span-2">
        <input type="checkbox" name="isDefault" defaultChecked={address?.isDefault} className="size-4 accent-navy" />
        Use as my default address
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

export function AddressText({ address }: { address: Pick<Address, "addressLine1" | "addressLine2" | "city" | "state" | "postalCode"> }) {
  return (
    <span className="text-[0.9rem] leading-relaxed text-slate">
      {address.addressLine1}
      {address.addressLine2 ? `, ${address.addressLine2}` : ""}
      <br />
      {address.city}, {address.state} {address.postalCode}
    </span>
  );
}
