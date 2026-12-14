import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../api";
import Itinerary from "../components/Itinerary";
import Expenses from "../components/Expenses";
import Activity from "../components/Activity";
import Balances from "../components/Balances";
import TripSettings from "../components/TripSettings";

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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [version, setVersion] = useState(0); // bumped after any expense/payment change, so every money section reloads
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
      setVersion((v) => v + 1); // balances now show them as "left the trip"
    } catch (err) {
      alert(err.message);
    }
  }

  // Throws on failure so the settings modal can show the error
  async function renameTrip(name) {
    const updated = await apiFetch(`/api/trips/${tripId}`, { method: "PATCH", body: JSON.stringify({ name }) });
    setTrip((t) => ({ ...t, name: updated.name }));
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

  const bump = () => setVersion((v) => v + 1);

  return (
    <div className="page">
      <header className="page-header">
        <Link to="/" className="back">← My trips</Link>
        <button className="icon-btn corner-btn" onClick={() => setSettingsOpen(true)}
          aria-label="Trip settings" title="Trip settings">⚙&#xFE0E;</button>
        <h1>{trip.name}</h1>
        <p>
          Trip code: <code>{trip.invite_code}</code>{" "}
          <button onClick={copyCode}>{copied ? "Copied!" : "Copy"}</button>
        </p>
        {trip.start_date && (
          <p className="muted" style={{ marginTop: 6 }}>
            {formatDate(trip.start_date)} to {trip.end_date ? formatDate(trip.end_date) : "?"}
          </p>
        )}
      </header>

      <div className="trip-grid">
        <Expenses
          tripId={trip.id}
          members={trip.members}
          myId={trip.myId}
          startDate={trip.start_date}
          endDate={trip.end_date}
          version={version}
          onChange={bump}
        />
        <Balances tripId={trip.id} version={version} onChange={bump} />
      </div>

      <Itinerary tripId={trip.id} startDate={trip.start_date} endDate={trip.end_date} />

      <Activity tripId={trip.id} version={version} />

      {settingsOpen && (
        <TripSettings
          trip={trip}
          onClose={() => setSettingsOpen(false)}
          onKick={kick}
          onRename={renameTrip}
          onDelete={deleteTrip}
        />
      )}
    </div>
  );
}
