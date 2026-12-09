import { supabase } from "../db.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i; // regex for a UUID

export async function requireTripMember(req, res, next) {
  const { tripId } = req.params;

  if (!UUID.test(tripId)) return res.status(404).json({ error: "Trip not found" });

  const { data, error } = await supabase
    .from("trip_members")
    .select("role")
    .eq("trip_id", tripId)
    .eq("user_id", req.user.id)
    .maybeSingle(); // 0 or 1 rows an dnull if not a member

  if (error) return res.status(500).json({ error: error.message });
  if (!data) return res.status(404).json({ error: "Trip not found" });

  req.membership = data;
  next();
}