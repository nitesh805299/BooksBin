"use client";

/**
 * DEMO payment gateway page.
 *
 * Asli store mein yahan Razorpay jaisa gateway ka page khulta. Yahan ek nakli gateway hai:
 * "Pay" dabane par backend ek SIGNED webhook banata hai aur use usi raste se process karta hai
 * jaise asli gateway ka webhook — signature check, amount check, idempotency, sab.
 * Koi card ya UPI details maangi ya save nahi ki jaati.
 */
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useToast } from "@/components/providers/ToastProvider";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ErrorNote, Spinner } from "@/components/ui/States";
import { api, errorMessage } from "@/services/api";
import { formatINR } from "@/utils/format";

interface Session {
  orderId: string;
  orderNumber: string;
  amount: string;
  provider: string;
}

export default function PayPage() {
  return (
    <RequireAuth>
      <Pay />
    </RequireAuth>
  );
}

function Pay() {
  const { orderId } = useParams<{ orderId: string }>();
  const router = useRouter();
  const toast = useToast();
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"success" | "failure" | null>(null);

  useEffect(() => {
    api
      .post<Session>("/payments/create", { orderId })
      .then(setSession)
      .catch((err) => setError(errorMessage(err)));
  }, [orderId]);

  async function simulate(outcome: "success" | "failure") {
    setBusy(outcome);
    try {
      await api.post("/payments/demo/simulate", { orderId, outcome });
      if (outcome === "success") {
        router.replace(`/account/orders/${orderId}?placed=1`);
      } else {
        toast("Payment failed. Your order is saved; you can try again.", "error");
        router.replace(`/account/orders/${orderId}`);
      }
    } catch (err) {
      toast(errorMessage(err), "error");
      setBusy(null);
    }
  }

  if (error) {
    return (
      <div className="px-5 py-16">
        <ErrorNote title="This payment cannot start." action={<ButtonLink href={`/account/orders/${orderId}`} variant="secondary">View the order</ButtonLink>}>
          {error}
        </ErrorNote>
      </div>
    );
  }
  if (!session) return <Spinner label="Starting payment" />;

  return (
    <div className="mx-auto max-w-md px-5 py-14">
      <div className="overflow-hidden rounded-3xl border border-rule bg-white shadow-[0_30px_60px_-30px_rgba(20,33,61,0.35)]">
        <div className="bg-navy px-6 py-5 text-paper">
          <p className="text-sm text-paper/70">Test payment gateway</p>
          <p className="mt-1 font-serif text-3xl">{formatINR(session.amount)}</p>
          <p className="mt-1 text-sm text-paper/70">Order {session.orderNumber}</p>
        </div>
        <div className="space-y-4 px-6 py-6">
          <p className="rounded-xl bg-linen/70 px-4 py-3 text-[0.86rem] text-ink/80">
            This is a demo gateway. No card or UPI details are collected and no money moves. Choose an outcome to see how the shop handles it.
          </p>
          <Button size="lg" className="w-full" onClick={() => simulate("success")} loading={busy === "success"} disabled={busy !== null}>
            Pay {formatINR(session.amount)}
          </Button>
          <Button variant="secondary" className="w-full" onClick={() => simulate("failure")} loading={busy === "failure"} disabled={busy !== null}>
            Simulate a failed payment
          </Button>
        </div>
      </div>
      <p className="mt-4 text-center text-[0.8rem] text-slate">Unpaid online orders are cancelled after 30 minutes and the books go back on the shelf.</p>
    </div>
  );
}
