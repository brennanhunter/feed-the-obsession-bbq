"use client";

import { MODE_LABEL, type OrderMode } from "./orderMode";

// The Dine-in / Pickup / Delivery pill switch, shared by the menu and /order.
export default function ModeSwitch({
  modes,
  value,
  onPick,
  className = "",
}: {
  modes: OrderMode[];
  value: OrderMode;
  onPick: (m: OrderMode) => void;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Dine-in, pickup or delivery"
      className={`grid ${modes.length === 3 ? "grid-cols-3" : "grid-cols-2"} gap-1 p-1 rounded-full bg-white/[0.06] border border-white/10 ${className}`}
    >
      {modes.map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={value === m}
          onClick={() => onPick(m)}
          className={`py-3 rounded-full text-sm font-bold uppercase tracking-wider transition-all ${
            value === m ? "bg-brand-primary text-white" : "text-white/60 hover:text-white"
          }`}
        >
          {MODE_LABEL[m]}
        </button>
      ))}
    </div>
  );
}
