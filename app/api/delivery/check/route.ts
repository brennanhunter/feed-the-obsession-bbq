import { pickupTimes, quoteDelivery, uberConfigured } from "@/lib/uber";
import { PREP_MINUTES } from "@/lib/delivery";
import { sendEmail } from "@/lib/mailer";
import { LOCATION_ID, square } from "@/lib/square";

// Runs every 30 minutes (vercel.json cron). Asks Uber for a delivery price
// (nothing is booked or billed) and emails Xtremery when delivery goes down or
// comes back. The last status is kept as a hidden field on FTO's Square
// location, as "up|<since>" or "down|<since>", so only changes send an email.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Uber's test keys always answer, so they get their own field and can't touch the live status.
const KEY = process.env.UBER_DIRECT_ENV === "live" ? "deliveryStatus" : "deliveryStatusTest";
const RETRY_MS = 15_000;

async function readStatus(): Promise<{ value: string | null; version?: number }> {
  try {
    const r = await square.locations.customAttributes.get({ locationId: LOCATION_ID, key: KEY });
    const a = r.customAttribute;
    return { value: typeof a?.value === "string" ? a.value : null, version: a?.version };
  } catch (e) {
    if ((e as { statusCode?: number }).statusCode === 404) return { value: null }; // never saved yet
    throw e;
  }
}

const ask = () =>
  quoteDelivery({
    // Downtown DeLand, well inside the delivery area.
    dropoff: { street: "421 N Woodland Blvd", city: "DeLand", zip: "32720" },
    dropoffPhone: "+13865074309",
    valueCents: 3000,
    times: pickupTimes(new Date(Date.now() + PREP_MINUTES * 60_000), false, 0),
  });

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!uberConfigured()) return Response.json({ skipped: "Uber isn't set up" });

  let q = await ask();
  if (!q.ok) {
    // One retry, so a brief Uber hiccup doesn't send an email.
    await new Promise((r) => setTimeout(r, RETRY_MS));
    q = await ask();
  }
  const now = q.ok ? "up" : "down";
  const reason = q.ok ? "" : q.message;

  const { value: saved, version } = await readStatus();
  const before = saved?.split("|")[0] ?? null;
  console.log(`[delivery check] ${now} (was ${before ?? "unknown"}) ${reason}`);
  if (before === now) return Response.json({ status: now, changed: false });

  // Overnight there may simply be no drivers, so only call it down when FTO
  // could be taking orders. The first check of the day catches a real outage.
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(new Date())
  );
  if (before && now === "down" && (hour < 11 || hour >= 21)) return Response.json({ status: now, changed: false, quiet: true });

  if (before) {
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const mail = await sendEmail({
      to: (process.env.ORDER_NOTIFY_TO ?? "hunter@xtremery.com")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      subject: now === "up" ? "✅ FTO delivery is back" : "⚠️ FTO delivery is down",
      html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6">${
        now === "up"
          ? "<p>Uber is giving delivery prices again, so customers can order delivery on the FTO site.</p><p>Next: email the people in Square with deliveryDown = true.</p>"
          : `<p>Uber is refusing deliveries. Customers are told delivery is down and can sign up to hear when it's back.</p><p><strong>Uber said:</strong> ${esc(reason)}</p>`
      }<p style="color:#666">The site checks every 30 minutes and only emails when this changes.</p></div>`,
      // Tied to the previous status, so a failed save below can't send it twice.
      idempotencyKey: `delivery-check/${KEY}/${now}/${saved}`,
    });
    // Not saved, so the next check tries the email again.
    if (!mail.ok) return Response.json({ status: now, changed: true, emailed: false }, { status: 502 });
  }
  await square.locations.customAttributes.upsert({
    locationId: LOCATION_ID,
    key: KEY,
    // Square refuses to change a saved value without its current version.
    customAttribute: { value: `${now}|${new Date().toISOString()}`, version },
  });
  return Response.json({ status: now, changed: true, emailed: Boolean(before) });
}
