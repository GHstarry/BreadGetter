import { useEffect, useState } from "react";
import { apiFetch } from "../api";
import { toCents, centsToInput, formatMoney, today } from "../money";
import Modal from "./Modal";

// "2027-01-05" → "Jan 5"
function formatDay(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// members: [{ id, display_name }], myId: my user id
// version: bumped by the parent after any change (here or in Balances), so the list reloads
// onChange: called after any save/delete
export default function Expenses({ tripId, members, myId, startDate, endDate, version, onChange }) {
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
  const [formOpen, setFormOpen] = useState(false);  // is the modal showing?
  const [error, setError] = useState("");

  const base = `/api/trips/${tripId}/expenses`;

  useEffect(() => {
    apiFetch(base).then(setExpenses).catch((err) => setError(err.message));
  }, [base, version]);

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
      setFormOpen(false);
      onChange(); // bumps version, which reloads this list too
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
    setFormOpen(true);
  }

  function openAdd() {
    if (editingId) {
      // coming from an edit: start a blank form instead of the edited expense
      setEditingId(null);
      setForm(emptyForm);
    }
    setError("");
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setError("");
  }

  async function handleDelete(expense) {
    if (!confirm(`Delete "${expense.description}"?`)) return;
    try {
      await apiFetch(`${base}/${expense.id}`, { method: "DELETE" });
      onChange();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <h2>Expenses</h2>
        <button className="add-btn" onClick={openAdd} aria-label="Add an expense" title="Add an expense">+</button>
      </div>
      {error && !formOpen && <p className="error">{error}</p>}
      {expenses.length === 0 && <p className="muted">No expenses yet. Press + to add one.</p>}

      <ul className="list card-scroll">
        {expenses.map((exp) => (
          <li key={exp.id} className="row">
            <div className="grow">
              <strong>{exp.description}</strong> {formatMoney(exp.amount_cents, exp.currency)}
              {exp.is_payment ? (
                // A recorded payback: its description is already "Jaden paid Stanley"
                <div className="muted">Payment on {formatDay(exp.spent_on)}</div>
              ) : (
                <>
                  <div className="muted">Paid by {exp.payer_name} on {formatDay(exp.spent_on)}</div>
                  <div className="muted">
                    {exp.splits.map((s) => `${s.display_name} ${formatMoney(s.share_cents, exp.currency)}`).join(" · ")}
                  </div>
                </>
              )}
            </div>
            {!exp.is_payment && <button onClick={() => startEdit(exp)}>Edit</button>}
            <button onClick={() => handleDelete(exp)}>Delete</button>
          </li>
        ))}
      </ul>

      {formOpen && (
        <Modal title={editingId ? "Edit expense" : "Add an expense"} onClose={closeForm}>
          <form onSubmit={handleSubmit} className="stack">
            {error && <p className="error">{error}</p>}
            <input name="description" placeholder="Enter an event" value={form.description}
              onChange={updateField} required autoFocus />
            <div className="row">
              <input name="amount" inputMode="decimal" placeholder="Amount (e.g. 42.50)" value={form.amount}
                onChange={updateField} required className="grow" />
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

            <div className="row" style={{ gap: 16 }}>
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
              <div className="stack" style={{ gap: 4 }}>
                {members.map((m) => (
                  <label key={m.id}>
                    <input type="checkbox" checked={form.participants.includes(m.id)}
                      onChange={() => toggleParticipant(m.id)} />
                    {" "}{m.display_name}
                  </label>
                ))}
              </div>
            ) : (
              <div className="stack" style={{ gap: 4 }}>
                {members.map((m) => (
                  <label key={m.id}>
                    {m.display_name}{" "}
                    <input inputMode="decimal" placeholder="0.00" value={form.shares[m.id] || ""}
                      onChange={(e) => updateShare(m.id, e.target.value)} style={{ width: 90 }} />
                  </label>
                ))}
                {amountCents !== null && (
                  <p style={{ color: assignedCents === amountCents ? "green" : "crimson" }}>
                    Left to assign: {formatMoney(amountCents - assignedCents)}
                  </p>
                )}
              </div>
            )}

            <div className="row">
              <button type="submit">{editingId ? "Save changes" : "Add expense"}</button>
              <button type="button" onClick={closeForm}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
