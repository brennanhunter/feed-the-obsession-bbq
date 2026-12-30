import { track as vercelTrack } from "@vercel/analytics";

type Props = Parameters<typeof vercelTrack>[1];

// Anonymous event counts in Vercel Web Analytics. Vercel's track() silently
// drops anything sent before <Analytics /> has mounted (e.g. "Checkout opened"
// on a direct /order load), so start its queue first; the script drains it.
// Never pass names, addresses or contact details.
export function track(name: string, props?: Props) {
  const w = window as Window & { va?: (...p: unknown[]) => void; vaq?: unknown[] };
  if (!w.va) w.va = (...p) => void (w.vaq = w.vaq || []).push(p);
  vercelTrack(name, props);
}
