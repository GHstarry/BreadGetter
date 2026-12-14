import { useEffect, useState } from "react";
import { apiFetch } from "../api";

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
  const [error, setError] = useState("");

  const base = `/api/trips/${tripId}/itinerary`;

  function load() {
    apiFetch(base).then(setItems).catch((err) => setError(err.message));
  }

  useEffect(load, [tripId]);

  // One handler for every input, using each input's name attribute
  function updateField(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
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
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(item) {
    setEditingId(item.id);
    setForm({
      day: item.day,
      start_time: item.start_time ? item.start_time.slice(0, 5) : "",
      title: item.title,
      location: item.location || "",
      notes: item.notes || "",
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm({ ...emptyForm, day: startDate || "" });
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
    <section style={{ display: "grid", gap: 16 }}>
      <h2>Itinerary</h2>
      {error && <p style={{ color: "crimson" }}>{error}</p>}
      {items.length === 0 && <p>No plans yet. Add the first one below.</p>}

      {Object.entries(byDay).map(([day, dayItems]) => (
        <div key={day}>
          <h3>{formatDay(day)}</h3>
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 8 }}>
            {dayItems.map((item) => (
              <li key={item.id} style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
                <strong style={{ width: 56 }}>
                  {item.start_time ? item.start_time.slice(0, 5) : "--:--"}
                </strong>
                <div style={{ flex: 1 }}>
                  {item.title}
                  {item.location && ` @ ${item.location}`}
                  {item.notes && <div style={{ fontSize: 14, opacity: 0.7 }}>{item.notes}</div>}
                </div>
                <button onClick={() => startEdit(item)}>Edit</button>
                <button onClick={() => handleDelete(item)}>Delete</button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 8 }}>
        <h3>{editingId ? "Edit plan" : "Add a plan"}</h3>
        <div style={{ display: "flex", gap: 8 }}>
          <input type="date" name="day" value={form.day} onChange={updateField} required
            min={startDate || undefined} max={endDate || undefined} />
          <input type="time" name="start_time" value={form.start_time} onChange={updateField} />
        </div>
        <input name="title" placeholder="What (e.g. Museum)" value={form.title} onChange={updateField} required />
        <input name="location" placeholder="Where (optional)" value={form.location} onChange={updateField} />
        <input name="notes" placeholder="Notes (optional)" value={form.notes} onChange={updateField} />
        <div style={{ display: "flex", gap: 8 }}>
          <button type="submit">{editingId ? "Save changes" : "Add plan"}</button>
          {editingId && <button type="button" onClick={cancelEdit}>Cancel</button>}
        </div>
      </form>
    </section>
  );
}