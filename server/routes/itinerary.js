import { Router } from "express";
import { supabase } from "../db.js";
import { isUuid, isDate, isTime } from "../utils/validate.js";

// mergeParams lets this router read :tripId from the parent route
const router = Router({ mergeParams: true });
const FIELDS = "id, day, start_time, title, location, notes";

// Check and clean what the browser sent. Returns { item } or { error }.
function cleanItem(body) {
  const title = String(body.title ?? "").trim();
  if (!title) return { error: "Title is required" };
  if (title.length > 120) return { error: "Title is too long" };
  if (!isDate(body.day)) return { error: "Pick a valid day" };
  if (body.start_time && !isTime(body.start_time)) return { error: "Invalid time" };

  return {
    item: {
      title,
      day: body.day,
      start_time: body.start_time || null,
      location: String(body.location ?? "").trim() || null,
      notes: String(body.notes ?? "").trim() || null,
    },
  };
}

// Turn database errors into responses
function sendDbError(res, error) {
  // 22xxx = bad data format, e.g. "2027-02-30" passes the regex but isn't a real date
  if (error.code?.startsWith("22")) return res.status(400).json({ error: "Invalid date or time" });
  return res.status(500).json({ error: error.message });
}

// GET /api/trips/:tripId/itinerary
router.get("/", async (req, res) => {
  const { data, error } = await supabase
    .from("itinerary_items")
    .select(FIELDS)
    .eq("trip_id", req.params.tripId)
    .order("day")
    .order("start_time", { nullsFirst: true }) // untimed plans first in each day
    .order("created_at");

  if (error) return sendDbError(res, error);
  res.json(data);
});

// POST /api/trips/:tripId/itinerary
router.post("/", async (req, res) => {
  const { item, error: invalid } = cleanItem(req.body);
  if (invalid) return res.status(400).json({ error: invalid });

  const { data, error } = await supabase
    .from("itinerary_items")
    .insert({ ...item, trip_id: req.params.tripId })
    .select(FIELDS)
    .single();

  if (error) return sendDbError(res, error);
  res.status(201).json(data);
});

// PUT /api/trips/:tripId/itinerary/:itemId
router.put("/:itemId", async (req, res) => {
  const { tripId, itemId } = req.params;
  if (!isUuid(itemId)) return res.status(404).json({ error: "Plan not found" });

  const { item, error: invalid } = cleanItem(req.body);
  if (invalid) return res.status(400).json({ error: invalid });

  const { data, error } = await supabase
    .from("itinerary_items")
    .update(item)
    .eq("id", itemId)
    .eq("trip_id", tripId) // the plan must belong to THIS trip
    .select(FIELDS)
    .maybeSingle();

  if (error) return sendDbError(res, error);
  if (!data) return res.status(404).json({ error: "Plan not found" });
  res.json(data);
});

// DELETE /api/trips/:tripId/itinerary/:itemId
router.delete("/:itemId", async (req, res) => {
  const { tripId, itemId } = req.params;
  if (!isUuid(itemId)) return res.status(404).json({ error: "Plan not found" });

  const { data, error } = await supabase
    .from("itinerary_items")
    .delete()
    .eq("id", itemId)
    .eq("trip_id", tripId)
    .select("id");

  if (error) return sendDbError(res, error);
  if (data.length === 0) return res.status(404).json({ error: "Plan not found" });
  res.status(204).end(); // 204 = success, no content
});

export default router;