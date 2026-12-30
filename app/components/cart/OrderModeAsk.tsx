"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { DELIVERY_MIN_CENTS } from "@/lib/delivery";
import { ADDED_EVENT } from "./AddedToast";
import { chooseOrderMode, shouldAskMode, type OrderMode } from "./orderMode";

const OPTIONS: { mode: OrderMode; title: string; blurb: string }[] = [
  { mode: "PICKUP", title: "Pickup", blurb: "Grab it at our window. No extra fees." },
  {
    mode: "DELIVERY",
    title: "Delivery",
    blurb: `Brought to your door. $${DELIVERY_MIN_CENTS / 100} food minimum, plus delivery and service fees.`,
  },
  { mode: "DINE_IN", title: "Dine-in", blurb: "You're at McSorley's. We'll bring it out to you." },
];

// Asked once, right after the first item goes in the cart, if the customer
// hasn't said how they want their food. Closing it keeps Pickup, the default.
export default function OrderModeAsk() {
  const [open, setOpen] = useState(false);
  const firstRef = useRef<HTMLButtonElement | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === "/order") return; // the switch is at the top of that page
    const on = () => {
      if (shouldAskMode()) setOpen(true);
    };
    window.addEventListener(ADDED_EVENT, on);
    return () => window.removeEventListener(ADDED_EVENT, on);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    firstRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="mode-ask-h">
      <button type="button" aria-hidden="true" tabIndex={-1} onClick={() => setOpen(false)} className="absolute inset-0 bg-black/75 cursor-default" />
      <div className="relative w-full sm:max-w-md bg-[#141414] border border-white/10 rounded-t-2xl sm:rounded-2xl shadow-2xl px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-green-400 font-semibold">✓ Added to your order</p>
            <h2 id="mode-ask-h" className="mt-1 font-display text-2xl tracking-wide uppercase text-white">
              How do you want it?
            </h2>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-white/60 hover:text-white text-2xl leading-none px-1">
            ×
          </button>
        </div>
        <div className="mt-4 space-y-3">
          {OPTIONS.map((o, i) => (
            <button
              key={o.mode}
              ref={i === 0 ? firstRef : undefined}
              type="button"
              onClick={() => {
                chooseOrderMode(o.mode, "first item");
                setOpen(false);
              }}
              className="w-full text-left rounded-xl border border-white/20 bg-white/[0.04] px-5 py-4 hover:border-brand-primary hover:bg-brand-primary/10 transition-colors"
            >
              <span className="block text-lg font-bold text-white">{o.title}</span>
              <span className="block text-sm text-white/60">{o.blurb}</span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-center text-xs text-white/45">You can change this at checkout.</p>
      </div>
    </div>
  );
}
