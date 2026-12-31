import { randomUUID } from "node:crypto";
import { addressLine, cleanAddress, deliveryAllowedOnServer, e164, PREP_MINUTES, zipDeliverable } from "@/lib/delivery";
import { sendEmail } from "@/lib/mailer";
import { square } from "@/lib/square";
import { pickupTimes, quoteDelivery, uberConfigured } from "@/lib/uber";

// Delivery is down and the customer submitted their info so we can tell them
// (with a deal) when it's back. Saved as a row in FTO's Square customer
// directory with the custom field deliveryDown = true, and emailed to Xtremery.
const DELIVERY_DOWN_KEY = "deliveryDown";
const MAX_PER_HOUR = 30; // per server instance
let hits: number[] = [];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function POST(req: Request) {
  if (!deliveryAllowedOnServer() || !uberConfigured()) return new Response("Delivery isn't available yet", { status: 404 });
  let body: { name?: string; phone?: string; email?: string; address?: unknown; foodCents?: number };
  try {
    body = await req.json();
  } catch {
    return new Response("Bad request body", { status: 400 });
  }
  const name = String(body.name ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 200);
  const phone = e164(String(body.phone ?? ""));
  const address = cleanAddress(body.address as never);
  if (!name || !phone || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !address || !zipDeliverable(address.zip)) {
    return new Response("Please add your name, phone, email and delivery address", { status: 400 });
  }
  const now = Date.now();
  hits = hits.filter((t) => t > now - 3_600_000);
  if (hits.length >= MAX_PER_HOUR) return new Response("Too many tries right now, please call us", { status: 429 });
  hits.push(now);
  const foodCents = Math.max(0, Math.min(100_000, Math.round(Number(body.foodCents) || 0)));

  // Only take names while it's really down.
  const q = await quoteDelivery({
    dropoff: address,
    dropoffPhone: phone,
    valueCents: foodCents,
    times: pickupTimes(new Date(now + PREP_MINUTES * 60_000), false, 0),
  });
  if (q.ok) return new Response("Good news: delivery just came back! Refresh the page to order.", { status: 409 });

  let saved = false;
  try {
    const found = await square.customers.search({ limit: BigInt(1), query: { filter: { emailAddress: { exact: email } } } });
    // An existing customer's details are left alone; only the flag is added.
    let id = found.customers?.[0]?.id;
    if (!id) {
      const [first, ...rest] = name.split(" ");
      const made = await square.customers.create({
        idempotencyKey: randomUUID(),
        givenName: first,
        familyName: rest.join(" ") || undefined,
        emailAddress: email,
        phoneNumber: phone,
        address: {
          addressLine1: address.street,
          addressLine2: address.unit,
          locality: address.city,
          administrativeDistrictLevel1: "FL",
          postalCode: address.zip,
          country: "US",
        },
        note: "Tried to order website delivery while it was down",
      });
      id = made.customer?.id;
    }
    if (id) {
      await square.customers.customAttributes.upsert({ customerId: id, key: DELIVERY_DOWN_KEY, customAttribute: { value: true } });
      saved = true;
    }
  } catch (e) {
    console.error("[delivery waitlist] Square save failed", e);
  }

  const mail = await sendEmail({
    to: (process.env.ORDER_NOTIFY_TO ?? "hunter@xtremery.com")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    subject: `🚗 FTO delivery waitlist: ${name}`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6">
      <p>They tried to order delivery while it's down and want to hear when it's back.</p>
      <p><strong>Name:</strong> ${esc(name)}<br/><strong>Email:</strong> ${esc(email)}<br/><strong>Phone:</strong> ${esc(phone)}<br/><strong>Address:</strong> ${esc(addressLine(address))}<br/><strong>Food in cart:</strong> $${(foodCents / 100).toFixed(2)}</p>
      <p>${saved ? "Saved in Square customers with deliveryDown = true." : "<strong>Could not save to Square. This email is the only copy.</strong>"}</p></div>`,
  });
  if (!saved && !mail.ok) return new Response("We couldn't save that, please try again or call us", { status: 502 });
  return Response.json({ ok: true });
}
