"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { activeDeals, type Deal } from "@/lib/deals";
import { getETDateParts } from "@/lib/hours";

// The weekly deals, once a day per browser. Today's deal is listed first and
// marked "Today"; the others say which day they run.
const SEEN_KEY = "fto-deals-seen";

export default function DealsModal() {
  const [deals, setDeals] = useState<{ deal: Deal; today: boolean }[] | null>(null);

  useEffect(() => {
    const p = getETDateParts();
    const today = `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
    try {
      if (localStorage.getItem(SEEN_KEY) === today) return;
    } catch {
      /* private mode: show it */
    }
    const list = activeDeals(today)
      .map((deal) => ({ deal, today: deal.weekday === p.weekday }))
      .sort((a, b) => Number(b.today) - Number(a.today));
    if (!list.length) return;
    // Let the page paint first.
    const t = setTimeout(() => {
      setDeals(list);
      try {
        localStorage.setItem(SEEN_KEY, today);
      } catch {
        /* ignore */
      }
    }, 900);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!deals) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDeals(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deals]);

  if (!deals) return null;
  const close = () => setDeals(null);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="This week's deals"
      onClick={close}
    >
      <div
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-black border-y-4 border-brand-primary px-6 py-8 sm:px-8 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={close}
          className="absolute top-2 right-3 p-2 text-white/60 hover:text-white text-2xl leading-none cursor-pointer"
          aria-label="Close"
        >
          ✕
        </button>
        <p className="text-brand-primary font-bold uppercase tracking-[0.28em] text-xs">This week at FTO</p>
        <h2 className="mt-2 font-display text-3xl sm:text-4xl tracking-wider">Deals on the pit</h2>
        <div className="w-20 h-1 bg-brand-primary mx-auto mt-4" />
        <ul className="mt-6 space-y-4 text-left">
          {deals.map(({ deal, today }) => (
            <li key={deal.kicker} className={`overflow-hidden rounded-lg border ${today ? "border-brand-primary bg-brand-primary/10" : "border-white/15"}`}>
              {deal.photo && (
                <div className="relative h-28">
                  <Image src={deal.photo} alt="" fill sizes="400px" className="object-cover" />
                </div>
              )}
              <div className="p-4">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-primary">
                {deal.kicker}
                <span className={`rounded-full px-2 py-0.5 text-[11px] ${today ? "bg-brand-primary text-white" : "bg-white/10 text-white/70"}`}>
                  {today ? "Today" : `${deal.weekday}s`}
                </span>
              </p>
              <p className="mt-1 font-sans font-bold uppercase text-2xl leading-tight tracking-wide">{deal.title}</p>
              <p className="mt-1 text-sm text-white/75">{deal.body}</p>
              </div>
            </li>
          ))}
        </ul>
        <Link
          href={deals[0].today ? deals[0].deal.href : "/menu"}
          onClick={close}
          className="mt-6 inline-block w-full rounded-md bg-brand-primary px-6 py-3 font-bold uppercase tracking-widest text-white hover:brightness-110"
        >
          {deals[0].today ? "Order today's deal" : "See the menu"}
        </Link>
        <p className="mt-3 text-xs text-white/45">At the window and on orders placed here that day. Discount shows at checkout.</p>
      </div>
    </div>
  );
}
