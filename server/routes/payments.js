import { Router } from "express";
import { supabase } from "../db.js";
import { isUuid, isDate } from "../utils/validate.js";
import { MAX_CENTS } from "../utils/money.js";

const router = Router({ mergeParams: true });

// POST /api/trips/:tripId/payments  { from, to, amount_cents, spent_on }
// Records "from paid to back" as a special expense: paid by `from`, whole amount owed by `to`.
// That moves both balances toward 0 without any extra balance code.
router.post("/", async (req, res) => {
  const { tripId } = req.params;
  const { from, to, amount_cents, spent_on } = req.body ?? {};

  if (!Number.isInteger(amount_cents) || amount_cents <= 0 || amount_cents > MAX_CENTS) {
    return res.status(400).json({ error: "Enter an amount greater than 0" });
  }
  if (!isDate(spent_on)) return res.status(400).json({ error: "Pick a valid date" });
  if (!isUuid(from) || !isUuid(to)) return res.status(400).json({ error: "Both people must be trip members" });
  if (from === to) return res.status(400).json({ error: "Someone can't pay themselves" });

  const { data: members, error: membersError } = await supabase
    .from("trip_members")
    .select("user_id")
    .eq("trip_id", tripId)
    .in("user_id", [from, to]);
  if (membersError) return res.status(500).json({ error: membersError.message });
  if (members.length !== 2) return res.status(400).json({ error: "Both people must be trip members" });

  const { data: id, error } = await supabase.rpc("record_payment", {
    p_actor: req.user.id,
    p_trip_id: tripId,
    p_from: from,
    p_to: to,
    p_amount_cents: amount_cents,
    p_spent_on: spent_on,
  });
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json({ id });
});

export default router;
