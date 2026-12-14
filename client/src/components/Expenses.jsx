import { useEffect, useState } from "react";
import { apiFetch } from "../api";
import { toCents, centsToInput, formatMoney, today } from "../money";

// "2027-01-05" → "Jan 5"
function formatDay(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// members: [{ id, display_name }], myId: my user id, onChange: called after any save/delete
export default function Expenses({ tripId, members, myId, startDate, endDate, onChange }) {
  const allIds = members.map((m) => m.id);
  const emptyForm = {
    description: "",
    amount: "",            // text like "12.50", turned into cents on submit
    spent_on: startDate || today(), // like plans: start on the trip's first day
    paid_by: myId,
    split: "even",         // "even" or "custom"
    participants: allIds,  // even: who shares it (everyone by default)
    shares: {},            // custom: { userId: "4.50" }
  };

  const [expenses, setExpenses] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null); // null = adding, id = editing
  const [error, setError] = useState("");

  const base = `/api/trips/${tripId}/expenses`;

  function load() {
    apiFetch(base).then(setExpenses).catch((err) => setError(err.message));
  }

  useEffect(load, [base]);

  function updateField(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function toggleParticipant(id) {
    const participants = form.participants.includes(id)
      ? form.participants.filter((p) => p !== id)
      : [...form.participants, id];
    setForm({ ...form, participants });
  }

  function updateShare(id, value) {
    setForm({ ...form, shares: { ...form.shares, [id]: value } });
  }

  // For the custom split: how much of the total isn't assigned yet
  const amountCents = toCents(form.amount);
  const assignedCents = allIds.reduce((sum, id) => sum + (toCents(form.shares[id] || "0") ?? 0), 0);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (amountCents === null) return setError("Enter an amount like 12.50");
    const body = {
      description: form.description,
      amount_cents: amountCents,
      spent_on: form.spent_on,
      paid_by: form.paid_by,
      split: form.split,
    };

    if (form.split === "even") {
      body.participants = form.participants.filter((id) => allIds.includes(id)); // drop anyone kicked since
    } else {
      body.shares = allIds.map((id) => ({ user_id: id, share_cents: toCents(form.shares[id] || "0") }));
      if (body.shares.some((s) => s.share_cents === null)) return setError("Each share must be an amount like 4.50");
    }

    try {
      if (editingId) {
        await apiFetch(`${base}/${editingId}`, { method: "PUT", body: JSON.stringify(body) });
      } else {
        await apiFetch(base, { method: "POST", body: JSON.stringify(body) });
      }
      setForm({ ...emptyForm, spent_on: form.spent_on }); // keep the same date for quick entry
      setEditingId(null);
      load();
      onChange();
    } catch (err) {
      setError(err.message);
    }
  }

  // We don't store whether an expense was split evenly, so edits open as a custom
  // split with the saved shares. Switching to "Split evenly" recalculates them.
  function startEdit(expense) {
    setEditingId(expense.id);
    setError("");
    setForm({
      description: expense.description,
      amount: centsToInput(expense.amount_cents),
      spent_on: expense.spent_on,
      paid_by: expense.paid_by,
      split: "custom",
      participants: expense.splits.map((s) => s.user_id),
      shares: Object.fromEntries(expense.splits.map((s) => [s.user_id, centsToInput(s.share_cents)])),
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleDelete(expense) {
    if (!confirm(`Delete "${expense.description}"?`)) return;
    try {
      await apiFetch(`${base}/${expense.id}`, { method: "DELETE" });
      load();
      onChange();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section style={{ display: "grid", gap: 16 }}>
      <h2>Expenses</h2>
      {error && <p style={{ color: "crimson" }}>{error}</p>}
      {expenses.length === 0 && <p>No expenses yet.</p>}

      <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 12 }}>
        {expenses.map((exp) => (
          <li key={exp.id} style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
            <div style={{ flex: 1 }}>
              <strong>{exp.description}</strong> {formatMoney(exp.amount_cents, exp.currency)}
              <div style={{ fontSize: 14, opacity: 0.7 }}>
                Paid by {exp.payer_name} on {formatDay(exp.spent_on)}
              </div>
              <div style={{ fontSize: 14, opacity: 0.7 }}>
                {exp.splits.map((s) => `${s.display_name} ${formatMoney(s.share_cents, exp.currency)}`).join(" · ")}
              </div>
            </div>
            <button onClick={() => startEdit(exp)}>Edit</button>
            <button onClick={() => handleDelete(exp)}>Delete</button>
          </li>
        ))}
      </ul>

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 8 }}>
        <h3>{editingId ? "Edit expense" : "Add an expense"}</h3>
        <input name="description" placeholder="What for (e.g. Dinner)" value={form.description}
          onChange={updateField} required />
        <div style={{ display: "flex", gap: 8 }}>
          <input name="amount" inputMode="decimal" placeholder="Amount (e.g. 42.50)" value={form.amount}
            onChange={updateField} required />
          <input type="date" name="spent_on" value={form.spent_on} onChange={updateField} required
            max={endDate || undefined} />{/* no min: flights etc. are often paid before the trip */}
        </div>
        <label>
          Paid by{" "}
          <select name="paid_by" value={form.paid_by} onChange={updateField}>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.display_name}</option>
            ))}
          </select>
        </label>

        <div style={{ display: "flex", gap: 16 }}>
          <label>
            <input type="radio" name="split" value="even" checked={form.split === "even"} onChange={updateField} />
            {" "}Split evenly
          </label>
          <label>
            <input type="radio" name="split" value="custom" checked={form.split === "custom"} onChange={updateField} />
            {" "}Custom amounts
          </label>
        </div>

        {form.split === "even" ? (
          <div style={{ display: "grid", gap: 4 }}>
            {members.map((m) => (
              <label key={m.id}>
                <input type="checkbox" checked={form.participants.includes(m.id)}
                  onChange={() => toggleParticipant(m.id)} />
                {" "}{m.display_name}
              </label>
            ))}
          </div>
        ) : (
          <div style={{ display: "grid", gap: 4 }}>
            {members.map((m) => (
              <label key={m.id}>
                {m.display_name}{" "}
                <input inputMode="decimal" placeholder="0.00" value={form.shares[m.id] || ""}
                  onChange={(e) => updateShare(m.id, e.target.value)} style={{ width: 90 }} />
              </label>
            ))}
            {amountCents !== null && (
              <p style={{ margin: 0, color: assignedCents === amountCents ? "green" : "crimson" }}>
                Left to assign: {formatMoney(amountCents - assignedCents)}
              </p>
            )}
          </div>
        )}

        <div style={{ display: "flex", gap: 8 }}>
          <button type="submit">{editingId ? "Save changes" : "Add expense"}</button>
          {editingId && <button type="button" onClick={cancelEdit}>Cancel</button>}
        </div>
      </form>
    </section>
  );
}
