import { useState } from "react";
import Modal from "./Modal";

// The ⚙ modal: members for everyone; rename, kick and delete for the host only.
// onKick / onRename / onDelete live in TripPage, since they change the trip it holds.
export default function TripSettings({ trip, onClose, onKick, onRename, onDelete }) {
  const isOwner = trip.myRole === "owner";
  const [name, setName] = useState(trip.name);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function handleRename(e) {
    e.preventDefault();
    setError("");
    try {
      await onRename(name);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Modal title="Trip settings" onClose={onClose}>
      {error && <p className="error">{error}</p>}

      <h3>Members ({trip.members.length})</h3>
      <ul className="list" style={{ gap: 6 }}>
        {trip.members.map((m) => (
          <li key={m.id} className="row">
            <span className="grow">
              {m.display_name}
              {m.role === "owner" && <span className="muted"> (host)</span>}
            </span>
            {/* Only the host sees Kick, and never next to an owner */}
            {isOwner && m.role !== "owner" && <button onClick={() => onKick(m)}>Kick</button>}
          </li>
        ))}
      </ul>

      {isOwner && (
        <>
          <h3>Trip name</h3>
          <form onSubmit={handleRename} className="row">
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} className="grow" />
            <button type="submit">{saved ? "Saved!" : "Save"}</button>
          </form>

          <h3>Delete trip</h3>
          <p className="muted" style={{ marginBottom: 8 }}>
            Removes the trip, its plans and expenses for everyone. This can't be undone.
          </p>
          <button className="danger" onClick={onDelete}>Delete trip</button>
        </>
      )}
    </Modal>
  );
}
