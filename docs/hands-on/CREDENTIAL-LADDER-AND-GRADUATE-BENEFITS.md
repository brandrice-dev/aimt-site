# AIMT Credential Ladder — Graduate Recognition & Progression (Draft)

**Decision requested:** reusable graduate credential redemption framework, beginning with Advanced Hands-On Head Spa Training. Planning only; no checkout/credential changes deployed.
**Parent:** issue #194; draft PR #195. **Date:** December 12, 2026.

## Product principle
An AIMT earned credential is both a publicly verifiable proof of achievement and a reusable key to the next relevant educational level. Existing learners should be recognized, thanked and offered a genuine prior-learning advantage without buying a completed course twice.

**Critical security distinction:** a certificate ID is **public proof, not a secret coupon or login credential**. The public `GET /api/verify-credential?id=...` returns the certificate holder's name. A code alone must never authorize a discount, impersonate the holder, reveal account info, or bypass professional eligibility.

## Existing verified system
- Issuance lives in `functions/_lib/certification/certificate-issuance.mjs`, uses authoritative `completions` rows, enrollment, module completion and final passed assessment; revoked credentials are rejected.
- Example ID format `AIMT-HS-2026-XXXXXX`. `AIMT-HS` denotes the Head Spa Certification course. No assumption that IDs are private.
- `functions/api/verify-credential.js` provides public validity, course, name and date but **not** user ID or authority to grant discounts.
- The graduate flow must add a dedicated authenticated server-side eligibility check; never trust the front-end, URL parameters, shared screenshots or client-submitted identity.

## AIMT ladder rule (apply to all future advanced programs)
1. Each advanced program defines accepted prerequisite credential **types/course slugs**, not simply an `AIMT-` prefix, and the particular benefits those prerequisites unlock.
2. On the logged-in dashboard, if the authenticated student holds an active credential issued to their own `user_id`, pre-qualify them automatically and display a quiet returning-graduate welcome. Never require an ID to be reentered if the account already knows it.
3. For graduates who arrive separately, show **Have an AIMT credential?** and accept their printed ID. Require the student to sign in to the **same account that owns the credential**. Server must match the `completions.user_id` to the authenticated Supabase user, `revoked=false` and the accepted course slug. A code from someone else's diploma returns a neutral mismatch with support/account-recovery instructions and cannot apply savings.
4. If an older legitimate credential is orphaned from their current account, allow an **admin-reviewed account-recovery/claim process**, with evidence beyond publicly readable name/ID; never self-transfer by knowing a certificate number.
5. Graduate status may waive a duplicative **entrance foundations assessment**, confer a published graduate tuition, and offer relevant continuing study; it **never** waives professional-license review, capacity, payment, or the **new course's practical final assessment**.
6. Future ladder program awards have their own separate achievement types and prerequisite mappings. A short outside-applicant readiness assessment is *not* a full Head Spa Certification and cannot produce the `AIMT-HS` credential.
7. Save price/benefit policy version and what qualified the student (credential ID, source course slug, authenticated student ID, eligible program, locked amount, cohort). Do not send credential identifiers or names to marketing pixels/analytics.

## Hands-On enrollment and tuition — recommended structure, not approved
| Route | Prerequisite | Published tuition | Experience |
| --- | --- | ---: | --- |
| Returning AIMT Head Spa graduate | Own active AIMT-HS diploma, license authorization | **$2,195** | Welcome back; $300 graduate savings; no foundations entrance quiz |
| Outside qualified professional | License authorization + short readiness assessment | **$2,495** | Standard hands-on standalone enrollment |
| New combined student | Full online Head Spa Certification + hands-on; pass online final before in-person date | **$2,795** | Complete structured pathway; $397 saving versus $697 online + $2,495 separately |

This fixes the original design's omission: a diploma graduate previously paid the same $2,495 as an outsider despite the request to recognize prior study. Proposed $2,195 honors the $2,000 hands-on tuition floor. **Do not advertise these as final until owner approves prices and policies.** All three paths draw from the same atomic four-seat cohort inventory. Combined students do not receive a second discount on top of bundle price.

## Student experience copy and sequence

**Default:** `ADVANCED HANDS-ON TRAINING` / `Two days. Four students. Applied technique under direct instruction.` Follow with two clear entry choices `I'm already AIMT certified` and `I'm new to AIMT`; for new students allow `Already trained elsewhere? Take the readiness check` or `Complete AIMT Certification + Hands-On`.

**Credential entry:** `Already an AIMT Head Spa graduate?` / `Enter the credential ID printed on your certificate to connect your achievement with your account.` Field hint: `AIMT-HS-YYYY-XXXXXX`. CTA `Verify my credential`. If signed out, direct to sign-in preserving a safe return destination.

**Matched ID, own signed-in record:** `Welcome back, [first name].` / `Your Head Spa Certification is verified. You've already completed the foundations, so you can move directly to the next stage of training.` / `Graduate tuition: $2,195 — $300 reserved for AIMT graduates.` CTA `View available training dates`. Do not imply the user is enrolled or a seat is secured until a confirmed payment.

**Valid but different account:** `This credential is valid, but it isn't linked to the account you're using. Sign in with the original AIMT account or contact support to recover access.` Never reveal the credential holder's identity in this workflow.

**Not found/revoked:** `We couldn't confirm an eligible active AIMT Head Spa credential with this account. Check the ID or contact AIMT.` No automatic discount.

**Already verified while signed in:** Skip the code form; show returning student content immediately. Optional `View credential` opens normal existing verification.

## Required technical architecture
- New authenticated, rate-limited server endpoint for **eligibility** (not a public pricing coupon): resolve Supabase identity first; query `completions` server-side using user ID + eligible course slug + active/not-revoked status. Optional submitted ID must match **the same user's row**. Return minimal program eligibility + recognized graduate flag; never return private auth fields, service-role secrets or other students' records.
- Checkout endpoint must **re-evaluate** eligibility server-side at creation; Stripe price ID selected by backend based on qualified program/route, not client input. Bind quote and cohort to authenticated user; lock amount in durable enrollment order.
- Stripe webhook confirms paid reservation through atomic cohort-capacity transaction; no overselling, double-discount, fake seats or unlocked benefits on cancelled/unpaid payments. Expired holds release.
- Support revocation, account migration, price policy updates and admin override with audit logging.
- Negative QA: valid ID of someone else, spoofed user ID, copied PDF/image, unknown/altered/revoked ID, mismatched course type, signed-out session, duplicate payment, simultaneous last-seat checkouts, bundle stacking, expired hold, recovered original account.
- Accessible and mobile-friendly field / status; avoid friction or extra quiz for a verified owner.

## Cross-program credential ladder model
Store `programs` / `accepted_prerequisites` / `graduate_benefit_policy` / `enrollment_eligibility` as versioned policy mappings (or an equivalent durable normalized design); do not hardcode a single Head Spa ID prefix across future classes. Example: advanced scalp science may accept one or more *specific* prior credentials for its own tailored tuition and admissions bypass.

## Deferred release checks
The user has directed **legal exemption/classification exploration to a separate later lane**, rather than letting it consume curriculum and product-design work now. Preserve it on the production/enrollment release checklist and do **not** state that exemption is established. No live payment or ads authorized by this document.

## Next implementation
1. Owner selects tuition tiers and the returning-grad tone.
2. Produce mocked/fake-ID UI preview and functional test specification using the existing AIMT design system.
3. Implement authenticated eligibility + checkout price policy on isolated branch with regression/security tests.
4. Build live classroom, payment and limited seat flow once the approved training dates/operations and launch-readiness gates are complete.
