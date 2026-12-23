import { Router } from "express";
import { supabase } from "../db.js";
import { computeBalances, settleUp } from "../utils/balances.js";
import { convertShares } from "../utils/money.js";

const router = Router({ mergeParams: true });

// GET /api/trips/:tripId/balances
// { currency, balances: [{ user_id, display_name, is_member, paid_cents, owed_cents, net_cents }],
//   payments: [{ from_id, from_name, to_id, to_name, amount_cents }] }
router.get("/", async (req, res) => {
  const { tripId } = req.params;

  const { data: members, error: membersError } = await supabase
    .from("trip_members")
    .select("user_id, joined_at, trips(base_currency)")
    .eq("trip_id", tripId)
    .order("joined_at");
  if (membersError) return res.status(500).json({ error: membersError.message });
  const currency = members[0]?.trips?.base_currency ?? "USD";
  const memberIds = members.map((m) => m.user_id);

  const { data: expenses, error } = await supabase
    .from("expenses")
    .select("paid_by, amount_cents, base_amount_cents, expense_splits(user_id, share_cents)")
    .eq("trip_id", tripId);
  if (error) return res.status(500).json({ error: error.message });

  // Join order for the penny rule: members first, then people who left (by id, so it never changes)
  const rank = (id) => (memberIds.includes(id) ? memberIds.indexOf(id) : Infinity);
  const byJoinOrder = (a, b) => rank(a.user_id) - rank(b.user_id) || a.user_id.localeCompare(b.user_id);

  // Everything in the trip's base currency: the stored converted total, and shares of it
  const totals = computeBalances(
    expenses.map((e) => ({
      paid_by: e.paid_by,
      amount_cents: e.base_amount_cents,
      splits: convertShares(
        [...e.expense_splits].sort(byJoinOrder), e.amount_cents, e.base_amount_cents, currency, e.paid_by
      ),
    }))
  );

  // Current members show up even with no expenses yet (balance 0)
  for (const id of memberIds) totals[id] ||= { paid_cents: 0, owed_cents: 0, net_cents: 0 };

  // Names for everyone, including people who left but still have expenses
  const ids = Object.keys(totals);
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in("id", ids);
  if (profilesError) return res.status(500).json({ error: profilesError.message });
  const nameOf = (id) => profiles.find((p) => p.id === id)?.display_name ?? "Someone";

  // Members in join order first, then anyone who left
  const ordered = [...memberIds, ...ids.filter((id) => !memberIds.includes(id))];
  const balances = ordered.map((id) => ({
    user_id: id,
    display_name: nameOf(id),
    is_member: memberIds.includes(id),
    ...totals[id],
  }));

  const nets = Object.fromEntries(ids.map((id) => [id, totals[id].net_cents]));
  const payments = settleUp(nets).map((p) => ({
    from_id: p.from,
    from_name: nameOf(p.from),
    to_id: p.to,
    to_name: nameOf(p.to),
    amount_cents: p.amount_cents,
  }));

  res.json({ currency, balances, payments });
});

export default router;
