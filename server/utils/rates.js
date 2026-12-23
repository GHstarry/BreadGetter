// Exchange rates from currencyapi.com. This is the ONLY file that calls the API,
// so the key (CURRENCYAPI_KEY in server/.env) never leaves the server.
// Free plan: 300 requests/month, rates update once a day. So we fetch every currency
// against USD in one request, keep it for 12 hours, and work out other pairs from it.

import { CURRENCIES } from "./money.js";

const API_URL = "https://api.currencyapi.com/v3/latest";
const CACHE_MS = 12 * 60 * 60 * 1000;     // refetch after 12 hours
const STALE_OK_MS = 3 * 24 * 60 * 60 * 1000; // if a refetch fails, rates up to 3 days old still do

// An error whose message is safe to show users. Routes send it as a 503.
export class RateError extends Error {}

const UNAVAILABLE = "Exchange rates aren't available right now. You can still log expenses in the trip's base currency.";

let cache = null;   // { usd: { EUR: 0.92, ... }, fetchedAt: ms }
let pending = null; // the fetch in progress, so two saves at once share one request

async function fetchUsdRates() {
  const key = process.env.CURRENCYAPI_KEY;
  if (!key) {
    console.error("rates: CURRENCYAPI_KEY is missing from server/.env");
    throw new RateError(UNAVAILABLE);
  }

  const url = `${API_URL}?base_currency=USD&currencies=${CURRENCIES.join(",")}`;
  let res;
  try {
    res = await fetch(url, { headers: { apikey: key }, signal: AbortSignal.timeout(5000) });
  } catch (err) {
    console.error("rates: request failed:", err.message); // offline, DNS, or took over 5 s
    throw new RateError(UNAVAILABLE);
  }
  if (!res.ok) {
    // 401 bad/missing key, 422 bad currency code, 429 quota used up
    console.error(`rates: currencyapi answered ${res.status}:`, await res.text());
    throw new RateError(UNAVAILABLE);
  }

  const body = await res.json();
  const usd = Object.fromEntries(Object.entries(body.data).map(([code, r]) => [code, r.value]));
  console.log(`rates: fetched ${Object.keys(usd).length} rates (data from ${body.meta.last_updated_at})`);
  return { usd, fetchedAt: Date.now() };
}

async function getUsdRates() {
  const age = cache ? Date.now() - cache.fetchedAt : Infinity;
  if (age < CACHE_MS) return cache.usd;

  pending ||= fetchUsdRates().finally(() => (pending = null));
  try {
    cache = await pending;
  } catch (err) {
    if (age < STALE_OK_MS) return cache.usd; // API down, but yesterday's rates are fine
    throw err;
  }
  return cache.usd;
}

// How many `to` units one `from` unit is worth. getRate("EUR", "USD") → about 1.08
export async function getRate(from, to) {
  if (from === to) return 1; // no API needed, so base-currency expenses always work
  const usd = await getUsdRates();
  if (!usd[from] || !usd[to]) throw new RateError(`No exchange rate for ${from} → ${to}`);
  return usd[to] / usd[from];
}
