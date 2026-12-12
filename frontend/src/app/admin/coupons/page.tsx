"use client";

import { useState } from "react";
import { AdminTitle, Panel, Table } from "@/components/admin/AdminShell";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { SelectField, TextField } from "@/components/ui/Field";
import { ErrorNote, Spinner } from "@/components/ui/States";
import { useApi } from "@/hooks/useApi";
import { ApiError, api, errorMessage } from "@/services/api";
import type { Coupon } from "@/types/api";
import { formatDate, formatINR } from "@/utils/format";

function couponBody(coupon: Coupon, overrides: Partial<Record<string, unknown>> = {}) {
  return {
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    minimumOrderAmount: coupon.minimumOrderAmount,
    maxDiscountAmount: coupon.maxDiscountAmount,
    startsAt: coupon.startsAt,
    expiresAt: coupon.expiresAt,
    usageLimit: coupon.usageLimit,
    isActive: coupon.isActive,
    ...overrides,
  };
}

export default function AdminCouponsPage() {
  const toast = useToast();
  const { data, error, reload } = useApi<Coupon[]>("/admin/coupons");
  const [adding, setAdding] = useState(false);

  async function toggle(coupon: Coupon) {
    try {
      await api.put(`/admin/coupons/${coupon.id}`, couponBody(coupon, { isActive: !coupon.isActive }));
      toast(coupon.isActive ? `${coupon.code} switched off.` : `${coupon.code} switched on.`);
      reload();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  const [now] = useState(() => Date.now());

  return (
    <>
      <AdminTitle title="Coupons" description="Codes customers enter at checkout. One coupon per order." actions={!adding && <Button onClick={() => setAdding(true)}>Create a coupon</Button>} />
      {adding && (
        <Panel className="mb-6 p-5">
          <CouponForm onDone={() => { setAdding(false); reload(); }} onCancel={() => setAdding(false)} />
        </Panel>
      )}
      <Panel>
        {error ? (
          <div className="p-6"><ErrorNote>{error}</ErrorNote></div>
        ) : !data ? (
          <Spinner />
        ) : data.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate">No coupons yet.</p>
        ) : (
          <Table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Minimum order</th>
                <th>Valid</th>
                <th className="text-right">Used</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              {data.map((coupon) => {
                const expired = new Date(coupon.expiresAt).getTime() < now;
                return (
                  <tr key={coupon.id}>
                    <td className="font-semibold tracking-wide text-navy">{coupon.code}</td>
                    <td>
                      {coupon.discountType === "PERCENTAGE" ? `${Number(coupon.discountValue)}%` : formatINR(coupon.discountValue)}
                      {coupon.maxDiscountAmount && <span className="block text-[0.78rem] text-slate">up to {formatINR(coupon.maxDiscountAmount)}</span>}
                    </td>
                    <td className="tabular-nums">{formatINR(coupon.minimumOrderAmount)}</td>
                    <td className="text-slate">
                      {formatDate(coupon.startsAt)} to {formatDate(coupon.expiresAt)}
                    </td>
                    <td className="text-right tabular-nums">
                      {coupon.timesUsed ?? 0}
                      {coupon.usageLimit ? ` / ${coupon.usageLimit}` : ""}
                    </td>
                    <td>
                      {expired ? (
                        <span className="text-slate">Expired</span>
                      ) : (
                        <button type="button" onClick={() => toggle(coupon)} className={coupon.isActive ? "text-success underline-offset-4 hover:underline" : "text-slate underline-offset-4 hover:underline"}>
                          {coupon.isActive ? "On" : "Off"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}

function CouponForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [{ today, inMonth }] = useState(() => {
    const start = Date.now();
    return { today: new Date(start).toISOString().slice(0, 10), inMonth: new Date(start + 30 * 86_400_000).toISOString().slice(0, 10) };
  });

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "");
    setSaving(true);
    setErrors({});
    try {
      await api.post("/admin/coupons", {
        code: value("code"),
        discountType: value("discountType"),
        discountValue: value("discountValue"),
        minimumOrderAmount: value("minimumOrderAmount") || 0,
        maxDiscountAmount: value("maxDiscountAmount") || null,
        startsAt: new Date(`${value("startsAt")}T00:00:00+05:30`).toISOString(),
        expiresAt: new Date(`${value("expiresAt")}T23:59:59+05:30`).toISOString(),
        usageLimit: value("usageLimit") || null,
      });
      toast("Coupon created.");
      onDone();
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      toast(errorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3" noValidate>
      <TextField label="Code" name="code" placeholder="DIWALI15" className="uppercase" error={errors.code} />
      <SelectField label="Type" name="discountType" defaultValue="PERCENTAGE" error={errors.discountType}>
        <option value="PERCENTAGE">Percentage off</option>
        <option value="FIXED">Fixed amount off (₹)</option>
      </SelectField>
      <TextField label="Discount" name="discountValue" inputMode="decimal" error={errors.discountValue} />
      <TextField label="Minimum order (₹)" name="minimumOrderAmount" inputMode="decimal" defaultValue="0" error={errors.minimumOrderAmount} />
      <TextField label="Maximum discount (₹, optional)" name="maxDiscountAmount" inputMode="decimal" error={errors.maxDiscountAmount} />
      <TextField label="Total uses allowed (optional)" name="usageLimit" type="number" min={1} error={errors.usageLimit} />
      <TextField label="Starts" name="startsAt" type="date" defaultValue={today} error={errors.startsAt} />
      <TextField label="Ends" name="expiresAt" type="date" defaultValue={inMonth} error={errors.expiresAt} />
      <div className="flex items-end gap-2">
        <Button type="submit" loading={saving}>
          Create coupon
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
