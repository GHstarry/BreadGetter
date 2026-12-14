import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { apiFetch } from "../api";
import Modal from "../components/Modal";

// "2026-12-09" → "Dec 9". T00:00:00 keeps it in local time
function formatDay(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function Home() {
  const [me, setMe] = useState(null);
  const [trips, setTrips] = useState([]);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [code, setCode] = useState("");
  const [openModal, setOpenModal] = useState(null); // null, "create" or "join"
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

  function closeModal() {
    setOpenModal(null);
    setError("");
  }

  return (
    <div className="page">
      <header className="page-header">
        <button className="corner-btn" onClick={() => supabase.auth.signOut()}>Log out</button>
        <h1>BreadGetter</h1>
        {me && <p>Hi, {me.display_name}</p>}
      </header>

      <section className="card">
        <div className="card-header">
          <h2>My trips</h2>
          <div className="row" style={{ alignItems: "center" }}>
            <button onClick={() => setOpenModal("join")}>Join with code</button>
            <button className="add-btn" onClick={() => setOpenModal("create")}
              aria-label="Create a trip" title="Create a trip">+</button>
          </div>
        </div>
        {error && !openModal && <p className="error">{error}</p>}

        {trips.length === 0 ? (
          <p className="muted">No trips yet. Press + to create one, or join with a code.</p>
        ) : (
          <ul className="tiles">
            {trips.map((t) => (
              <li key={t.id}>
                <Link to={`/trips/${t.id}`} className="tile">
                  <strong>{t.name}</strong>
                  <span className="muted">
                    {t.start_date ? `${formatDay(t.start_date)} to ${t.end_date ? formatDay(t.end_date) : "?"}` : "No dates yet"}
                    {t.role === "owner" && " · host"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {openModal === "create" && (
        <Modal title="Create a trip" onClose={closeModal}>
          <form onSubmit={createTrip} className="stack">
            {error && <p className="error">{error}</p>}
            <input placeholder="Trip name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
            <div className="row">
              <label className="grow">Start <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
              <label className="grow">End <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>
            </div>
            <div className="row">
              <button type="submit">Create trip</button>
              <button type="button" onClick={closeModal}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}

      {openModal === "join" && (
        <Modal title="Join a trip" onClose={closeModal}>
          <form onSubmit={joinTrip} className="stack">
            {error && <p className="error">{error}</p>}
            <input placeholder="Invite code" value={code} onChange={(e) => setCode(e.target.value)} required autoFocus />
            <div className="row">
              <button type="submit">Join</button>
              <button type="button" onClick={closeModal}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
