# Combined free-course release candidate — December 9, 2026

This document preserves the course-build receipts from December 9. The current shared-account release candidate is tracked in [issue #189](https://github.com/brandrice-dev/aimt-site/issues/189) and PR #190 on `feat/unified-free-learning-account`. The owner has accepted the visual direction. Production release and scientific acceptance are separate; current exact commit/deployment receipts remain in that delivery record.

## What is ready

- The four-module GLP-1 classroom, all nine activity groups and 38 questions retain the accepted lesson markup and activity data. The static owner-supplied hair-cycle image and original authoring materials are unchanged.
- `glp1-hair-shift.html` is generated from the accepted prototype by `scripts/build-glp1-release-candidate.py`. It adds the shared account entry, a canonical public route and a real PDF download. Author-only image recommendations remain in the authoring preview, rather than the public classroom.
- The two-page Client Conversation Guide PDF is generated from the existing 12-section HTML guide by `scripts/build-glp1-client-conversation-guide.py`. All 542 words and 35 source blocks were verified. Both pages were visually inspected. The editable HTML guide remains available. The PDF build is reproducible and requires no network access.
- The Head Spa Launch Accelerator has a shared local plan store, accurate session-only fallback when browser storage fails, corrected scope completion, reliable export/clipboard behavior, and exact public copies of its two approved teaching images. Original paid media remain protected.
- Both courses now use the existing Supabase identity and shared My AIMT home. Preview does not create accounts or send email. Account signup does not subscribe a learner to marketing. Original course-specific receipt links remain limited compatibility paths. Course answers and plans remain in the learner's browser.
- The free-tools hub, course catalog and sitemap include both courses. Six exact page routes and two retired pilot redirects are integrated with current main's default-deny boundary. The rule count remains below Cloudflare's limit; there is no broad public assets exemption.
- The candidate includes main's December 8 educator and certification controls. The integration uses current main plus reviewed feature changes; it does not restore files removed during the paid-content cutover.

## Verification completed before the combined deployment

The GLP-1 release shell, course state and restricted authoring-preview suites passed together: **27 checks**. The shared backend, existing free-tool behavior, frontend and exact-route suites passed together: **77 checks**. The Accelerator's focused content, plan-store and workflow checks passed: **102 checks**. These are overlapping targeted suites, not one aggregate coverage claim. The complete repository CI and final combined preview results belong in PR177.

The original full GLP-1 preview was inspected at 390 × 844 pixels across Modules 2–4, including evidence cards, nutrient cards, guide navigation and hidden panels; no horizontal overflow was observed. The PDF is the verified downloadable print artifact. Browser print-dialog behavior is not claimed as verified.

The exact PDF blob is `47f9a3e4cab3ec88e32df7b5ba753936d3c62b64` (66,174 bytes); SHA-256 is `b8b7023e395cc2361f9c6dcb91ae9299f49ad53ea68ff5df8b522acb2e6ba09d`. Both generated guide downloads link back to `https://aimtrichology.com/glp1-hair-shift`. The original authoring HTML is unchanged. After correcting the return destination, all 542 words and 35 source blocks remain present, the PDF still has two pages, and both rendered pages are pixel-identical to the previous build.

## Scientific and editorial status

See [the evidence closeout](EVIDENCE_CLOSEOUT_2026-12-09.md) for current product-label and primary-source checks. The source fit for the cautious zinc/brittle-hair statement is resolved by the already-cited S8 review; no learner wording was changed. Public-source verification does not establish ingestion into the latest AIMT evidence register or replace the course's existing review decision.

The course continues one Renée consultation through the hair cycle, GLP-1 evidence, nutrient/hair observations and humane follow-through. It does not diagnose deficiency from hair texture, prescribe a diet, or imply that completing this free course grants a clinical credential. The paid Hair Loss & Scalp course remains described as in development. No `AIMT_APPROVED` or clinical signoff is introduced here.

## Remaining release steps

Follow the **current shared-account** section of [the access runbook](../../FREE-COURSE-ACCESS-RELEASE.md), not its retained legacy contact-gate section.

1. Retrieve and reconcile existing authoritative source-register/reviewer decisions against the final course; resolve actual outstanding findings without duplicating completed review.
2. Follow the hosted Auth inspection recorded in issue #189. The remaining configuration dependency is enabling email confirmation after the reviewed paid-signup handoff is deployed, under the coordinated production release authorization. Callback and template inspection is complete; current observations belong in the delivery record.
3. Obtain approval for the exact release candidate and a bounded real-recipient/account check. Release through the existing AIMT deployment process; no new schema migration or legacy contact-email flags are needed.
4. Verify the actual inbox/account journey, access to both courses, existing paid enrollment/progress, public discovery and guide downloads. Record safe results and the exact deployment before calling the release verified.

No production database migration, real contact submission, email send, main merge or marketing activation is asserted by these preparation receipts. The scientific review, live delivery and release outcomes are not inferred from passing automated tests.

