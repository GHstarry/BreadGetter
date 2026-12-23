// Checks for the money math in utils/money.js. No API or database needed. Run from server/:
//   node scripts/checkMoney.js
import assert from "node:assert/strict";
import { splitEvenly, convertCents, convertShares } from "../utils/money.js";

const total = (shares) => shares.reduce((sum, s) => sum + s.share_cents, 0);
const cents = (shares) => shares.map((s) => s.share_cents);
const ok = (name) => console.log("ok -", name);

// splitEvenly: unchanged for normal currencies, whole yen for JPY
assert.deepEqual(cents(splitEvenly(1000, ["a", "b", "c"], "b")), [333, 334, 333]);
ok("$10.00 three ways, payer b gets the extra cent");
assert.deepEqual(cents(splitEvenly(100000, ["a", "b", "c"], "x", 100)), [33400, 33300, 33300]);
ok("¥1,000 three ways, payer not in split: earliest gets the extra whole yen");

// convertCents: the one rounding step
assert.equal(convertCents(9000, 1.0825, "USD"), 9743);
ok("€90.00 at 1.0825 → $97.43 (97.425 rounds up)");
assert.equal(convertCents(9000, 161.37, "JPY"), 1452300);
ok("€90.00 at 161.37 → ¥14,523 (whole yen, 14,523.3 rounds down)");

// convertShares: shares of the converted total, adding up exactly
const even = convertShares(
  [{ user_id: "a", share_cents: 3000 }, { user_id: "b", share_cents: 3000 }, { user_id: "c", share_cents: 3000 }],
  9000, 9743, "USD", "b"
);
assert.deepEqual(cents(even), [3247, 3249, 3247]);
ok("€30 each of €90 → $32.47 / $32.49 (payer b) / $32.47 = $97.43");

const noPayer = convertShares(
  [{ user_id: "a", share_cents: 3000 }, { user_id: "b", share_cents: 3000 }, { user_id: "c", share_cents: 3000 }],
  9000, 9743, "USD", "x"
);
assert.deepEqual(cents(noPayer), [3248, 3248, 3247]);
ok("payer not in split: earliest two get 1 cent each");

const same = [{ user_id: "a", share_cents: 1234 }, { user_id: "b", share_cents: 766 }];
assert.deepEqual(convertShares(same, 2000, 2000, "USD", "a"), same);
ok("same currency (base = amount): shares come back unchanged");

const huge = convertShares([{ user_id: "a", share_cents: 99_999_999 }, { user_id: "b", share_cents: 1 }],
  100_000_000, 140_000_000_000, "KRW", "a");
assert.equal(total(huge), 140_000_000_000);
assert.ok(huge.every((s) => s.share_cents % 100 === 0));
ok("$1,000,000 into KRW: exact total, whole won (BigInt keeps it precise)");

// 1000 random expenses: converted shares always add up exactly and never go negative
for (let i = 0; i < 1000; i++) {
  const n = 1 + Math.floor(Math.random() * 6);
  const amount = 1 + Math.floor(Math.random() * 1_000_000);
  const ids = Array.from({ length: n }, (_, k) => `u${k}`);
  const splits = splitEvenly(amount, ids, ids[Math.floor(Math.random() * n)]);
  const base = ["USD", "JPY"][i % 2];
  const baseAmount = Math.max(convertCents(amount, Math.random() * 200, base), 100);
  const shares = convertShares(splits, amount, baseAmount, base, Math.random() < 0.5 ? ids[0] : "x");
  assert.equal(total(shares), baseAmount);
  assert.ok(shares.every((s) => s.share_cents >= 0 && s.share_cents % (base === "JPY" ? 100 : 1) === 0));
}
ok("1000 random expenses: converted shares add up exactly");
