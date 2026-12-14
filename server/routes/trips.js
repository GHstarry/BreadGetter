import { Router } from "express";
import { supabase } from "../db.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireTripMember } from "../middleware/requireTripMember.js";
import itineraryRouter from "./itinerary.js";
import expensesRouter from "./expenses.js";
import activityRouter from "./activity.js";
import balancesRouter from "./balances.js";
import paymentsRouter from "./payments.js";

const router = Router();
router.use(requireAuth);

// GET /api/trips — trips that I belong to
router.get("/", async (req, res) => {
  const { data, error } = await supabase
    .from("trip_members")
    .select("role, trips(id, name, start_date, end_date, base_currency)")
    .eq("user_id", req.user.id)
    .order("joined_at", { ascending: false });

  if (error) return res.status(500).json({ error: error.message });
  res.json(data.map((row) => ({ ...row.trips, role: row.role })));
});

// POST /api/trips to create a trip
router.post("/", async (req, res) => {
  const name = (req.body.name || "").trim();
  const { start_date, end_date } = req.body;

  if (!name) return res.status(400).json({ error: "Trip name is required" });
  if (name.length > 100) return res.status(400).json({ error: "Trip name is too long" });

  const { data, error } = await supabase
    .from("trips")
    .insert({
      name,
      start_date: start_date || null,
      end_date: end_date || null,
      created_by: req.user.id,
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23514") {
      return res.status(400).json({ error: "End date can't be before the start date" });
    }
    return res.status(500).json({ error: error.message });
  }
  res.status(201).json(data);
});

// POST /api/trips/join to join with an invite code
router.post("/join", async (req, res) => {
  const code = (req.body.code || "").trim().toLowerCase();
  if (!code) return res.status(400).json({ error: "Enter an invite code" });

  const { data: trip, error } = await supabase
    .from("trips")
    .select("id, name")
    .eq("invite_code", code)
    .maybeSingle();

  if (error) return res.status(500).json({ error: error.message });
  if (!trip) return res.status(404).json({ error: "No trip found with that code" });

  const { error: joinError } = await supabase
    .from("trip_members")
    .insert({ trip_id: trip.id, user_id: req.user.id });

  // 23505 = unique violation means already a member
  if (joinError && joinError.code !== "23505") {
    return res.status(500).json({ error: joinError.message });
  }
  res.json(trip);
});

// GET /api/trips/:tripId to fetch trip details and members
router.get("/:tripId", requireTripMember, async (req, res) => {
  const { tripId } = req.params;

  const { data: trip, error } = await supabase
    .from("trips")
    .select("id, name, start_date, end_date, base_currency, invite_code")
    .eq("id", tripId)
    .single();
  if (error) return res.status(500).json({ error: error.message });

  const { data: members, error: membersError } = await supabase
    .from("trip_members")
    .select("role, profiles(id, display_name)")
    .eq("trip_id", tripId)
    .order("joined_at");
  if (membersError) return res.status(500).json({ error: membersError.message });

  res.json({
    ...trip,
    myRole: req.membership.role,
    myId: req.user.id,
    members: members.map((m) => ({
      id: m.profiles.id,
      display_name: m.profiles.display_name,
      role: m.role,
    })),
  });
});

// PATCH /api/trips/:tripId to rename a trip (owner only)
router.patch("/:tripId", requireTripMember, async (req, res) => {
  if (req.membership.role !== "owner") {
    return res.status(403).json({ error: "Only the host can rename this trip" });
  }
  const name = String(req.body?.name ?? "").trim();
  if (!name) return res.status(400).json({ error: "Trip name is required" });
  if (name.length > 100) return res.status(400).json({ error: "Trip name is too long" });

  const { data, error } = await supabase
    .from("trips")
    .update({ name })
    .eq("id", req.params.tripId)
    .select("name")
    .single();
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// DELETE /api/trips/:tripId to delete a trip (owner only)
router.delete("/:tripId", requireTripMember, async (req, res) => {
  if (req.membership.role !== "owner") {
    return res.status(403).json({ error: "Only the host can delete this trip" });
  }

  const { error } = await supabase.from("trips").delete().eq("id", req.params.tripId);
  if (error) {
    // 23503 = foreign key violation: a table pointing at trips isn't set to ON DELETE CASCADE
    if (error.code === "23503") {
      return res.status(409).json({ error: "Trip still has linked data, so it can't be deleted" });
    }
    return res.status(500).json({ error: error.message });
  }
  res.status(204).end();
});

// DELETE /api/trips/:tripId/members/:userId to kick a member (owner only)
router.delete("/:tripId/members/:userId", requireTripMember, async (req, res) => {
  const { tripId, userId } = req.params;

  if (req.membership.role !== "owner") {
    return res.status(403).json({ error: "Only the host can remove members" });
  }
  if (userId === req.user.id) {
    return res.status(400).json({ error: "You can't remove yourself" });
  }

  const { data, error } = await supabase
    .from("trip_members")
    .delete()
    .eq("trip_id", tripId)
    .eq("user_id", userId)
    .neq("role", "owner") // owners can't be kicked
    .select("user_id");

  if (error) {
    // 22P02 = invalid input syntax, e.g. userId isn't a UUID
    if (error.code === "22P02") return res.status(404).json({ error: "Member not found" });
    return res.status(500).json({ error: error.message });
  }
  if (data.length === 0) return res.status(404).json({ error: "Member not found" });
  res.status(204).end();
});

router.use("/:tripId/itinerary", requireTripMember, itineraryRouter);
router.use("/:tripId/expenses", requireTripMember, expensesRouter);
router.use("/:tripId/activity", requireTripMember, activityRouter);
router.use("/:tripId/balances", requireTripMember, balancesRouter);
router.use("/:tripId/payments", requireTripMember, paymentsRouter);
export default router;