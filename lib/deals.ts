// The weekly deals shown in the pop-up. The discounts themselves are automatic
// discounts in Square (they apply at the register and at website checkout by
// the day the order is placed); this file is only the wording.
export type Deal = {
  weekday: string; // the day it runs, shop time
  kicker: string;
  title: string;
  body: string;
  href: string;
  photo?: string; // public path
  until?: string; // last day to advertise it, YYYY-MM-DD (shop time)
};

export const DEALS: Deal[] = [
  {
    weekday: "Monday",
    kicker: "Monday Night Football",
    title: "Sampler + a plate half off",
    body: "Grab The Sampler for the crew and add any single plate for half price. Mondays only.",
    href: "/menu",
    photo: "/pictures/menu/dish-composition.jpg",
    // Football season: set the last Monday here (and switch the rule off in Square) when it ends.
  },
  {
    weekday: "Tuesday",
    kicker: "BBQ Taco Tuesday",
    title: "Buy 2, get 1 free",
    body: "Tacos, nachos, taquitos or a quesadilla, $9.99 each with a side. Mix and match, third one's on us. Tuesdays only.",
    href: "/menu#specials",
    photo: "/pictures/menu/tuesday-special.jpg",
  },
];

/** Deals still running on `today` (YYYY-MM-DD, shop time). */
export function activeDeals(today: string): Deal[] {
  return DEALS.filter((d) => !d.until || today <= d.until);
}
