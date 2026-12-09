import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { apiFetch } from "../api";

export default function Home() {
  const [me, setMe] = useState(null);
  const [trips, setTrips] = useState([]);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [code, setCode] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    apiFetch("/api/me").then(setMe).catch((err) => setError(err.message));
    apiFetch("/api/trips").then(setTrips).catch((err) => setError(err.message));
  }, []);

  async function createTrip(e) {
    e.preventDefault();
    setError("");
    try {
      const trip = await apiFetch("/api/trips", {
        method: "POST",
        body: JSON.stringify({ name, start_date: startDate, end_date: endDate }),
      });
      navigate(`/trips/${trip.id}`); // goes straight to the new trip
    } catch (err) {
      setError(err.message);
    }
  }

  async function joinTrip(e) {
    e.preventDefault();
    setError("");
    try {
      const trip = await apiFetch("/api/trips/join", {
        method: "POST",
        body: JSON.stringify({ code }),
      });
      navigate(`/trips/${trip.id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div style={{ maxWidth: 560, margin: "40px auto", display: "grid", gap: 32 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>BreadGetter</h1>
        <div>
          {me && <span>Hi, {me.display_name} </span>}
          <button onClick={() => supabase.auth.signOut()}>Log out</button>
        </div>
      </header>

      {error && <p style={{ color: "crimson" }}>{error}</p>}

      <section>
        <h2>My trips</h2>
        {trips.length === 0 ? (
          <p>No trips yet. Create one or join with a code.</p>
        ) : (
          <ul>
            {trips.map((t) => (
              <li key={t.id}>
                <Link to={`/trips/${t.id}`}>{t.name}</Link>
                {t.role === "owner" && " (owner)"}
              </li>
            ))}
          </ul>
        )}
      </section>

      <form onSubmit={createTrip} style={{ display: "grid", gap: 8 }}>
        <h2>Create a trip</h2>
        <input placeholder="Trip name" value={name} onChange={(e) => setName(e.target.value)} required />
        <label>Start <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
        <label>End <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>
        <button type="submit">Create trip</button>
      </form>

      <form onSubmit={joinTrip} style={{ display: "grid", gap: 8 }}>
        <h2>Join a trip</h2>
        <input placeholder="Invite code" value={code} onChange={(e) => setCode(e.target.value)} required />
        <button type="submit">Join</button>
      </form>
    </div>
  );
}