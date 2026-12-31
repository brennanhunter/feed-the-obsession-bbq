// Single source of truth for business info (address, contact, Google links, SEO).
// Imported anywhere via `@/lib/business`.

const ADDRESS_FULL = "1204 E New York Ave, DeLand, FL 32724";
const q = encodeURIComponent(ADDRESS_FULL);
// From 2027 the shop opens every other Sunday (normal hours), starting Jan 3.
// The Sundays in between are closed: Jan 10, Jan 24, Feb 7, and so on.
const SUNDAY_RULE_START = "2027-01-01";
function closedAlternateSundays(): string[] {
  const out: string[] = [];
  const day = new Date(Date.UTC(2027, 0, 10)); // first closed Sunday
  const end = Date.UTC(2029, 0, 1);
  while (day.getTime() < end) {
    out.push(day.toISOString().slice(0, 10));
    day.setUTCDate(day.getUTCDate() + 14);
  }
  return out;
}
const todayET = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

const nameAndAddress = encodeURIComponent(`Feed The Obsession Barbecue, ${ADDRESS_FULL}`);

export const business = {
  name: "Feed The Obsession BBQ",
  // Canonical production origin (no trailing slash). Must be the www address:
  // the bare domain redirects to it.
  url: "https://www.feedtheobsessionbbq.com",
  tagline: "Veteran-Owned Wood-Smoked BBQ in DeLand, FL",

  phone: "386-507-4309",
  phoneHref: "tel:386-507-4309",
  email: "feedtheobsession.joe@gmail.com",
  emailHref: "mailto:feedtheobsession.joe@gmail.com",

  address: {
    street: "1204 E New York Ave",
    city: "DeLand",
    state: "FL",
    zip: "32724",
    country: "US",
    full: ADDRESS_FULL,
  },

  // SEO / structured-data attributes
  priceRange: "$$",
  cuisine: ["Barbecue", "American", "Southern"],
  // Areas you want to rank for / serve (used in structured data).
  areaServed: ["DeLand", "Orange City", "DeBary", "Deltona", "Lake Helen", "Volusia County"],
  // Open daily 12–8 PM, Friday 12–9 PM.
  // Note: they often stay open later when it's busy — the structured data below
  // lists the guaranteed hours, since Google treats these as hard closing times.
  hours: [
    {
      days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Saturday"],
      opens: "12:00",
      closes: "20:00",
    },
    {
      days: ["Friday"],
      opens: "12:00",
      closes: "21:00",
    },
  ] as { days: string[]; opens: string; closes: string }[],
  get hoursDisplay(): string {
    return todayET() >= SUNDAY_RULE_START
      ? "Mon–Sat 12–8 PM · Fri 12–9 PM · Every other Sun 12–8 PM"
      : "Daily 12–8 PM · Fri 12–9 PM";
  },
  // Whole days the shop is closed (holidays), as YYYY-MM-DD in Eastern time.
  // The site shows "Closed today", offers no pickup times that day, and
  // checkout refuses orders for it.
  closedDates: [
    "2026-11-26",
    "2026-11-27",
    "2026-11-29",
    "2026-12-19",
    "2026-12-20",
    "2026-12-24",
    "2026-12-25",
    "2026-12-26",
    ...closedAlternateSundays(),
  ] as string[],

  // From the Google profile; update when it moves (checked 2026-12-31).
  google: { rating: "4.8", reviews: 21 },

  maps: {
    // Turn-by-turn directions to the shop.
    directions: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
    // Google Business Profile (hours, photos, reviews) via a name+address Maps lookup.
    profile: `https://www.google.com/maps/search/?api=1&query=${nameAndAddress}`,
    // Deep link to leave a Google review.
    review: "https://g.page/r/CdDIsat0xgNAEBM/review",
    // Keyless embeddable map for an <iframe>.
    embed: `https://maps.google.com/maps?q=${q}&z=15&output=embed`,
  },

  social: {
    facebook: "https://www.facebook.com/profile.php?id=61573454007742",
    instagram: "https://www.instagram.com/feed_the_obsession_outdoors/",
  },
} as const;
