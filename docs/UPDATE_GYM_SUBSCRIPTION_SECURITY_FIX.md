# update_gym_subscription Billing-Bypass Security Fix (Migration 0017)

**Date:** 2026-08-23
**Scope:** Server-side RPC hardening only — zero client changes, zero payment-gateway changes
**Status:** VERIFIED (transactional probes against the live database, all rolled back — **migration NOT yet applied/deployed**)

---

## 1. Reported vulnerability

After the Step 0018 audit removed the last client-side paid-state writers, one server-side hole remained.
The `update_gym_subscription(text, jsonb)` RPC (0016 version):

1. Authorizes super_admin anywhere, or gym_admin/gym_owner on their OWN gym;
2. Validates plan+amount against `plan_pricing` **only when BOTH keys are present** in the payload;
3. Performs an **arbitrary JSONB merge**: `gyms.subscription = gyms.subscription || p_updates`.

An authenticated gym_admin/gym_owner could therefore call the RPC directly (PostgREST
`/rest/v1/rpc/update_gym_subscription`) with payloads that skip validation entirely:

```json
{"paymentStatus":"paid"}
{"status":"active","paymentStatus":"paid"}
{"paymentStatus":"paid","amount":0}
```

…manufacturing a PAID subscription state for their gym without any fulfilled payment,
bypassing Cashfree/PhonePe fulfillment completely. No UI path does this — it requires a
crafted API call — but the server accepted it.

## 2. Root cause

Billing state (`paymentStatus`, payment evidence fields) was treated as ordinary mergeable
JSONB data. Only *plan-vs-price consistency* was validated (0016); the *paid/unpaid state
itself* had no server-side ownership boundary for non-super actors.

## 3. Fix (supabase/migrations/0017_update_gym_subscription_billing_guard.sql)

`CREATE OR REPLACE FUNCTION public.update_gym_subscription(p_gym_id text, p_updates jsonb)`
— signature, security-definer, search_path, grants, 0016 authz and 0016 plan/amount pricing
validation all byte-preserved. For non-super actors (gym_admin/gym_owner on own gym), before
validation:

- **B1 — Payment evidence stripped:** `lastPaymentId` and `lastTransactionId` are removed
  from the incoming payload. These are owned exclusively by `fulfill_payment` (service_role).
  Stripped rather than rejected because legitimate client lifecycle flows (e.g.
  `renewSubscription` trial path) send empty-string placeholders.
- **B2 — paymentStatus derived, never trusted:** a non-super payload may carry
  `paymentStatus` ONLY when the same payload carries a plan identifier AND an amount whose
  authoritative `plan_pricing` price is **0** (Trial — free by definition); the server then
  FORCES the stored value to `'paid'`. Every other occurrence raises:
  `update_gym_subscription: paymentStatus is server-managed (paid state requires a fulfilled payment)`.

Super admin behavior is unchanged (unrestricted merge) — approval initFields, drawer
activate/renew/trial legitimately write paid state.

### Preserved flows (verified by probes)

| Flow | Payload shape | Status |
|---|---|---|
| suspend | `{status:'suspended'}` | allowed |
| expire | `{status:'expired'}` | allowed |
| extend | `{expiryDate,status,planId,planName,amount}` (priced or Trial/0) | allowed |
| reactivate | plan echo, no amount | allowed |
| Rs0-Trial renew | full client shape incl. `paymentStatus:'pending'`, `''` placeholders | allowed; paid **forced**, placeholders stripped |
| priced plan change WITH matching amount | checkout-independent admin path | allowed |
| unknown plan | fail-closed | denied |
| fulfill_payment (Cashfree/PhonePe webhook+verify) | writes `gyms.subscription` DIRECTLY in its own service_role transaction | **untouched** — exactly-once intact |
| super admin arbitrary merge | any payload incl. paid state | unchanged |

Paid upgrades/renewals now finalize ONLY through `fulfill_payment` (or explicit super-admin
action) — exactly the Step 9B E2E-validated chain.

## 4. Verification

Method: transactional dry-run on the LIVE database via Management API
(`/database/query`). Each probe file: `BEGIN` → install the exact 0017 function body → run
cases → final assertions SELECT → `ROLLBACK`. Zero residue; deployed function untouched
(md5-verified 0016 body before and after).

