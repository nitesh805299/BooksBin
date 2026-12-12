import type { OrderStatus, PaymentStatus } from "@/types/api";
import { cn } from "@/utils/cn";
import { ORDER_JOURNEY, ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, formatDateTime } from "@/utils/format";

const STATUS_TONE: Record<OrderStatus, string> = {
  PENDING: "bg-linen text-pine",
  CONFIRMED: "bg-linen-deep/60 text-pine",
  PROCESSING: "bg-linen-deep/60 text-pine",
  SHIPPED: "bg-[#e6e3cf] text-[#4d4a2a]",
  OUT_FOR_DELIVERY: "bg-[#e6e3cf] text-[#4d4a2a]",
  DELIVERED: "bg-success-soft text-success",
  CANCELLED: "bg-danger-soft text-danger",
  RETURNED: "bg-linen text-sage",
  REFUNDED: "bg-linen text-sage",
};

export function StatusPill({ status }: { status: OrderStatus }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[0.78rem] font-semibold whitespace-nowrap", STATUS_TONE[status])}>{ORDER_STATUS_LABEL[status]}</span>;
}

export function PaymentPill({ status }: { status: PaymentStatus | null }) {
  if (!status) return null;
  const tone = status === "SUCCESS" ? "text-success" : status === "FAILED" ? "text-danger" : status === "INITIATED" ? "text-moss" : "text-sage";
  return <span className={cn("text-[0.82rem] font-medium", tone)}>{PAYMENT_STATUS_LABEL[status]}</span>;
}

/** Order kahan tak pahuncha — ek seedhi timeline. Sirf normal journey; cancel/return alag dikhte hain. */
export function OrderTimeline({ status, history }: { status: OrderStatus; history: { newStatus: OrderStatus; at: string }[] }) {
  if (!ORDER_JOURNEY.includes(status)) {
    const last = history.at(-1);
    return (
      <p className="rounded-xl bg-linen/70 px-4 py-3 text-sm text-ink">
        This order was {ORDER_STATUS_LABEL[status].toLowerCase()}
        {last ? ` on ${formatDateTime(last.at)}` : ""}.
      </p>
    );
  }
  const reached = ORDER_JOURNEY.indexOf(status);
  const when = new Map(history.map((entry) => [entry.newStatus, entry.at]));

  return (
    <ol className="grid grid-cols-3 gap-y-6 sm:grid-cols-6">
      {ORDER_JOURNEY.map((step, index) => {
        const done = index <= reached;
        return (
          <li key={step} className="relative flex flex-col gap-2 pr-2">
            <div className="flex items-center">
              <span className={cn("z-10 size-3 shrink-0 rounded-full border-2", done ? "border-pine bg-pine" : "border-linen-deep bg-paper")} />
              {index < ORDER_JOURNEY.length - 1 && <span className={cn("h-0.5 flex-1", index < reached ? "bg-pine" : "bg-linen-deep")} />}
            </div>
            <span className={cn("text-[0.82rem]", done ? "font-semibold text-pine" : "text-sage")}>{ORDER_STATUS_LABEL[step]}</span>
            {when.get(step) && <span className="text-[0.72rem] text-sage">{formatDateTime(when.get(step) ?? "")}</span>}
          </li>
        );
      })}
    </ol>
  );
}
