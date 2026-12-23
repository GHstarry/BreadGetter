export const MAX_CENTS = 100_000_000; // $1,000,000, upper limit for any amount

// Currencies people can pick. JPY and KRW have no cents, so amounts in them must be whole.
export const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "MXN", "AUD", "CHF", "CNY", "HKD", "INR", "THB", "SGD", "JPY", "KRW"];
export const ZERO_DECIMAL = ["JPY", "KRW"];

// Every amount is stored in hundredths ("cents"), even yen. unitOf is the smallest real
// amount in those hundredths: 1 for USD (one cent), 100 for JPY (one whole yen).
export function unitOf(currency) {
  return ZERO_DECIMAL.includes(currency) ? 100 : 1;
}

// Split amountCents evenly between userIds (pass them in trip join order).
// Cents that don't divide evenly go to the payer, so nobody else ever pays extra.
// If the payer isn't in the split, the earliest-joined people get 1 extra cent each.
// unit: split in steps of this many cents (100 for JPY, so nobody owes part of a yen).
// Example: splitEvenly(1000, [a, b, c], b) → a: 333, b: 334, c: 333
export function splitEvenly(amountCents, userIds, payerId, unit = 1) {
  const units = amountCents / unit; // whole number, since amounts are checked to be whole units
  const base = Math.floor(units / userIds.length);
  const leftover = units - base * userIds.length; // 0 up to userIds.length - 1

  const shares = userIds.map((user_id) => ({ user_id, share_cents: base * unit }));
  const payerShare = shares.find((s) => s.user_id === payerId);

  if (payerShare) {
    payerShare.share_cents += leftover * unit;
  } else {
    for (let i = 0; i < leftover; i++) shares[i].share_cents += unit;
  }
  return shares;
}

// The ONLY float math with money: amount × rate, rounded once to the nearest unit of the
// base currency (Math.round: .5 goes up). Done when an expense is saved; the result is stored.
// Example: convertCents(9000, 1.0825, "USD") → 9743 (€90.00 → $97.43)
export function convertCents(amountCents, rate, toCurrency) {
  const unit = unitOf(toCurrency);
  return Math.round((amountCents * rate) / unit) * unit;
}

// Each person's share of the converted total, using whole numbers only (no rate needed).
// Everyone gets floor(share × baseTotal ÷ total). The cents lost to rounding down go to the
// payer, or 1 each to the earliest-joined people if the payer isn't in the split (same rule
// as splitEvenly). So the converted shares always add up exactly to baseAmountCents.
// splits must be in join order. BigInt because share × baseTotal can pass 2^53 (e.g. KRW).
// Example: convertShares([a 3000, b 3000, c 3000], 9000, 9743, "USD", b) → a 3247, b 3249, c 3247
export function convertShares(splits, amountCents, baseAmountCents, baseCurrency, payerId) {
  const unit = unitOf(baseCurrency);
  const totalUnits = BigInt(baseAmountCents / unit);
  const amount = BigInt(amountCents);

  const shares = splits.map((s) => ({
    user_id: s.user_id,
    share_cents: Number((BigInt(s.share_cents) * totalUnits) / amount) * unit, // BigInt ÷ rounds down
  }));

  const assigned = shares.reduce((sum, s) => sum + s.share_cents, 0);
  const leftover = (baseAmountCents - assigned) / unit; // 0 up to shares.length - 1
  const payerShare = shares.find((s) => s.user_id === payerId);

  if (payerShare) {
    payerShare.share_cents += leftover * unit;
  } else {
    for (let i = 0; i < leftover; i++) shares[i].share_cents += unit;
  }
  return shares;
}