Identities used: PayGym owner profile `17f94de7-7220-49c2-b501-7cdec19586f8` (gym
`gym-1786961016948`), temp gym_admin `11111111-1111-4111-8111-111111111111`, super admin
`85d2de87-7bd6-41b4-a01a-cea76ca641bb`, cross-gym target `M6XqgpXbRF7w9ZJKWP6n`.

### Deny suite — 8/8 PASS

| Case | Payload | Result |
|---|---|---|
| P1 | gym_admin `{"paymentStatus":"paid"}` | DENIED (server-managed) |
| P2 | gym_owner same | DENIED |
| P3 | gym_admin `{"status":"active","paymentStatus":"paid"}` | DENIED |
| P4 | gym_owner same | DENIED |
| P5 | gym_owner `{"paymentStatus":"paid","amount":0}` (no plan key) | DENIED (fail-closed) |
| P6 | gym_owner Premium + correct price + `paymentStatus:"paid"` | DENIED (priced plans can never self-mark paid) |
| P7 | gym_owner targeting another gym | DENIED (authz, fires before guard) |
| P8 | forged `lastPaymentId/lastTransactionId` | stripped — forged values absent; pre-existing legit evidence (`IP-MT37S1LA-9BD6`) preserved |

### Allow suite — 7/7 PASS

A1 suspend · A2 extend · A3 reactivate · A4 Trial-renew (client `pending` forced to `paid`,
renewalCount preserved, placeholders stripped) · A5 super admin arbitrary paid · A6 owner
priced change with matching amount · A7 unknown plan denied.

### Fulfillment integrity suite — 6/6 PASS

F1 synthetic pending attempt → `fulfill_payment` returns ok · F2 second call →
`already:true` (exactly-once) · F3 attempt claimed `success` · F4 payments record created
(`INV-20260823-E12B`, method Cashfree, transaction id linked) · F5 subscriptions row
paid/active · F6 history appended.

### Regressions

- `npm run build`: 0 errors / 0 warnings (6.73s).
- s9a cutover-readiness smoke: **13/13**.
- s8e write-path smoke: **73/73**.
- s8c data-plane smoke: **101/101**.
- s8g payments smoke: **70/77** — 7 failures are a STALE HARNESS BASELINE predating this
  work: fixtures assert legacy `99.99` amounts while the codebase switched to ₹1 test
  pricing (Step 0016-era `PLAN_AMOUNTS` change) and Edge Functions gained `notify_url`
  (uncommitted working-tree drift from a prior session). This session changed no source
  files (`git status` shows only the new 0017 migration + prior-session edits). Core
  fulfillment/exactly-once behavior is independently proven live by F1–F6 above.

### Harness notes (for future probe authors)

- Assemble probe SQL via string CONCATENATION. PowerShell double-quoted here-strings expand
  `$$` (the automatic "last line" variable) inside dollar-quoted bodies, silently corrupting
  the SQL.
- Calling the RPC from a postgres session WITHOUT JWT claims skips the authz raise in BOTH
  the 0016 and 0017 versions (`IF NULL` semantics when `profiles` lookup misses): harmless
  in production (PostgREST always supplies claims; postgres/service_role are trusted), but
  probes must `set local role authenticated` + set claims to exercise real authz paths.
- `fulfill_payment` claims the attempt to `success` but leaves attempt-level transaction-id
  columns NULL (Edge Functions write metadata back after the RPC); the tx linkage lives in
  `payments.transaction_id`.
- Management API returns only the LAST statement's result — put assertion SELECTs last, one
  query per file.

## 5. Deployment

NOT performed (per instructions). To apply:

```
supabase db push          # applies 0017
```

No hosting deploy required (no client changes). Rollback: `CREATE OR REPLACE` back to the
0016 definition, or deploy prior migration state — 0017 is additive and idempotent.

## 6. Residual notes

- `status` remains writable by gym_admin/gym_owner (suspend/reactivate UX depends on it).
  Entitlement is governed by `expiry_date` (auto-expiry neutralizes stale-active states);
  self-service reactivate was already accepted product policy (Step 0018 flag).
- The authz `IF NULL` skip described in §4 exists in 0016 as well; reachable only without
  JWT claims (trusted contexts). Left unchanged — noted for a future hardening pass.
- Repo-root junk file `"ubscription history accurate•"` (untracked, garbled name from an
  earlier session) flagged for manual cleanup — intentionally not deleted.
