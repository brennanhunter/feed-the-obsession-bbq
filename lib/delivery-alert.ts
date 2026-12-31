import { createHash } from "node:crypto";
import { addressLine, type DeliveryAddress } from "./delivery";
import { sendEmail } from "./mailer";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const MAX_PER_HOUR = 10; // per server instance, so a bot can't flood the inbox
let sent: number[] = [];

// Tells Xtremery a customer wanted delivery and couldn't get it for a reason
// that isn't their address. One email per address per day at each step (the
// key makes Resend skip repeats). Never throws.
export async function alertDeliveryDown(a: {
  step: "price" | "payment";
  reason: string;
  dropoff: DeliveryAddress;
  phone?: string;
  name?: string;
  email?: string;
  foodCents: number;
}) {
  const now = Date.now();
  sent = sent.filter((t) => t > now - 3_600_000);
  if (sent.length >= MAX_PER_HOUR) return;
  sent.push(now);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(now);
  const address = addressLine(a.dropoff);
  const key = createHash("sha256").update(`${day}|${a.step}|${address.toLowerCase()}`).digest("hex").slice(0, 32);
  const row = (k: string, v?: string) => (v ? `<strong>${k}:</strong> ${esc(v)}<br/>` : "");
  await sendEmail({
    to: (process.env.ORDER_NOTIFY_TO ?? "hunter@xtremery.com")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    subject: "⚠️ FTO delivery is failing: a customer couldn't order",
    html: `<div style="font-family:Arial,Helvetica,sans-serif;color:#111;max-width:520px;font-size:14px;line-height:1.6">
      <p>Someone tried to get delivery on the FTO site and Uber refused. ${
        a.step === "payment"
          ? "It happened when they tapped Pay. Their card was not charged."
          : "It happened when they entered their address, before paying."
      } The site told them delivery is down and to order pickup.</p>
      <p>${row("Uber said", a.reason)}${row("Address", address)}${row("Name", a.name)}${row("Phone", a.phone)}${row("Email", a.email)}${row("Food in cart", `$${(a.foodCents / 100).toFixed(2)}`)}</p>
      <p style="color:#666">You get one of these per address per day.</p></div>`,
    idempotencyKey: `delivery-down/${key}`,
  });
}
