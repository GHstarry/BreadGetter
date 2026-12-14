import { useEffect, useState } from "react";
import { apiFetch } from "../api";
import Modal from "./Modal";

const emptyForm = { day: "", start_time: "", title: "", location: "", notes: "" };

// "2027-11-19" → "Friday, Nov 19"
function formatDay(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

export default function Itinerary({ tripId, startDate, endDate }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ ...emptyForm, day: startDate || "" });
  const [editingId, setEditingId] = useState(null); // null = adding, id = editing
  const [formOpen, setFormOpen] = useState(false);  // is the modal showing?
  const [error, setError] = useState("");

  const base = `/api/trips/${tripId}/itinerary`;

  function load() {
    apiFetch(base).then(setItems).catch((err) => setError(err.message));
  }

  useEffect(load, [base]);

  // One handler for every input, using each input's name attribute
  function updateField(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function openAdd() {
    if (editingId) {
      // coming from an edit: start a blank form instead of the edited plan
      setEditingId(null);
      setForm({ ...emptyForm, day: startDate || "" });
    }
    setError("");
    setFormOpen(true);
  }

  function startEdit(item) {
    setEditingId(item.id);
    setError("");
    setForm({
      day: item.day,
      start_time: item.start_time ? item.start_time.slice(0, 5) : "",
      title: item.title,
      location: item.location || "",
      notes: item.notes || "",
    });
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      if (editingId) {
        await apiFetch(`${base}/${editingId}`, { method: "PUT", body: JSON.stringify(form) });
      } else {
        await apiFetch(base, { method: "POST", body: JSON.stringify(form) });
      }
      setForm({ ...emptyForm, day: form.day }); // keep the same day for quick entry
      setEditingId(null);
      setFormOpen(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(item) {
    if (!confirm(`Delete "${item.title}"?`)) return;
    try {
      await apiFetch(`${base}/${item.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  // Group the sorted list by day: { "2027-11-19": [item, item], ... }
  const byDay = items.reduce((groups, item) => {
    (groups[item.day] ||= []).push(item);
    return groups;
  }, {});

  return (
    <section className="card">
      <div className="card-header">
        <h2>Itinerary</h2>
        <button className="add-btn" onClick={openAdd} aria-label="Add a plan" title="Add a plan">+</button>
      </div>
      {error && !formOpen && <p className="error">{error}</p>}
      {items.length === 0 && <p className="muted">No plans yet. Press + to add the first one.</p>}

      {Object.entries(byDay).map(([day, dayItems]) => (
        <div key={day} className="day">
          <h3>{formatDay(day)}</h3>
          <ul className="list" style={{ gap: 6 }}>
            {dayItems.map((item) => (
              <li key={item.id} className="row">
                <strong style={{ width: 56, flexShrink: 0 }}>
                  {item.start_time ? item.start_time.slice(0, 5) : "--:--"}
                </strong>
                <div className="grow">
                  {item.title}
                  {item.location && ` @ ${item.location}`}
                  {item.notes && <div className="muted">{item.notes}</div>}
                </div>
                <button onClick={() => startEdit(item)}>Edit</button>
                <button onClick={() => handleDelete(item)}>Delete</button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {formOpen && (
        <Modal title={editingId ? "Edit plan" : "Add a plan"} onClose={closeForm}>
          <form onSubmit={handleSubmit} className="stack">
            {error && <p className="error">{error}</p>}
            <div className="row">
              <input type="date" name="day" value={form.day} onChange={updateField} required
                min={startDate || undefined} max={endDate || undefined} />
              <input type="time" name="start_time" value={form.start_time} onChange={updateField} />
            </div>
            <input name="title" placeholder="What (e.g. Museum)" value={form.title} onChange={updateField} required autoFocus />
            <input name="location" placeholder="Where (optional)" value={form.location} onChange={updateField} />
            <input name="notes" placeholder="Notes (optional)" value={form.notes} onChange={updateField} />
            <div className="row">
              <button type="submit">{editingId ? "Save changes" : "Add plan"}</button>
              <button type="button" onClick={closeForm}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
