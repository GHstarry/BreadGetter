import { Router } from "express";
import { supabase } from "../db.js";

const router = Router({ mergeParams: true });

// GET /api/trips/:tripId/activity (latest 20 expense changes, newest first)
router.get("/", async (req, res) => {
  const { data, error } = await supabase
    .from("activity_log")
    .select("id, action, description, amount_cents, currency, changes, created_at, profiles(display_name)")
    .eq("trip_id", req.params.tripId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) return res.status(500).json({ error: error.message });
  res.json(
    data.map(({ profiles, ...entry }) => ({
      ...entry,
      user_name: profiles?.display_name ?? "Someone", // null if that account was deleted
    }))
  );
});

export default router;
