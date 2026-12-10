# Shared AIMT account: current release direction

Delivery record: [One AIMT account for all free learning, issue 189](https://github.com/brandrice-dev/aimt-site/issues/189).

New students create one account in `student-access.html`. The existing Supabase identity opens both free courses in `my-aimt.html` and continues to represent the same student if they later enroll in a paid course. Both classrooms verify that identity before account access. Paid entitlement, payment, certification, private-media and paid-resource checks are unchanged. No free entitlement table or database migration is required for this account flow.

The Service Cost Worksheet, First-Service Blueprint and public Education Library remain open. Readiness has its existing separate results-email consent; it does not create a second account or submit contacts as a side effect of course access. Account signup does not enroll a person in marketing. Existing marketing choices are not rewritten.

## Release checks for the account flow

- The visual direction is accepted in issue #189. Keep the candidate on its review branch until Brandon approves the exact production release. A preview deployment is not a production release.
- Verify the existing Supabase project has **email confirmation enabled** for public email/password signup at launch. Inspect the setting before release; if it is off, deploy the reviewed paid-signup confirmation handoff before enabling it as an explicitly authorized production step. New signup deliberately rejects an immediate authenticated signup response that bypasses confirmation. Do not enable service-role auto-confirm or weaken email-based paid entitlement checks.
- Verify the production Supabase Site URL and redirect allowlist accept the canonical `https://aimtrichology.com/student-access.html` callback and its `auth=signup` / `auth=recovery` plus exact `next` query. Check whether `www.aimtrichology.com` redirects to the canonical host before account entry renders: source callbacks use the current origin, so an independently serving `www` account entry also needs its exact approved callbacks. Use the existing AIMT production domains; never add an open redirect or arbitrary-domain callback.
- Inspect the actual hosted confirmation template. It must preserve the provider confirmation URL and safe redirect destination; a locally committed template alone is not proof of the configured email.
- Complete one owner-approved test signup, real inbox confirmation, sign-in, entry to both free courses, return through My AIMT and sign-out. No real signup or reset email is sent by the automated tests or preview UI. This live check remains a release item.
- Verify a real existing paid student retains enrollment and progress. Free identities must still receive an enrollment denial at paid APIs/resources.
- Free-course learning work remains browser-local. The account opens courses on other devices; it does not sync answers, reflections or free-course completion. Keep that description truthful.

Preview hosts and localhost offer an explicit no-account review path: `/my-aimt.html?preview=free`. It is unavailable as a bypass on production. Shared account-entry forms on previews do not initialize Supabase or send signup, sign-in, recovery or confirmation requests. Both free classrooms retain the visible `Preview the course` button. This guarantee covers the shared free-learning review flow, not the legacy paid checkout success page.

## Current account deployment order

The shared account-entry preview deliberately cannot perform real Auth requests. Complete configuration/content checks before release, then verify the real student journey on the canonical site after the authorized deployment. Do not describe a preview or mocked test as an inbox or production-account result.

1. **Preflight:** retrieve the existing authoritative content/reviewer decisions, resolve any actual application findings, inspect the hosted Auth configuration above, identify configuration changes to coordinate with deployment, and identify the exact candidate commit and prior production commit/deployment for rollback. Reuse applicable existing test receipts; rerun affected checks after a code change.
2. **Owner release decision:** present the exact reviewed candidate and any remaining limitations. Obtain the final promotion decision and an explicitly authorized test recipient/account. Do not use a student's address merely because it is accessible.
3. **Promotion:** release the reviewed integrated candidate using the existing repository/Cloudflare process. The source work was stacked (#177 → #188 → #190); prepare #190 as the complete candidate against current main, inspect its full diff and rerun the required checks on that final head. Deploy the integrated tree once. If Confirm email was off, verify the corrected paid-signup handoff is deployed before enabling confirmation under the owner's coordinated release authorization. Do not enable it while the old success page still attempts an anonymous claim after a confirmation-required signup. Do not merge the earlier layers independently into production, where they would temporarily expose the superseded course-entry model. No legacy per-course SQL or contact/email flag is required for the shared account flow.
4. **Immediate verification:** use the approved test identity to verify actual confirmation delivery, signup callback, sign-in, both free classrooms, My AIMT return and sign-out. Verify an authorized existing paid account still has its purchased program and progress. Confirm a free identity remains denied at protected paid endpoints/resources.
5. **Public outcome:** confirm the Free Tools hub, catalog, course routes, account entry and guide downloads on `aimtrichology.com`. Check that preview controls do not act as a production bypass. Record actual deployment and non-PII observations in issue #189 before marking the launch verified or starting promotion.

If the real account or paid-access check fails, stop promotion and restore the approved rollback build. Once confirmation is enabled, that build must retain the reviewed paid-signup confirmation handoff; do not restore the known incompatible success page. Identify this compatible rollback before promotion. Do not disable confirmation, relax entitlement checks, delete accounts, reset passwords or turn on the legacy contact gate to force a successful result.

### Minimum owner-assisted verification

Keep the handoff to the missing step. Hosted Auth settings can be inspected without changing them after an authorized dashboard sign-in. A test identity requires the owner's chosen inbox; account creation and credential entry remain user-controlled where required. Do not request account passwords, confirmation links or raw tokens in chat. Record only pass/fail observations and safe build/configuration references.

## Compatibility and rollback

Original course-specific `#access` links can still open their original free course until their existing expiry/revocation. They are contact receipts, not verified identity. They never become a shared account, a paid entitlement or account-recovery credential. The initial boot script still removes private fragment tokens before other scripts.

The previous receipt infrastructure below is retained for compatibility and documentation of the earlier release candidate. Its registration/email environment flags and migration are **not prerequisites for the new shared account signup**. Do not turn on a second per-course signup or run legacy SQL merely to launch shared accounts. If no legacy grants were ever issued, there is no data migration to perform.

Rollback the shared-account feature commits to restore the approved preceding candidate, retaining the reviewed paid-signup confirmation handoff once confirmation is enabled. No production schema change, record transfer or student-account deletion is part of this feature. Turning off a preview is not a substitute for reverting a released build.

---

## Earlier per-course contact/return-link package (legacy reference)

# Free-course registration and return links

This is the release runbook for the shared GLP-1 and Head Spa Launch Accelerator contact gate. Keep acceptance, exact commit/deployment receipts and owner release decisions in the integrating PR linked to #177. This document describes operation; it is not a separate project status record.

## Contract

| Course key | Fixed classroom path |
| --- | --- |
| `glp1-hair-shift` | `/glp1-hair-shift` |
| `head-spa-launch-accelerator` | `/head-spa-accelerator-classroom` |

`POST /api/free-tools/submit` accepts the existing contact fields: `tool`, `first_name`, `email`, `marketing_consent` (an optional-choice boolean, never required to be true), and the empty `website` honeypot. Extra learning/plan fields are not stored. The original `service-cost` and `first-service-blueprint` tools retain their original `{saved:true}` response and do not issue grants or emails.

New-course registration requires `FREE_COURSE_REGISTRATION_ENABLED=true` and HTTPS on `aimtrichology.com` or `www.aimtrichology.com`. Every other host, including Pages previews carrying production secrets, fails before storage. Default-off or preview registration returns HTTP 503 with `{"error":"Course registration is not open yet."}`. Preview course viewing uses a separate, explicit client-only preview action.

After contact **and** grant storage succeed, a course request returns:

```json
{
  "saved": true,
  "course": "glp1-hair-shift",
  "access_token": "<43-character base64url bearer token>",
  "expires_at": "<UTC timestamp 90 days after registration>",
  "return_path": "/glp1-hair-shift",
  "email_status": "disabled"
}
```

`email_status` is one of `sent`, `disabled`, `not_configured`, `rate_limited`, `already_requested`, `failed`, or `uncertain`. `sent` means a valid provider acceptance ID was received and recorded, not proof of inbox delivery. Every other state still permits immediate access and copying a return link. Storage failure never reports `saved:true`.

Tokens contain 32 cryptographically random bytes. Only their SHA-256 hashes are stored. The canonical return link is `https://aimtrichology.com<fixed-path>#access=<token>`. No client-supplied redirect or request host enters email links. A token proves a free-course contact receipt; it does not authenticate an email owner or grant paid-course access. Course progress and plans remain in the browser and do not travel with this link.

`POST /api/free-courses/access` accepts `{course,token}` and returns only `{valid:true,course,expires_at}`. Invalid, expired or revoked tokens return generic HTTP 401 `{valid:false}`; storage failures return 503. Preview hosts return 403. Existing valid grants continue working on canonical hosts while new registrations are paused. No PII or lead/grant ID is returned. Responses use `no-store`.

The browser must remove `#access=…` before analytics or other page scripts load, then verify through POST. Persist only token and expiry, never contact details. Offer a manual copy-link action without analytics when email is unavailable. Preserve entered contact on a failed submission. A 40-second client timeout covers the bounded storage and email calls.

## Email controls

Migration `20261209135507_add_free_course_access.sql` adds private grants, a singleton email configuration row, and a send ledger. It extends the verified existing `free_tool_leads_tool_check`; existing contacts and tools remain intact. RLS is enabled with no anon/authenticated privileges or policies. Only server-side service role has table/RPC access.

Email starts disabled with both daily and total caps at zero. It uses the existing `RESEND_API_KEY`, existing transactional sender `AIMT <no-reply@auth.aimtrichology.com>`, and the shared AIMT email shell. There is no scheduler, nurture sequence or historical backfill in this feature.

`claim_free_course_return_email` locks the singleton row before checking/reserving both budgets. Reservations count against both caps even when sending fails or the result is unknown. The daily counter uses UTC; the total counter does not reset on a new day or when a contact is deleted. A lead/course can request another email only after 60 minutes and after the preceding attempt is resolved. A unique lead/course/hour constraint provides additional duplicate protection.

Provider calls have a seven-second timeout, a reservation-specific idempotency key, and no automatic retry. Timeouts, connection errors, ambiguous status codes, malformed/missing provider IDs and failed ledger writes become `uncertain`. Reserved/uncertain rows block further sends for that lead/course until reviewed, even after 24 hours. No response body, contact, token, key or provider error is logged.

## Release sequence

1. Review the combined backend/frontend candidate, exact file diff and privacy copy. Verify both course routes, the explicit preview mode, fragment removal before analytics and the existing paid access boundaries. Keep the environment flag absent or `false` during review.
2. With approval for the exact release, apply the additive migration to the intended project. Verify RLS/table grants/RPC grants, the default `enabled=false`, both caps `0` and counters `0`. Do not read contact rows to perform these checks. No production migration is part of local tests.
3. Deploy the reviewed candidate with registration still disabled. Confirm preview hosts cannot submit contacts or send email even if secrets are present. Verify the two original tools still work as before.
4. Once the owner authorizes a real contact/return-link test, enable registration on production. Email may remain disabled: the course and copy-link path must work without it. Do not call registration yourself with someone else's address or assume approval to send email.
5. For an explicitly authorized email test, use one approved recipient and set email `enabled=true`, daily cap `1` and total cap `1`. Verify provider acceptance **and the actual inbox**, the correct course CTA, a return in another browser and browser-local progress wording. Record IDs and non-PII results in the PR; never include raw tokens or the recipient's address. The provider acceptance response alone is not an inbox receipt.
6. Increase the daily and cumulative total caps only to the owner's approved amounts. Do not reset reservation counters to make more budget available. Record the final flag/configuration and exact production outcome before calling the release verified.

If registration is deployed before its migration or required configuration, it fails closed and preserves the user's form so they can retry. Do not bypass storage to make the gate appear to work.

## Pause, recovery and rollback

Set `FREE_COURSE_REGISTRATION_ENABLED=false` to stop new registrations and their emails; existing unexpired return links remain valid. Set only the database email config `enabled=false` to pause email while leaving immediate access/copy-link registration available. Neither action modifies paid enrollment.

For `reserved` or `uncertain`, inspect provider status against the recorded reservation/idempotency key before changing the ledger. If accepted, reconcile to `sent` with the verified provider ID. Mark `failed` only after a definitive rejection/no-send finding. If unresolved, leave it blocked. Do not retry the provider call or reset budgets. The recipient can request a new link later after resolution; the old raw token cannot be reconstructed from the database.

Rollback application files to the prior reviewed commit if needed. Keep the additive private tables and existing contacts; do not drop tables or erase receipts as rollback. Preserve the two original free tools. Revoking a specific free-course receipt uses `revoked_at`; it does not alter paid entitlements.

## Local validation

```sh
node --test tests/free-course-access.test.mjs tests/free-tool-capture.test.mjs
node scripts/build-free-course-email-previews.mjs
```

Run `tests/free-course-email-reservations.sql` only in an isolated local PostgreSQL database after the existing free-tool migration and the new migration. It uses synthetic addresses, checks default-off/caps/UTC rollover/rolling resend/unresolved-send blocking/expired and revoked grants/permissions, and rolls back all fixtures. It makes no email calls. The migration was additionally executed locally with PGlite 0.6.3; that single-connection runtime proves SQL behavior and permissions, not multi-connection contention. The explicit `FOR UPDATE` lock is the cross-worker serialization boundary and needs independent review.

Two synthetic previews are generated in `docs/email-templates/free-course-glp1-return.html` and `docs/email-templates/free-course-accelerator-return.html`. Their sample token is not a live grant.

Provider references: [Resend send-email API](https://resend.com/docs/api-reference/emails/send-email) and [idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys). Provider keys last 24 hours, so the durable ledger remains the authority for unresolved attempts.

## Frontend and route integration receipt — December 9

The shared entry now removes the fragment token synchronously before course routing, validates saved receipts and return responses, and offers an explicit no-contact preview on nonproduction hosts. Failed storage retains the current-tab receipt with accurate copy-link guidance; a failed clear cannot revive an old receipt in the same tab. Return outages retain the receipt for retry, while invalid/expired responses clear it. User-triggered restore retains a useful keyboard focus destination. Marketing consent is a separate optional choice.

Independent frontend review corrected inherited-key allowlisting, stale receipt fallback and hidden focus destinations; 22 client checks pass. The contact/backend, unchanged existing free-tool suite, client and exact-route checks pass together: 77 tests, no external sends.

Six exact public free-education pages are served through the existing catch-all's fixed-page helper. Two retired pilot URLs redirect to the current public pages. This avoids exceeding Cloudflare's 100-rule limit: the candidate has 92 combined rules and adds only the exact free guide PDF to the static exclusions. It preserves current main's paid media protection and never restores the older branch's broad assets exemption. Eight runtime route tests include private-path denials, credential stripping and rejected methods. The existing full public-surface suite keeps all other assertions and must run in the integrated full checkout.

Admin changes label the new course contacts; privacy text states exactly what is collected, delivered and kept only in the learner's browser. Current December 8 educator controls remain intact. The shared entry and route helper require the course content branches before release; this infrastructure PR alone is not a completed public course rollout.

