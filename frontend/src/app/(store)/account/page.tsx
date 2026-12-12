"use client";

import { useEffect, useState } from "react";
import { AddressForm, AddressText } from "@/components/account/AddressForm";
import { useStore } from "@/components/providers/StoreProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Spinner } from "@/components/ui/States";
import { ApiError, api, errorMessage } from "@/services/api";
import type { Address, User } from "@/types/api";

export default function AccountPage() {
  return (
    <div className="space-y-16">
      <ProfileSection />
      <AddressSection />
      <PasswordSection />
    </div>
  );
}

function ProfileSection() {
  const { user, setUser } = useStore();
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  if (!user) return null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    const form = new FormData(event.currentTarget);
    try {
      const { user: updated } = await api.put<{ user: User }>("/users/me", { fullName: form.get("fullName"), phone: form.get("phone") });
      setUser(updated);
      toast("Profile saved.");
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      toast(errorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="profile">
      <h1 id="profile" className="text-[2.2rem]">
        Profile
      </h1>
      <form onSubmit={submit} className="mt-6 grid max-w-xl gap-4 sm:grid-cols-2" noValidate>
        <TextField label="Full name" name="fullName" defaultValue={user.fullName} autoComplete="name" error={errors.fullName} />
        <TextField label="Mobile number" name="phone" type="tel" defaultValue={user.phone ?? ""} autoComplete="tel-national" error={errors.phone} />
        <TextField label="Email" value={user.email} disabled readOnly wrapperClassName="sm:col-span-2" hint="Your email is your sign-in and cannot be changed here." />
        <div className="sm:col-span-2">
          <Button type="submit" loading={saving}>
            Save profile
          </Button>
        </div>
      </form>
    </section>
  );
}

function AddressSection() {
  const toast = useToast();
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [editing, setEditing] = useState<string | "new" | null>(null);

  const load = () => api.get<Address[]>("/addresses").then(setAddresses);
  useEffect(() => {
    load().catch(() => setAddresses([]));
  }, []);

  async function remove(address: Address) {
    if (!window.confirm(`Delete the address for ${address.recipientName}? Past orders keep their own copy.`)) return;
    try {
      await api.delete(`/addresses/${address.id}`);
      await load();
      toast("Address deleted.", "info");
    } catch (error) {
      toast(errorMessage(error), "error");
    }
  }

  return (
    <section aria-labelledby="addresses">
      <div className="flex items-center justify-between gap-4">
        <h2 id="addresses" className="text-[1.8rem]">
          Addresses
        </h2>
        {editing === null && addresses && addresses.length < 10 && (
          <Button variant="secondary" size="sm" onClick={() => setEditing("new")}>
            Add an address
          </Button>
        )}
      </div>
      {!addresses ? (
        <Spinner />
      ) : (
        <div className="mt-6 space-y-4">
          {editing === "new" && (
            <div className="rounded-2xl border border-rule bg-white/50 p-5">
              <AddressForm onSaved={() => load().then(() => setEditing(null))} onCancel={() => setEditing(null)} />
            </div>
          )}
          {addresses.length === 0 && editing !== "new" && <p className="text-slate">No saved addresses yet. Add one to check out faster.</p>}
          <ul className="grid gap-4 md:grid-cols-2">
            {addresses.map((address) =>
              editing === address.id ? (
                <li key={address.id} className="rounded-2xl border border-rule bg-white/50 p-5 md:col-span-2">
                  <AddressForm address={address} onSaved={() => load().then(() => setEditing(null))} onCancel={() => setEditing(null)} />
                </li>
              ) : (
                <li key={address.id} className="rounded-2xl border border-rule p-5">
                  <p className="flex items-center gap-2 font-semibold text-navy">
                    {address.recipientName}
                    {address.isDefault && <span className="rounded-full bg-linen px-2 py-0.5 text-[0.72rem] font-medium text-navy">Default</span>}
                  </p>
                  <AddressText address={address} />
                  <p className="mt-1 text-[0.85rem] text-slate">{address.phone}</p>
                  <div className="mt-3 flex gap-4 text-sm">
                    <button type="button" className="font-semibold text-navy underline underline-offset-4" onClick={() => setEditing(address.id)}>
                      Edit
                    </button>
                    <button type="button" className="text-slate underline underline-offset-4 hover:text-danger" onClick={() => remove(address)}>
                      Delete
                    </button>
                  </div>
                </li>
              ),
            )}
          </ul>
        </div>
      )}
    </section>
  );
}

function PasswordSection() {
  const { user } = useStore();
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  if (!user?.hasPassword) return null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setErrors({});
    try {
      await api.put("/users/me/password", { currentPassword: form.get("currentPassword"), newPassword: form.get("newPassword") });
      formElement.reset();
      toast("Password updated.");
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      toast(errorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="password">
      <h2 id="password" className="text-[1.8rem]">
        Password
      </h2>
      <form onSubmit={submit} className="mt-6 grid max-w-xl gap-4 sm:grid-cols-2" noValidate>
        <TextField label="Current password" name="currentPassword" type="password" autoComplete="current-password" error={errors.currentPassword} />
        <TextField label="New password" name="newPassword" type="password" autoComplete="new-password" error={errors.newPassword} hint="8+ characters, a letter and a number." />
        <div className="sm:col-span-2">
          <Button type="submit" variant="secondary" loading={saving}>
            Change password
          </Button>
        </div>
      </form>
    </section>
  );
}
