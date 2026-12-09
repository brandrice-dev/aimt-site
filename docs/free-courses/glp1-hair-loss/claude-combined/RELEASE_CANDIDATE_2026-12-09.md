# Combined free-course release candidate — December 9, 2026

This is a review candidate for the two free courses, not a production release or scientific approval. The existing GLP-1 authoring branch is the combined preview; its current PR receipt records the exact commit, deployment and live checks.

## What is ready

- The four-module GLP-1 classroom, all nine activity groups and 38 questions retain the accepted lesson markup and activity data. The static owner-supplied hair-cycle image and original authoring materials are unchanged.
- `glp1-hair-shift.html` is generated from the accepted prototype by `scripts/build-glp1-release-candidate.py`. It adds the shared contact entry, a canonical public route and a real PDF download. Author-only image recommendations remain in the authoring preview, rather than the public classroom.
- The two-page Client Conversation Guide PDF is generated from the existing 12-section HTML guide by `scripts/build-glp1-client-conversation-guide.py`. All 542 words and 35 source blocks were verified. Both pages were visually inspected. The editable HTML guide remains available. The PDF build is reproducible and requires no network access.
- The Head Spa Launch Accelerator has a shared local plan store, accurate session-only fallback when browser storage fails, corrected scope completion, reliable export/clipboard behavior, and exact public copies of its two approved teaching images. Original paid media remain protected.
- Both courses use the same contact/return-link implementation, separate optional marketing consent, no-contact preview mode, and honest delivery/storage feedback. Course answers and plans remain in the learner's browser.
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

1. Complete the recorded editorial/source-register acceptance against the authoritative course package. Review the final two-course preview and privacy copy.
2. Approve the exact reviewed release. Follow [the shared access runbook](../../FREE-COURSE-ACCESS-RELEASE.md): additive database migration first, then deployment with registration disabled, then explicitly approved production registration and return-link checks.
3. Verify one approved recipient's actual email delivery before increasing the disabled-by-default email caps. Provider acceptance alone is not inbox verification. The course also supports immediate access and a copyable return link when email is disabled.
4. Record the deployed commit, migration, configuration and production check outcomes before marking either course launched.

No production database migration, real contact submission, email send, main merge or marketing activation was performed during this preparation. The scientific review, live delivery and release decisions remain explicit; they are not inferred from passing tests.
