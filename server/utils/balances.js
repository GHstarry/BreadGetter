// Net balance per person from a trip's expenses.
// expenses: [{ paid_by, amount_cents, splits: [{ user_id, share_cents }] }]
// Returns { userId: { paid_cents, owed_cents, net_cents } }, where net = paid − owed.
// Positive net: the group owes them. Negative: they owe the group. All nets sum to 0.
export function computeBalances(expenses) {
  const totals = {};
  const person = (id) => (totals[id] ||= { paid_cents: 0, owed_cents: 0, net_cents: 0 });

  for (const e of expenses) {
    person(e.paid_by).paid_cents += e.amount_cents;
    for (const s of e.splits) person(s.user_id).owed_cents += s.share_cents;
  }
  for (const t of Object.values(totals)) t.net_cents = t.paid_cents - t.owed_cents;
  return totals;
}

// Greedy settle-up: the biggest debtor pays the biggest creditor as much as they can,
// which brings at least one of them to 0. Repeat until everyone is at 0.
// nets: { userId: net_cents }. Returns [{ from, to, amount_cents }], at most (people − 1) payments.
export function settleUp(nets) {
  const left = Object.entries(nets)
    .filter(([, net]) => net !== 0)
    .map(([id, net]) => ({ id, net }));
  const payments = [];

  while (left.length > 0) {
    // Ties broken by id so the same balances always give the same payments
    left.sort((a, b) => a.net - b.net || a.id.localeCompare(b.id));
    const debtor = left[0];                 // most negative
    const creditor = left[left.length - 1]; // most positive
    const amount = Math.min(-debtor.net, creditor.net);

    payments.push({ from: debtor.id, to: creditor.id, amount_cents: amount });
    debtor.net += amount;
    creditor.net -= amount;

    // Drop whoever is settled (one of them always is)
    for (let i = left.length - 1; i >= 0; i--) if (left[i].net === 0) left.splice(i, 1);
  }
  return payments;
}
