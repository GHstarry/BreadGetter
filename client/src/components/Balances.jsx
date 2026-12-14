import { useEffect, useState } from "react";
import { apiFetch } from "../api";
import { toCents, centsToInput, formatMoney, today } from "../money";

// version: bumped by the parent after any change, so balances reload
// onChange: called after a payment is recorded
export default function Balances({ tripId, version, onChange }) {
  const [data, setData] = useState(null); // { currency, balances, payments }
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch(`/api/trips/${tripId}/balances`).then(setData).catch((err) => setError(err.message));
  }, [tripId, version]);

  // Asks how much was paid (the full suggestion by default, can be less) and records it
  async function markPaid(p) {
    const answer = prompt(`How much did ${p.from_name} pay ${p.to_name}?`, centsToInput(p.amount_cents));
    if (answer === null) return; // cancelled
    const amount_cents = toCents(answer);
    if (!amount_cents) return setError("Enter an amount like 12.50");

    setError("");
    try {
      await apiFetch(`/api/trips/${tripId}/payments`, {
        method: "POST",
        body: JSON.stringify({ from: p.from_id, to: p.to_id, amount_cents, spent_on: today() }),
      });
      onChange();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!data) {
    return (
      <section className="card">
        <div className="card-header"><h2>Balances</h2></div>
        {error ? <p className="error">{error}</p> : <p className="muted">Loading...</p>}
      </section>
    );
  }
  const money = (cents) => formatMoney(cents, data.currency);

  return (
    <section className="card">
      <div className="card-header"><h2>Balances</h2></div>
      {error && <p className="error">{error}</p>}
      <ul className="list" style={{ gap: 4 }}>
        {data.balances.map((b) => (
          <li key={b.user_id}>
            {b.display_name}
            {!b.is_member && " (left the trip)"}:{" "}
            {b.net_cents > 0 && <span style={{ color: "green" }}>is owed {money(b.net_cents)}</span>}
            {b.net_cents < 0 && <span style={{ color: "crimson" }}>owes {money(-b.net_cents)}</span>}
            {b.net_cents === 0 && <span style={{ opacity: 0.6 }}>settled up</span>}
          </li>
        ))}
      </ul>

      <h3 style={{ margin: "16px 0 8px" }}>Suggested payments</h3>
      {data.payments.length === 0 ? (
        <p className="muted">Everyone is settled up.</p>
      ) : (
        <ul className="list" style={{ gap: 8 }}>
          {data.payments.map((p) => (
            <li key={`${p.from_id}-${p.to_id}`}>
              {p.from_name} pays {p.to_name} <strong>{money(p.amount_cents)}</strong>{" "}
              <button onClick={() => markPaid(p)}>Pay</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
