import { useEffect, useState } from "react";
import { apiFetch } from "../api";
import { formatMoney } from "../money";

const VERBS = { created: "added", edited: "edited", deleted: "deleted" };

// "2027-01-05" → "Jan 5"
function formatDay(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// Turn an entry's before/after snapshots into readable lines.
// Edits list only what changed; adds and deletes list the whole split.
// Entries logged before snapshots existed have no changes, so they get no lines.
function changeLines(entry) {
  if (!entry.changes) return [];
  const { before, after } = entry.changes;
  const money = (cents) => formatMoney(cents, entry.currency);
  const name = (n) => n ?? "Someone"; // null if that account was deleted

  if (!before || !after) {
    const snap = after ?? before;
    return [
      `Paid by ${name(snap.paid_by)} on ${formatDay(snap.spent_on)}`,
      snap.splits.map((s) => `${name(s.name)} ${money(s.share_cents)}`).join(" · "),
    ];
  }

  const lines = [];
  if (before.description !== after.description) {
    lines.push(`Description: "${before.description}" → "${after.description}"`);
  }
  if (before.amount_cents !== after.amount_cents) {
    lines.push(`Amount: ${money(before.amount_cents)} → ${money(after.amount_cents)}`);
  }
  if (before.paid_by_id !== after.paid_by_id) {
    lines.push(`Paid by: ${name(before.paid_by)} → ${name(after.paid_by)}`);
  }
  if (before.spent_on !== after.spent_on) {
    lines.push(`Date: ${formatDay(before.spent_on)} → ${formatDay(after.spent_on)}`);
  }

  // Everyone who was in the split before, after, or both (matched by id, not name)
  const userIds = [...new Set([...before.splits, ...after.splits].map((s) => s.user_id))];
  for (const id of userIds) {
    const was = before.splits.find((s) => s.user_id === id);
    const now = after.splits.find((s) => s.user_id === id);
    if (was?.share_cents === now?.share_cents) continue;
    lines.push(
      `${name((now ?? was).name)}: ${was ? money(was.share_cents) : "not in split"} → ` +
        `${now ? money(now.share_cents) : "not in split"}`
    );
  }

  return lines.length > 0 ? lines : ["Nothing changed"];
}

// version: a number the parent bumps after an expense changes, so this list reloads
export default function Activity({ tripId, version }) {
  const [entries, setEntries] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch(`/api/trips/${tripId}/activity`).then(setEntries).catch((err) => setError(err.message));
  }, [tripId, version]);

  return (
    <section>
      <h2>Recent activity</h2>
      {error && <p style={{ color: "crimson" }}>{error}</p>}
      {entries.length === 0 && <p>Nothing yet.</p>}
      <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 10 }}>
        {entries.map((e) => (
          <li key={e.id}>
            {e.user_name} {VERBS[e.action]} "{e.description}" ({formatMoney(e.amount_cents, e.currency)})
            <span style={{ fontSize: 13, opacity: 0.6 }}>
              {" · "}
              {new Date(e.created_at).toLocaleString(undefined, {
                month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
              })}
            </span>
            {changeLines(e).map((line, i) => (
              <div key={i} style={{ fontSize: 14, opacity: 0.7, paddingLeft: 16 }}>{line}</div>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
