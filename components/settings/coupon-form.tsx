"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { redeemCoupon } from "@/app/(main)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { couponCodeSchema } from "@/lib/validation/coupon";

type Message = { kind: "success" | "error"; text: string };

export function CouponForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<Message | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = couponCodeSchema.safeParse(code);
    if (!parsed.success) {
      setMessage({ kind: "error", text: parsed.error.issues[0].message });
      return;
    }
    setMessage(null);
    startTransition(async () => {
      const result = await redeemCoupon(parsed.data);
      if (!result.ok) {
        setMessage({ kind: "error", text: result.error });
        return;
      }
      setCode("");
      setMessage({ kind: "success", text: `${result.rubies} rubies added to your balance!` });
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 border-t border-white/8 pt-4">
      <label htmlFor="coupon-code" className="mb-2 block text-xs font-semibold">
        Have a coupon?
      </label>
      <div className="flex gap-2">
        <Input
          id="coupon-code"
          value={code}
          maxLength={32}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="Enter code"
          aria-invalid={message?.kind === "error"}
          aria-describedby={message ? "coupon-message" : undefined}
          className="h-10 flex-1 uppercase placeholder:normal-case"
          onChange={(e) => setCode(e.target.value)}
        />
        <Button type="submit" className="h-10 px-4" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Redeem
        </Button>
      </div>
      {message && (
        <p
          id="coupon-message"
          role={message.kind === "error" ? "alert" : "status"}
          className={`mt-2 text-xs ${message.kind === "error" ? "text-destructive" : "text-coral"}`}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
