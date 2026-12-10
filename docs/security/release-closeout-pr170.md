# AIMT PR #170 — Release closeout and owner handoff

## Current release receipt — reconciled December 9, 2026

**OWNER-APPROVED, MERGED, DEPLOYED; ANONYMOUS PRODUCTION SECURITY VERIFIED on November 29.** [PR #170](https://github.com/brandrice-dev/aimt-site/pull/170) merged as `2297dee0b199e385be97791e908ed546d9b07129`. Cloudflare check `141374780494` succeeded. The [final production receipt](https://github.com/brandrice-dev/aimt-site/pull/170#issuecomment-7257237413) records **18/18 read-only production smoke requests passing** (Actions job `141375530605`, temporary verification PR #172 closed unmerged).

The receipt confirms public sales/enrollment at $697, protected course app and all six downloads returning 401 anonymously, protected image/audio returning 401, internal docs and removed diagnostics returning 404, and Meta configuration returning `pixelId:null`. Before release, the $697 Sandbox purchase, signed webhook, matching-account entitlement and test Growth attribution were verified. No live payment was charged during verification.

The requested course-header alignment, enrollment photograph and clearer account-email mismatch notice subsequently shipped through [PR #175](https://github.com/brandrice-dev/aimt-site/pull/175), merge `7a7faf747a0ad752b3e6add8acb1199b57ff5ae4`. [Issue #171](https://github.com/brandrice-dev/aimt-site/issues/171) records successful production deployment and **7/7 public production checks**. Its optional Sandbox product-name cleanup was deferred.

**Limits and separate follow-up:** authenticated production playback/resume and the entire curriculum/mobile journey were not independently replayed after this security deployment; historical public Git copies were not erased. Meta activation remains a separate [issue #173](https://github.com/brandrice-dev/aimt-site/issues/173) task. The old pre-merge approval and price-mismatch gates below are closed, not instructions to repeat checkout or storage migration. Any future security regression should be assessed against the current release and handled without making private files public.

## Historical pre-release checkpoint — November 29, 2026

The original checkpoint below is retained unchanged as evidence of the pre-approval state. Its “DRAFT,” “no merge/deployment authorized” and rollout instructions were superseded by the release receipts above.

**Branch:** `review/aimt-security-meta-2026-11-19` → `main`  
**Status:** **DRAFT, NO PRODUCTION DEPLOYMENT AUTHORIZED**  
**Purpose:** Secure Head Spa Certification course delivery while retaining the existing student and checkout experience. This is a **release checkpoint**, not a request to expand features.

## Verified as of November 29, 2026

1. Supabase `aimt-paid-content` has **251 objects / 294,176,692 bytes**, `public=false`. The original pinned-file SHA-256 migration and verify-only pass succeeded in GitHub Actions run `44665172045`; read-only database count/bytes matched on November 28. No `storage.objects` SELECT policies grant anonymous access to this bucket.
2. Current review branch separates the public course landing from the private course app; its course-app/download/media Functions require verified Supabase identity and a `headspa-mastery` enrollment. Current anonymous-access Cloudflare preview smoke covers all **six private downloads**, course app, original paid image/PDF/audio URLs, and internal docs. These are *anonymous* checks, not enrolled-user proof.
3. Student records currently include **9 course entitlements, 3 saved progress rows, 3 certification attempts**. These were inspected read-only and must not be deleted or overwritten during release.
4. Live Stripe account `acct_1TNBqCKjvZ2g2Oyx` has active **$697.00** Price `price_1Ua4iLKjvZ2g2OyxdQVXiEma` as the Head Spa Certification product default. Its webhook `we_1Tq2KzKjvZ2g2OyxQsMOauFh` is enabled and targets `https://aimt-site.pages.dev/api/stripe-webhook`.
5. Owner reported that enrolled course content and Cadence functioned in branch Preview. This is exploratory smoke QA, not a complete cross-role/final-assessment/mobile certification sign-off.
6. **Meta deliberately disabled by default** even if Pixel ID/secret happen to be present: both browser Pixel config and server CAPI require `META_TRACKING_ENABLED=true`. Do not turn this on in this release; privacy/legal approval and Meta Test Events remain a separate phase.
7. After the verified private Storage migration, course material/media handlers use **only the pre-verified private bucket `aimt-paid-content`** when the Cloudflare `PAID_ASSETS_BUCKET` binding is **absent**. An explicitly blank or invalid binding still fails closed as an operator kill switch. No production Cloudflare variable edit is needed solely to name the bucket.

## Known risk / unverified gates

- **Stripe Sandbox end-to-end checkout now VERIFIED (November 29).** Preview-only read-only diagnostic independently confirmed its deployed `STRIPE_SECRET_KEY` authenticated to the separate AIMT Sandbox, both credential modes were `test`, and the $697 Price was accessible. Sandbox Checkout Session `cs_test_a0LxWN5VQCUtqgy8oxMRnU2VYhCVZOzsQTMO9R7vVPS4QFG8l4eGOoDfjw` was `complete`/`paid`, `$697`, embedded checkout; the signed webhook wrote the `headspa-mastery` entitlement; SQL verified it linked to a Supabase account with the same purchaser email. Growth recorded `checkout_start` and `paid_enrollment`, `livemode=false` (test, not real revenue). The owner reports the flow appeared to work. One existing signed-in account initially caused an email mismatch during claim; the backend correctly refused to attach the purchase to an unrelated identity. This was **not** a Stripe payment failure. Temporary Preview diagnostic code was removed before the merge candidate.
- The Production Stripe secret key/publishable key, `STRIPE_PRICE_ID` and webhook signing secret are encrypted or not independently accessible through the available connections. They should stay untouched; owner should confirm Production `STRIPE_PRICE_ID` equals the $697 live ID above, keys are Live, and webhook signing key matches its registered live webhook.
- Owner reports course and Cadence functional checks succeeded in Preview, and the test purchase progressed through enrollment; full cross-role/full-curriculum final assessment and mobile-device QA still have not been independently exhaustively repeated. A sign-in mismatch previously displayed the misleading UI phrase 'access still syncing'; keep that UX copy fix scoped to a later non-security follow-up (do not bypass the account ownership check).
- Supabase student entitlement and download **return path** in the final deployed version, final certification state, and real-device QA remain only partially exercised.
- GitHub repository is **public**; historical commits have contained paid curriculum and cannot be recalled simply by deleting files from the current branch. Consider private repository access after checking Cloudflare Pages integration, without delaying removal of anonymous current-site exposure.
- We do not have owner privacy/legal sign-off or Meta Test Events proof. **Keep Meta off.**
- No live charge, production secrets change, merge, deployment or production rollback has been authorized.

## Explicit release steps

**Pre-merge (read only):**
1. Confirm PR automated tests and 17-request anonymous Preview smoke **all pass on the final HEAD**.
2. Verify Supabase bucket count/private state and current student data baseline.
3. Confirm Production Cloudflare has valid `SUPABASE_URL` and encrypted `SUPABASE_SERVICE_ROLE_KEY`, and that `PAID_ASSETS_BUCKET` is **absent or equals `aimt-paid-content`**, not explicitly blank or pointing elsewhere.
4. Confirm **Production-only** Stripe price is `price_1Ua4iLKjvZ2g2OyxdQVXiEma` (active $697 Live Mode), and secret/publishable/webhook credentials all belong to Live AIMT. Do not swap them for Sandbox keys.
5. Confirm that `META_TRACKING_ENABLED` is absent or `false` in both environments.

**Final owner authorization:** Review the exact Cloudflare preview; explicitly approve merging PR #170 into `main`. No other action constitutes approval.

**Post-merge:**
1. Confirm Cloudflare Production deploy for the approved merge commit succeeds.
2. Run the **anonymous** paid-content and public-site smoke against production; require 401 for protected app/files/images/audio, intact public course landing, and 404 for internal docs.
3. Open the course using a *real enrolled test account*; verify modules, private images, Listen Mode, one download, preserved progress and a representative Cadence answer. Verify real phone layout. Do not reset legitimate student data.
4. Verify checkout opens at $697 in Live Mode with Stripe's **existing** production credentials, but **do not process a real payment** unless separately authorized. Check registered webhook health.
5. If any security or access regression occurs: immediately halt enrollment campaigns, inspect current deployment, and perform the documented rollback (revert the exact PR merge / restore previous Cloudflare deployment). Do not make private paid files public to restore access. Keep Supabase bucket and student data intact.

**Release outcome:** Approve only when all pre-merge gates have evidence and the owner explicitly approves. Meta Test Events, a clearer checkout-email mismatch notice, the owner-requested Student Access photograph on the left of the post-payment 'YOU'RE IN' account setup screen, and historical Git exposure remediation may be tracked separately **only with their limitations clearly disclosed**.
