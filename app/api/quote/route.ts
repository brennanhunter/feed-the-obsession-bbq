import { square, LOCATION_ID } from "@/lib/square";
import { checkPicks, getMenuMap, type ChoicePick } from "@/lib/catalog";

// Exact totals for the cart, from Square itself (same pricing + Florida sales
// tax the checkout will charge), so the order page shows tax to the cent before
// paying. Nothing is created in Square: orders.calculate is a dry run.
export type QuoteLine = { unitCents?: number; problem?: string };
type Line = { id: string; quantity: number; picks?: ChoicePick[] };

export async function POST(req: Request) {
  let body: { items?: Line[] };
  try {
    body = await req.json();
  } catch {
    return new Response("Bad request body", { status: 400 });
  }
  const lines = Array.isArray(body.items) ? body.items.slice(0, 100) : [];
  if (lines.length === 0) return Response.json({ subtotalCents: 0, taxCents: 0, totalCents: 0 });

  const menu = await getMenuMap();
  const lineItems = [];
  // One answer per cart line, in order: today's price each (Square's), or why
  // it can't be ordered. The order page fixes saved carts with it.
  const status: QuoteLine[] = lines.map(() => ({}));
  const priced: { at: number; qty: number }[] = []; // which cart line each Square line is
  for (const [at, line] of lines.entries()) {
    const item = menu.get(String(line.id));
    const qty = Math.floor(Number(line.quantity));
    if (!Number.isFinite(qty) || qty < 1) continue;
    if (!item) {
      status[at].problem = "This isn't on the menu anymore. Please remove it.";
      continue;
    }
    if (item.soldOut) status[at].problem = "Sold out right now. Please remove it.";
    let picks: ChoicePick[] = [];
    if (item.choices?.length) {
      const checked = checkPicks(item, Array.isArray(line.picks) ? line.picks : []);
      if (checked.ok) picks = checked.picks;
      else {
        // Missing options would price it wrong, so leave this line's price alone.
        status[at].problem ??= `${checked.error}. Tap Edit to change it, or remove it.`;
        continue;
      }
    }
    priced.push({ at, qty });
    lineItems.push({
      catalogObjectId: item.id,
      quantity: String(qty),
      ...(picks.length ? { modifiers: picks.map((p) => ({ catalogObjectId: p.id, quantity: String(p.qty) })) } : {}),
    });
  }
  if (lineItems.length === 0) return Response.json({ subtotalCents: 0, taxCents: 0, totalCents: 0, lines: status });

  try {
    const res = await square.orders.calculate({
      // Taxes and Square's automatic discounts (the day deals: Monday Night
      // Football, Taco Tuesday) apply the same way they do at the register.
      order: { locationId: LOCATION_ID, lineItems, pricingOptions: { autoApplyTaxes: true, autoApplyDiscounts: true } },
    });
    const total = Number(res.order?.totalMoney?.amount ?? 0);
    const tax = Number(res.order?.totalTaxMoney?.amount ?? 0);
    const discount = Number(res.order?.totalDiscountMoney?.amount ?? 0);
    const squareLines = res.order?.lineItems ?? [];
    if (squareLines.length === priced.length)
      priced.forEach(({ at, qty }, n) => {
        const gross = squareLines[n].grossSalesMoney?.amount; // item + options, before deals and tax
        if (gross != null) status[at].unitCents = Math.round(Number(gross) / qty);
      });
    const deals = [...new Set((res.order?.discounts ?? []).map((d) => (d.name ?? "").trim()).filter(Boolean))];
    // subtotalCents stays the food at menu prices; the deal is its own line.
    return Response.json({
      subtotalCents: total - tax + discount,
      discountCents: discount,
      discountLabel: deals.join(" + "),
      taxCents: tax,
      totalCents: total,
      lines: status,
    });
  } catch (e) {
    console.error("[quote] Square calculate failed", e);
    return new Response("Couldn't price the order", { status: 502 });
  }
}
