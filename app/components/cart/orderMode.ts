// Dine-in, pickup or delivery, chosen on the menu or the order page so the two
// pages agree. Pickup/delivery is remembered in this browser (localStorage);
// dine-in only for this visit (sessionStorage), so a customer who scanned the
// bar card at McSorley's isn't stuck in dine-in next time they order from home.
// Client-only helpers.
import { track } from "@/lib/track";
import { DELIVERY_FLAG } from "@/lib/delivery";

export type OrderMode = "DINE_IN" | "PICKUP" | "DELIVERY";
const KEY = "fto-order-mode";
const DINE_KEY = "fto-dine-in";
const ASKED_KEY = "fto-mode-asked"; // "Pickup or delivery?" already shown this visit
const CHANGED = "fto:order-mode";

export const MODE_LABEL: Record<OrderMode, string> = { DINE_IN: "Dine-in", PICKUP: "Pickup", DELIVERY: "Delivery" };

// A link can choose the mode: ?mode=dine-in | pickup | delivery. Google Business
// Profile's "Order online" links use pickup/delivery so the menu opens on the
// one the customer tapped; the printed bar card's QR (utm_source=table_card)
// opens Dine-in.
function modeFromUrl(): OrderMode | null {
  const q = new URLSearchParams(window.location.search);
  const m = q.get("mode")?.toLowerCase();
  if (q.get("utm_source") === "table_card" || m === "dine-in") return "DINE_IN";
  if (m === "pickup" || m === "takeout" || m === "take-out") return "PICKUP";
  if (m === "delivery") return "DELIVERY";
  return null;
}

// Delivery shows for everyone when NEXT_PUBLIC_DELIVERY=on. With "preview",
// only on browsers that opened /order?delivery=preview once (?delivery=off undoes it).
// Call only after hydration (reads window).
export function deliveryVisible(): boolean {
  if (DELIVERY_FLAG === "on") return true;
  if (DELIVERY_FLAG !== "preview") return false;
  const p = new URLSearchParams(window.location.search).get("delivery");
  try {
    if (p === "preview") localStorage.setItem("fto-delivery-preview", "1");
    if (p === "off") localStorage.removeItem("fto-delivery-preview");
    return localStorage.getItem("fto-delivery-preview") === "1";
  } catch {
    return p === "preview";
  }
}

// Modes offered right now (delivery only when the delivery flag shows it).
export function modesAvailable(): OrderMode[] {
  return deliveryVisible() ? ["DINE_IN", "PICKUP", "DELIVERY"] : ["DINE_IN", "PICKUP"];
}

export function readOrderMode(): OrderMode {
  if (typeof window === "undefined") return "PICKUP";
  try {
    const fromUrl = modeFromUrl();
    if (fromUrl) saveOrderMode(fromUrl);
    if (sessionStorage.getItem(DINE_KEY) === "1") return "DINE_IN";
    return localStorage.getItem(KEY) === "DELIVERY" ? "DELIVERY" : "PICKUP";
  } catch {
    return modeFromUrl() ?? "PICKUP";
  }
}

export function saveOrderMode(m: OrderMode) {
  try {
    if (m === "DINE_IN") {
      sessionStorage.setItem(DINE_KEY, "1");
    } else {
      sessionStorage.removeItem(DINE_KEY);
      localStorage.setItem(KEY, m);
    }
  } catch {
    /* private mode etc. — the choice just won't carry over */
  }
}

// The customer tapped a mode: remember it, tell any other switch on the page,
// and count it. `where` says which control they used.
export function chooseOrderMode(m: OrderMode, where: "menu" | "first item" | "checkout" | "checkout nudge") {
  saveOrderMode(m);
  window.dispatchEvent(new CustomEvent<OrderMode>(CHANGED, { detail: m }));
  track("Order mode picked", { mode: MODE_LABEL[m], where });
}

export function onOrderModeChange(fn: (m: OrderMode) => void): () => void {
  const on = (e: Event) => fn((e as CustomEvent<OrderMode>).detail);
  window.addEventListener(CHANGED, on);
  return () => window.removeEventListener(CHANGED, on);
}

// Should we ask "How do you want it?" now? Only when delivery is offered, the
// customer never picked a mode (here, by link, or on an earlier visit), and we
// haven't asked this visit. Marks it asked.
export function shouldAskMode(): boolean {
  if (!deliveryVisible()) return false;
  try {
    if (modeFromUrl() || localStorage.getItem(KEY) || sessionStorage.getItem(DINE_KEY) || sessionStorage.getItem(ASKED_KEY))
      return false;
    sessionStorage.setItem(ASKED_KEY, "1");
    return true;
  } catch {
    return false; // can't remember the answer, so don't nag on every item
  }
}
