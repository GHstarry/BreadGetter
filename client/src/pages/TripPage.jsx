import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../api";
import Itinerary from "../components/Itinerary";
import Expenses from "../components/Expenses";
import Activity from "../components/Activity";

// "2026-12-09" -> "12/09/2026". Splits the string instead of using Date so the day can't shift with time zones
function formatDate(iso) {
  const [year, month, day] = iso.split("-");
  return `${month}/${day}/${year}`;
}

export default function TripPage() {
  const { tripId } = useParams(); // reads :tripId from the URL
  const [trip, setTrip] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [activityVersion, setActivityVersion] = useState(0); // bumped after expense changes
  const navigate = useNavigate();

  useEffect(() => {
    apiFetch(`/api/trips/${tripId}`).then(setTrip).catch((err) => setError(err.message));
  }, [tripId]); // re-run if the URL changes to another trip

  function copyCode() {
    navigator.clipboard.writeText(trip.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function kick(member) {
    if (!confirm(`Remove ${member.display_name} from this trip?`)) return;
    try {
      await apiFetch(`/api/trips/${tripId}/members/${member.id}`, { method: "DELETE" });
      setTrip((t) => ({ ...t, members: t.members.filter((m) => m.id !== member.id) }));
    } catch (err) {
      alert(err.message);
    }
  }

  async function deleteTrip() {
    if (!confirm(`Delete "${trip.name}" for everyone? This can't be undone.`)) return;
    try {
      await apiFetch(`/api/trips/${tripId}`, { method: "DELETE" });
      navigate("/");
    } catch (err) {
      alert(err.message);
    }
  }

  if (error) {
    return (
      <div style={{ maxWidth: 560, margin: "40px auto" }}>
        <p style={{ color: "crimson" }}>{error}</p>
        <Link to="/">← Back to my trips</Link>
      </div>
    );
  }
  if (!trip) return <p style={{ textAlign: "center" }}>Loading...</p>;

  return (
    <div style={{ maxWidth: 560, margin: "40px auto", display: "grid", gap: 24 }}>
      <Link to="/">← My trips</Link>
      <div>
        <h1>{trip.name}</h1>
        {trip.start_date && <p>{formatDate(trip.start_date)} to {trip.end_date ? formatDate(trip.end_date) : "?"}</p>}
      </div>

      <section>
        <h2>Invite friends</h2>
        <p>
          Share this code: <code style={{ fontSize: 20 }}>{trip.invite_code}</code>{" "}
          <button onClick={copyCode}>{copied ? "Copied!" : "Copy"}</button>
        </p>
      </section>

      <section>
        <h2>Members ({trip.members.length})</h2>
        <ul>
          {trip.members.map((m) => (
            <li key={m.id}>
              {m.display_name}
              {m.role === "owner" && " (owner)"}
              {/* Only the host sees Kick, and never next to an owner */}
              {trip.myRole === "owner" && m.role !== "owner" && (
                <button onClick={() => kick(m)} style={{ marginLeft: 8 }}>Kick</button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <Itinerary tripId={trip.id} startDate={trip.start_date} endDate={trip.end_date} />

      <Expenses
        tripId={trip.id}
        members={trip.members}
        myId={trip.myId}
        startDate={trip.start_date}
        endDate={trip.end_date}
        onChange={() => setActivityVersion((v) => v + 1)}
      />

      <Activity tripId={trip.id} version={activityVersion} />

      {trip.myRole === "owner" && (
        <section>
          <button onClick={deleteTrip} style={{ color: "crimson" }}>Delete trip</button>
        </section>
      )}
    </div>
  );
}