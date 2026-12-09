import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import { apiFetch } from "../api";

export default function Home() {
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/api/me").then(setMe).catch((err) => setError(err.message));
  }, []);

  return (
    <div style={{ maxWidth: 480, margin: "60px auto" }}>
      <h1>BreadGetter</h1>
      {error && <p style={{ color: "crimson" }}>{error}</p>}
      {me && <p>Hi, {me.display_name} ({me.email})</p>}
      <button onClick={() => supabase.auth.signOut()}>Log out</button>
    </div>
  );
}