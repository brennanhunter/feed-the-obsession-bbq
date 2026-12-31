import { business } from "./business";

// Square's payment error codes, in words a customer can act on. Square's own
// text ("Authorization error: 'GENERIC_DECLINE'") never reaches the page.
const NOT_CHARGED = "You weren't charged.";
const OTHER_CARD = "Please try another card, or call your bank.";

const MESSAGES: Record<string, string> = {
  CVV_FAILURE: `The security code (CVV) didn't match. ${NOT_CHARGED} Check the 3 or 4 digits on your card and try again.`,
  ADDRESS_VERIFICATION_FAILURE: `The billing ZIP code didn't match your card. ${NOT_CHARGED} Check it and try again.`,
  INVALID_POSTAL_CODE: `The billing ZIP code didn't match your card. ${NOT_CHARGED} Check it and try again.`,
  INSUFFICIENT_FUNDS: `Your bank said there isn't enough available on that card. ${NOT_CHARGED} Please try another card.`,
  CARD_EXPIRED: `That card has expired. ${NOT_CHARGED} Please try another card.`,
  TRANSACTION_LIMIT: `That's over your card's spending limit. ${NOT_CHARGED} ${OTHER_CARD}`,
  CARD_NOT_SUPPORTED: `We can't take that type of card. ${NOT_CHARGED} Please try another card.`,
  TEMPORARY_ERROR: `The card system hiccuped. ${NOT_CHARGED} Please try again in a minute.`,
};
for (const c of ["BAD_EXPIRATION", "EXPIRATION_FAILURE", "INVALID_EXPIRATION", "INVALID_EXPIRATION_DATE", "INVALID_EXPIRATION_YEAR"])
  MESSAGES[c] = `The expiration date didn't match. ${NOT_CHARGED} Check it and try again.`;
for (const c of ["PAN_FAILURE", "INVALID_CARD", "INVALID_CARD_DATA"])
  MESSAGES[c] = `That card number didn't go through. ${NOT_CHARGED} Check the number and try again.`;
for (const c of ["CARD_TOKEN_EXPIRED", "CARD_TOKEN_USED"])
  MESSAGES[c] = `The card form timed out. ${NOT_CHARGED} Please refresh the page and try again.`;
for (const c of [
  "GENERIC_DECLINE",
  "CARD_DECLINED",
  "CARD_DECLINED_CALL_ISSUER",
  "CARD_DECLINED_VERIFICATION_REQUIRED",
  "INVALID_ACCOUNT",
  "VOICE_FAILURE",
])
  MESSAGES[c] = `Your bank declined that card. ${NOT_CHARGED} ${OTHER_CARD}`;

/** What to tell the customer, and whether it was their card (402) or something on our side (502). */
export function checkoutError(err: unknown): { message: string; status: 402 | 502 } {
  const errors = (err as { errors?: { code?: string }[] } | null)?.errors;
  for (const e of Array.isArray(errors) ? errors : []) {
    const message = e.code && MESSAGES[e.code];
    if (message) return { message, status: 402 };
  }
  // Unknown, so don't promise anything about the charge.
  return {
    message: `Something went wrong on our end and we couldn't confirm your order. Please call us at ${business.phone} before trying again.`,
    status: 502,
  };
}
