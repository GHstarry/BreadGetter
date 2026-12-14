export const MAX_CENTS = 100_000_000; // $1,000,000, upper limit for any amount

// Split amountCents evenly between userIds (pass them in trip join order).
// Cents that don't divide evenly go to the payer, so nobody else ever pays extra.
// If the payer isn't in the split, the earliest-joined people get 1 extra cent each.
// Example: splitEvenly(1000, [a, b, c], b) → a: 333, b: 334, c: 333
export function splitEvenly(amountCents, userIds, payerId) {
  const base = Math.floor(amountCents / userIds.length);
  const leftover = amountCents - base * userIds.length; // 0 up to userIds.length - 1

  const shares = userIds.map((user_id) => ({ user_id, share_cents: base }));
  const payerShare = shares.find((s) => s.user_id === payerId);

  if (payerShare) {
    payerShare.share_cents += leftover;
  } else {
    for (let i = 0; i < leftover; i++) shares[i].share_cents += 1;
  }
  return shares;
}
