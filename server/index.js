import "dotenv/config";
import { requireAuth } from "./middleware/requireAuth.js";
import express from "express";
import cors from "cors";
import { supabase } from "./db.js";
import tripsRouter from "./routes/trips.js";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use("/api/trips", tripsRouter);

app.get("/api/health", (req, res)=> {
    res.json({status: "ok", message: "server running"});
});

app.listen(PORT, ()=> {
    console.log(`server running on localhost:${PORT}`);
});

app.get("/api/me", requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, created_at")
    .eq("id", req.user.id)
    .single(); // expect exactly one row

  if (error) return res.status(500).json({ error: error.message });
  res.json({ ...data, email: req.user.email });
});