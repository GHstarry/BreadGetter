import { Router } from "express";
import { supabase } from "../db.js";
import { isUuid, isDate } from "../utils/validate.js";
import { splitEvenly, MAX_CENTS } from "../utils/money.js";

const router = Router({ mergeParams: true });

// Current members' ids in join order (earliest first). Used for checks and the penny rule.
async function getMemberIds(tripId) {
  const { data, error } = await supabase
    .from("trip_members")
    .select("user_id")
    .eq("trip_id", tripId)
    .order("joined_at");
  return { memberIds: data?.map((m) => m.user_id), error };
}

// Check what the browser sent and work out everyone's share. Returns { expense } or { error }.
// Body: { description, amount_cents, spent_on, paid_by, split: "even", participants: [userId] }
//   or: { ..., split: "custom", shares: [{ user_id, share_cents }] }
function cleanExpense(body, memberIds) {
  const description = String(body.description ?? "").trim();
  if (!description) return { error: "Description is required" };
  if (description.length > 100) return { error: "Description is too long" };

  const amount = body.amount_cents;
  if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_CENTS) {
    return { error: "Enter an amount greater than 0" };
  }
  if (!isDate(body.spent_on)) return { error: "Pick a valid date" };
  if (!memberIds.includes(body.paid_by)) return { error: "The payer must be a trip member" };

  let splits;
  if (body.split === "even") {
    const picked = Array.isArray(body.participants) ? body.participants : [];
    if (picked.length === 0) return { error: "Pick at least one person to split with" };
    if (!picked.every((id) => memberIds.includes(id))) {
      return { error: "Everyone in the split must be a trip member" };
    }
    // Filtering memberIds keeps join order and drops duplicates
    const ids = memberIds.filter((id) => picked.includes(id));
    splits = splitEvenly(amount, ids, body.paid_by);
  } else if (body.split === "custom") {
    const shares = Array.isArray(body.shares) ? body.shares : [];
    const seen = new Set();
    splits = [];
    for (const s of shares) {
      if (!memberIds.includes(s?.user_id)) return { error: "Everyone in the split must be a trip member" };
      if (seen.has(s.user_id)) return { error: "Someone is listed twice" };
      if (!Number.isInteger(s.share_cents) || s.share_cents < 0) return { error: "Shares can't be negative" };
      seen.add(s.user_id);
      if (s.share_cents > 0) splits.push({ user_id: s.user_id, share_cents: s.share_cents });
    }
    const total = splits.reduce((sum, s) => sum + s.share_cents, 0);
    if (total !== amount) {
      return { error: `Shares add up to ${(total / 100).toFixed(2)}, but the total is ${(amount / 100).toFixed(2)}` };
    }
  } else {
    return { error: "Choose an even or custom split" };
  }

  return { expense: { description, amount_cents: amount, spent_on: body.spent_on, paid_by: body.paid_by, splits } };
}

// Arguments for the save_expense SQL function (see the Step 6a SQL)
function saveArgs(req, expenseId, expense) {
  return {
    p_actor: req.user.id,
    p_trip_id: req.params.tripId,
    p_expense_id: expenseId, // null = create
    p_description: expense.description,
    p_amount_cents: expense.amount_cents,
    p_spent_on: expense.spent_on,
    p_paid_by: expense.paid_by,
    p_splits: expense.splits,
  };
}

// Turn database errors into responses
function sendDbError(res, error) {
  if (error.code === "23505") return res.status(400).json({ error: "Someone is listed twice" });
  if (error.code === "23514") return res.status(400).json({ error: "Shares must add up to the total" });
  if (error.code?.startsWith("22")) return res.status(400).json({ error: "Invalid amount or date" });
  return res.status(500).json({ error: error.message });
}

// GET /api/trips/:tripId/expenses (newest first, with each person's share)
router.get("/", async (req, res) => {
  const { data, error } = await supabase
    .from("expenses")
    .select(
      // !expenses_paid_by_fkey: expenses reach profiles two ways (paid_by, and through
      // expense_splits), so name the paid_by link
      "id, description, amount_cents, currency, spent_on, paid_by, is_payment, " +
        "payer:profiles!expenses_paid_by_fkey(display_name), " +
        "expense_splits(user_id, share_cents, profiles(display_name))"
    )
    .eq("trip_id", req.params.tripId)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) return sendDbError(res, error);
  res.json(
    data.map(({ payer, expense_splits, ...e }) => ({
      ...e,
      payer_name: payer?.display_name,
      splits: expense_splits.map((s) => ({
        user_id: s.user_id,
        display_name: s.profiles?.display_name,
        share_cents: s.share_cents,
      })),
    }))
  );
});

// POST /api/trips/:tripId/expenses
router.post("/", async (req, res) => {
  const { memberIds, error: membersError } = await getMemberIds(req.params.tripId);
  if (membersError) return sendDbError(res, membersError);

  const { expense, error: invalid } = cleanExpense(req.body ?? {}, memberIds);
  if (invalid) return res.status(400).json({ error: invalid });

  const { data: id, error } = await supabase.rpc("save_expense", saveArgs(req, null, expense));
  if (error) return sendDbError(res, error);
  res.status(201).json({ id });
});

// PUT /api/trips/:tripId/expenses/:expenseId
router.put("/:expenseId", async (req, res) => {
  const { tripId, expenseId } = req.params;
  if (!isUuid(expenseId)) return res.status(404).json({ error: "Expense not found" });

  // Payments (Step 7) have a single fixed share, so they're deleted and re-recorded instead
  const { data: existing, error: existingError } = await supabase
    .from("expenses")
    .select("is_payment")
    .eq("id", expenseId)
    .eq("trip_id", tripId)
    .maybeSingle();
  if (existingError) return sendDbError(res, existingError);
  if (existing?.is_payment) {
    return res.status(400).json({ error: "Payments can't be edited. Delete it and record it again." });
  }

  const { memberIds, error: membersError } = await getMemberIds(tripId);
  if (membersError) return sendDbError(res, membersError);

  const { expense, error: invalid } = cleanExpense(req.body ?? {}, memberIds);
  if (invalid) return res.status(400).json({ error: invalid });

  const { data: id, error } = await supabase.rpc("save_expense", saveArgs(req, expenseId, expense));
  if (error) return sendDbError(res, error);
  if (!id) return res.status(404).json({ error: "Expense not found" }); // not in this trip
  res.json({ id });
});

// DELETE /api/trips/:tripId/expenses/:expenseId
router.delete("/:expenseId", async (req, res) => {
  const { tripId, expenseId } = req.params;
  if (!isUuid(expenseId)) return res.status(404).json({ error: "Expense not found" });

  const { data: deleted, error } = await supabase.rpc("delete_expense", {
    p_actor: req.user.id,
    p_trip_id: tripId,
    p_expense_id: expenseId,
  });
  if (error) return sendDbError(res, error);
  if (!deleted) return res.status(404).json({ error: "Expense not found" });
  res.status(204).end();
});

export default router;
