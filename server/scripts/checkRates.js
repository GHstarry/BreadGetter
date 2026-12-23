// Manual check for utils/rates.js. Run from server/:
//   node --import dotenv/config scripts/checkRates.js
// Uses at most 1 request of the monthly quota (the second lookup comes from the cache).
import { getRate } from "../utils/rates.js";

try {
  console.log("USD → USD:", await getRate("USD", "USD"), "(no API call)");
  console.log("EUR → USD:", await getRate("EUR", "USD"));
  console.log("JPY → GBP:", await getRate("JPY", "GBP"), "(should come from the cache, no second 'fetched' line)");
} catch (err) {
  console.log("Shown to the user:", err.message);
}
