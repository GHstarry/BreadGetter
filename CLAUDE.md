# BreadGetter

Trip planning + bill splitting web app for my Practical Web Dev class (Hunter College).
Users create a trip, invite friends with a code, plan a day-by-day itinerary, log shared
expenses, and see who owes who.

## How I want to work
- I am learning. Go one small step at a time and explain what each change does and why
  before or as you make it. I need to understand everything to write my class reports.
- After each step, tell me exactly how to test it, then stop and wait for me to confirm
  it works before starting the next step.
- Keep explanations plain and specific. Point out new concepts (React, Express, SQL)
  when they first appear.
- If something I ask is unclear, ask me before doing it.
- Never commit `.env` files. Remind me to commit after each step that works.

## Stack
- Frontend: React (Vite), plain JavaScript (no TypeScript), react-router-dom
- Backend: Node + Express (ES modules, `"type": "module"`), nodemon for dev
- Database + auth: Supabase (hosted Postgres + Supabase Auth)
- Exchange rates (later): currencyapi.com

## Layout
```
BreadGetter/
├── client/                 React app (port 5173)
│   ├── .env                VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
│   ├── vite.config.js      proxies /api → http://localhost:3000
│   └── src/
│       ├── supabaseClient.js
│       ├── api.js          apiFetch(): adds the Bearer token, throws on errors
│       ├── money.js        toCents (parses text, no float math), formatMoney, today()
│       ├── layout.css      shared layout (loaded in main.jsx): .page, .page-header, .card,
│       │                   .trip-grid, .tiles, .modal, .add-btn (uses index.css color vars)
│       ├── App.jsx         routes + session handling
│       ├── pages/          Login, Signup, Home, TripPage
│       └── components/     Itinerary, Expenses, Balances, Activity, TripSettings, Modal
└── server/                 Express API (port 3000)
    ├── .env                PORT, SUPABASE_URL, SUPABASE_SECRET_KEY
    ├── index.js
    ├── db.js               Supabase client (does NOT load .env; index.js imports
    │                       dotenv/config first, so one-off scripts need `node --import dotenv/config`)
    ├── middleware/         requireAuth.js, requireTripMember.js
    ├── routes/             trips.js, and nested (mergeParams) itinerary.js, expenses.js,
    │                       activity.js, balances.js, payments.js
    └── utils/              validate.js (isUuid, isDate, isTime), money.js (splitEvenly, MAX_CENTS),
                            balances.js (computeBalances, settleUp)
```
Run: `npm run dev` in `server/` and in `client/` (two terminals).

## Database (Supabase Postgres)
Tables: `profiles`, `trips`, `trip_members`, `itinerary_items`, `expenses`, `expense_splits`,
`activity_log`.
- UUID primary keys. Money is ALWAYS integer cents (`amount_cents`, `share_cents` bigint).
- `trip_members` is the users<->trips join table, PK (trip_id, user_id), role owner/member.
- `expense_splits` holds each person's share of an expense, PK (expense_id, user_id).
- Balances are computed from expenses + splits, never stored.
- `activity_log` records expense created/edited/deleted: actor, copied description/amount/
  currency, and `changes` jsonb `{before, after}` snapshots (names copied in, so entries
  survive deletes and kicks). No FK to expenses on purpose.
- SQL functions (one transaction each): `save_expense` (create when p_expense_id is null,
  else edit; replaces splits; checks shares sum to total, errcode 23514; writes log),
  `delete_expense`, `expense_snapshot`. EXECUTE revoked from public/anon/authenticated,
  granted to service_role only. Express calls them with `supabase.rpc(...)`.
- expenses reaches profiles two ways, so embeds must say `profiles!expenses_paid_by_fkey`.
- `expenses.is_payment`: a recorded payback ("Jaden paid Stanley") is an expense paid by the
  debtor with one split of the whole amount to the creditor. Created by `record_payment`
  (same transaction + logging pattern). Payments can be deleted, not edited.
- Triggers: `handle_new_user` (auth.users insert → profiles row, display_name from
  user metadata), `add_trip_owner` (trips insert → owner row in trip_members).
- RLS is enabled on every table with NO policies. Only the server (secret key,
  service_role) touches the data. service_role was given GRANTs on the public schema
  plus default privileges for future tables.
- Email confirmation is turned OFF in Supabase Auth for development (turn back on in step 10).
- Schema changes go through the Supabase SQL Editor: give me the SQL to paste and run.

## Conventions
- Browser never talks to the database. React → apiFetch → Express → Supabase.
- Every trip route goes through requireAuth → requireTripMember. Non-members get 404
  "Trip not found" (never 403), so trip existence is not leaked.
- Child rows are always filtered by trip too (`.eq("trip_id", tripId)`) on update/delete.
- Validate input in Express; map Postgres error codes to friendly 400s
  (23505 unique, 23514 check, 22xxx bad date/time format).
- Dates from Postgres ("2027-11-19") are parsed with `T00:00:00` so they show in local time.

## Build plan (10 steps)
1. Project setup ✅
2. Database + connection ✅
3. Accounts (sign up, log in, protected routes, /api/me) ✅
4. Trips + invite codes + membership checks ✅
5. Itinerary (add/edit/delete, grouped by day) ✅
6. Expenses: log who paid, split evenly or custom amounts, stored in cents ✅
   - Penny rule: even-split leftover cents go to the payer; if the payer isn't in the
     split, 1 extra cent each to the earliest-joined participants (splitEvenly).
   - Any member can edit/delete any expense; every change is in the activity log.
   - Expense date defaults to trip start, max = trip end, no min (pre-trip bookings).
7. Balances + settle-up: net balance per person = paid − owed; greedy algorithm matching
   the biggest debtor with the biggest creditor to minimize payments ✅
   - Balances include people who left the trip but still have expenses (is_member false).
   - "Mark as paid" records a (possibly partial) payment as an is_payment expense.
   - TripPage holds one `version` number; Expenses, Balances and Activity reload when it changes.
8. Currency conversion (currencyapi.com)
9. Live updates (Supabase Realtime)
10. Polish + deploy (styling, re-enable email confirmation, hosting)

## Class reports
I write short reports (Progress, Challenges, Further steps; about one page). When I ask
for one, use plain short paragraphs, no em dashes, and include real problems we solved.