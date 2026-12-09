# AIMT Educator Remediation Workflow

**Audience:** AIMT educators operating through an authorized owner/admin account.
**Original educator-release status (December 8, 2026):** Released through [PR #180](https://github.com/brandrice-dev/aimt-site/pull/180). The production owner workspace displayed assessment evidence and private examples, saved and reloaded in-progress notes, and kept Attempt 4 authorization disabled while the session remained incomplete. A real authorization and student retake start await a genuine educator session and readiness decision; they were not exercised during release verification. This document does not itself change a student's score or unlock an attempt.

**Reviewed-result correction release (December 8, 2026): DEPLOYED through owner-approved [PR #183](https://github.com/brandrice-dev/aimt-site/pull/183).** Local scorer, endpoint, PostgreSQL-engine and desktop/phone browser checks passed. The production migration, private grants/RLS and exact RPC definitions were verified, followed by a read-only authenticated owner UI check. No genuine check-in completion, correction preview/approval or certificate issuance was performed for verification. [Delivery #179](https://github.com/brandrice-dev/aimt-site/issues/179) holds the receipts, newest follow-up observations and remaining limits.

## Purpose and authority

After an unsuccessful third final assessment, identify the actual learning gap, teach it, document the student's independent understanding and decide whether to authorize a fourth assessment. Certification remains pending during this process.

First check a credible scoring or question concern using the procedure below. A new grading policy does not itself change an older result, and a genuine assessment defect should be reviewed before prescribing another examination.

The [Certification & Assessment Standard](../course-audit/00-aimt-certification-assessment-standard.md) governs the competency requirements, remediation ladder, appeals and feedback boundaries (§§3–5, 8–12, 15). The [Admin MVP specification](AIMT-ADMIN-MVP-SPEC.md) governs staff authorization, audit records and narrow educator access (§§5–6, 10, 15). The [Module 12 implementation authority](../course-audit/modules/module-12.md) describes the assessment and server-controlled attempt state.

## 1. Open the correct record

In **Admin → Students**, open the student, then **Educator workspace → Open educator review** for the relevant request. The protected workspace is limited to owner/admin accounts; a support account cannot read these detailed responses or authorize reassessment.

Confirm the student, course, request and latest finalized attempt. Attempt-four authorization must belong to the current unsuccessful third attempt for that student and course. A request from an earlier attempt or another course is not interchangeable.

## 2. Separate recorded evidence from interpretation

Review the component scores, selected questions/cases, exact stored responses and official criteria. Compare attempts to find a repeated competency gap, while checking whether the prompts and response format made the requirement clear.

| Evidence shown | How to use it |
|---|---|
| Submitted answer or transcript | Quote it accurately in the review. An omitted action means it was not demonstrated in that response; it does not prove deliberate refusal or lack of knowledge. |
| Deterministic answer comparison | Identify which selections or classifications differ from the official key. Keep the original scoring rule visible. |
| Saved criterion scores, reasons and evidence | Use the actual saved evaluation; distinguish the evaluator's judgment from the student's words. |
| Grading-record integrity warning | The saved answer or installed rubric does not match its recorded fingerprint. Withheld details need investigation; do not treat them as a learner error or reconstruct a grade. |
| Legacy aggregate score without criterion detail | The workspace states that no detailed grading record was saved. Do not invent a missing explanation or present a present-day interpretation as the historical evaluator's reasoning. |
| Suspected flawed question, scoring misunderstanding or technical issue | Record the concern for assessment review. A review may correct a demonstrated defect; it does not waive an unmet competency. |

A high overall score does not override a component minimum. Conversely, an ordinary missed detail is not automatically an unsafe decision or a failed critical domain.

### Review a suspected assessment defect before prescribing a retake

1. **Identify the record.** Preserve the submitted response, attempt and item IDs, stored assessment/bank/rubric version, original scores and critical-domain results. Review against that version; do not substitute today's prompt or reconstruct missing historical grader reasons.
2. **Name the issue.** Separate a missing required decision from equivalent wording, a prompt that did not disclose what was being assessed, a condition already given in the scenario, an incorrect scoring rule or a technical failure. Cite the specific criterion and response evidence. Avoid guessing intent from an omission.
3. **Compare consistently.** Recalculate objective scoring where possible and map written evidence to the approved criteria. Label a calculation under a later policy as a comparison, not an official new result. Apply the same correction rationale to materially equivalent cases; a desired pass outcome is not a rationale.
4. **Record the decision.** An authorized owner review must identify the defect, original and proposed results, all five gate outcomes, applicable policy, reviewer/date and grounds for approving or declining a correction. Preserve the original attempt alongside any approved correction/addendum. The current educator notes and authorization buttons do not change grades; do not mark a correction complete until it has an authoritative recorded outcome.
5. **Choose the next step from the remaining evidence.** If an approved correction demonstrates every certification requirement from the existing work, a fourth attempt is unnecessary. If genuine gaps remain, teach and check those gaps, then follow the existing session/readiness/authorization steps for a fresh comprehensive Attempt 4. Do not replace those steps with an automatic pass or automatic fifth attempt.

Keep internal evidence, exact keys and examples in the protected educator record. `certification_review_requests.resolution_notes` is readable by the learner through its own-row access policy; use only a learner-appropriate explanation there. Tell the learner a result is under review until the outcome is actually recorded, without promising a pass or a retake in advance.

**V2 status (December 8, 2026):** The owner authorized versioned partial credit and focused prompt/rubric corrections; V2 was owner-approved and released through [PR #182](https://github.com/brandrice-dev/aimt-site/pull/182), with deployment and private-reference receipts in [issue #179](https://github.com/brandrice-dev/aimt-site/issues/179). The [traceability addendum](../course-audit/modules/module-12-content-traceability.md#december-8-2026--v2-scoring-and-wording-addendum) explains the policy. Earlier attempts retain V1 interpretation. Private reference examples must match the attempt's actual version; an existing example does not automatically become a reviewed V2 example.

### December 8, 2026 — approving a reviewed scoring correction

This implements the assessment-review route in Standard §9. Its fixed policy, `headspa-v1-partial-credit-review-v1`, applies the approved deterministic partial-credit calculation to eligible original V1 submissions. It preserves the original written and interview contributions; later V2 prompts/rubrics and new practice answers cannot supply points. An educator cannot enter an arbitrary score or waive a failed requirement.

The owner/admin sequence is:

1. Open **Admin → Students → the student → Educator workspace → Open educator review**. Confirm the exact course, request and original attempt; inspect the stored answers and the identified scoring concern.
2. Complete an actual educator check-in and record its date, independent demonstration, remaining gaps, teaching and review plan. A phone check-in may support this scoring review. Choose **Ready to approve a reviewed scoring correction**, then **Save educator notes**. Saving notes alone changes no result.
3. Choose **Preview reviewed result**. Review the fixed policy, original/corrected comparison and every gate: Knowledge at least 75%, Applied Cases at least 75%, Interview at least 80%, weighted overall at least 80%, and all critical domains cleared. The server must produce a passing preview before approval is available; unsupported, inconsistent or stale records require investigation.
4. Enter the specific reason for the correction, then choose **Approve reviewed result** and confirm the student and attempt. The server rechecks the saved review, original evidence, policy and preview before atomically recording the decision. Changed notes or evidence require a fresh preview; do not assume a failed or stale approval succeeded.
5. Confirm the recorded reviewed outcome, then use the existing **Issue Certificate** action separately when ordinary eligibility checks permit. A corrected existing result that meets all requirements needs no Attempt 4. Approval does not itself issue a certificate or send a student email.

The private correction ledger retains the original snapshot, reviewer, date, reason, policy and computed result. The canonical result summary is amended while original V1 answers, per-case scores and version identity remain intact. The learner and broader audit views receive only safe provenance; never place private snapshots, answer keys or educator evidence in learner-readable resolution notes or public records.

If the fixed correction cannot establish every requirement, address the actual remaining gaps. The ordinary Attempt 4 route below still requires the live-video remediation session specified in Standard §8, documented readiness and separate authorization. A phone scoring-review check-in must not be represented as that live-video session. Neither route permits an automatic fifth attempt or adds exam points for successful practice.

Suggested explanation while review is pending: “We are checking whether the recorded scoring fairly reflects your submitted work. We will review the specific concerns together. If the approved correction shows that every requirement was already met, another full assessment will not be needed; otherwise, I will explain the remaining competency and next step.”

**Release receipt:** [PR #183](https://github.com/brandrice-dev/aimt-site/pull/183) merged as `19b2ea0f3d637c695a4cd1f51b9c723f16d9c047` from approved head `1673227bd51f422b1917c69626a507bd68bc9bc1`; tree `5c468e396a6cdfd0de91fcc6218b3fa3e079cc53` matches the reviewed candidate. [Cloudflare check 147862567732](https://github.com/brandrice-dev/aimt-site/runs/147862567732) succeeded at 22:18:52 UTC (5:18:52 p.m. Eastern), deployment `672e2e71-77e3-42bc-ab0a-0396a8547acf`. The repository SQL `20261208205035_certification_result_correction.sql` was applied before Functions release; Supabase recorded it as migration version `20261208221703`, name `certification_result_correction`. Live checks confirmed the private ledger's RLS/grants, service-only RPC access and exact approved function definitions.

**Authenticated observation at release:** After secure sign-in, the owner opened an existing educator review in [production Admin](https://aimtrichology.com/admin). The new **Ready to approve a reviewed scoring correction** option, correction panel and phone-versus-live-video guidance were visible. The completed-check-in box remained unchecked, the decision remained **Review in progress**, and all four saved note fields were intact. **Preview reviewed result** and **Authorize attempt four** were both disabled. Original attempt scores and **Not issued** certificate status remained visible. This was read-only: no notes were saved, check-in marked completed, correction previewed/approved, retake authorized, certificate issued or student email sent. Checked assessment, educator-note and request hashes remained unchanged; no correction ledger row or attempt provenance marker was created. New provider spend was $0. The completed-review-to-approval/issuance path remains unexercised on a genuine record; issue #179 records subsequent verification.

## 3. Use staff examples appropriately

Exact answer comparisons, rubrics and examples are staff references. They support consistent teaching and review; they are not a student answer sheet.

If an example is missing, the workspace says **No educator example installed**. Do not treat that absence as a new requirement or improvise an official answer. An owner/admin can use **Install private educator reference examples** to select the approved private file, preview every entry, confirm review against the approved rubrics and choose **Install reviewed examples**.

Keep learner responses, notes and exact examples out of public repository files, public issues, analytics and shared screenshots. Explain the underlying competency to the learner and use a different practice scenario to check understanding.

## 4. Conduct the educator session

Schedule and conduct the required live-video session manually. Ask the learner to explain their reasoning before supplying corrections. Determine whether the issue is knowledge, application, incomplete communication, a misunderstood instruction or a technical problem.

Teach the relevant concept and direct the learner to the specific lesson sections. Then ask for an independent demonstration using a fresh situation. Record what the learner actually explains or does, what remains unclear and the agreed review plan. Attendance or agreement with the educator is not evidence of competency.

## 5. Save notes and decide readiness

Complete the structured record:

- **Educator session completed** and the actual session date/time.
- **What the student demonstrated independently.**
- **Remaining gaps or uncertainties.**
- **Teaching and clarification provided.**
- **Review completed and next steps.**
- Decision: **Review in progress**, **More review or practice needed**, or **Ready for a fourth assessment**.

Choose **Save educator notes**, then confirm the saved record. Saving notes—even with a ready decision—does **not** authorize an attempt.

If preparation is incomplete, keep the appropriate non-ready decision and give the learner a concrete next step. Do not mark a session completed or readiness demonstrated before it occurs.

## 6. Authorize the reassessment separately

Once the completed session, independent demonstration, teaching and review plan are saved and support readiness, choose **Authorize attempt four** and confirm the specific student/request.

The server rechecks the current attempt and saved review. If another staff member changed the record, reload and reconcile the change; do not overwrite their notes or assume authorization succeeded. Confirm the resulting authorized state. Authorized notes become read-only, so review them before confirming.

This control does not send an email. Tell the learner that authorization is complete only after the saved state confirms it. Their Module 12 screen should then offer the fourth-assessment start action.

Attempt 4 is a **fresh, comprehensive assessment** with the unchanged requirements:

| Requirement | Minimum |
|---|---:|
| Knowledge & Retention | 75% |
| Applied Practitioner Cases | 75% |
| Practitioner Exit Interview | 80% |
| Overall weighted score | 80% |
| Critical competency domains | All cleared |

All requirements apply independently. Educator authorization permits reassessment; it does not award certification. If Attempt 4 is unsuccessful, the next step is **Individual AIMT Review**, with no automatic fifth attempt.

## Student communication example

Adapt the bracketed information to the actual evidence:

> Your assessment shows that [competency] needs more work before certification. We will review that together and identify what you need to demonstrate more clearly. The next step is an educator session, followed by a specific review plan. Once you have demonstrated readiness, I can authorize a fourth full assessment. The certification requirements stay the same. For now, review [module/section] and be ready to explain how you would apply it in a new situation.

Avoid promising a pass, attributing intent to an omitted answer, or sending the exact exam answer for memorization. Send a separate confirmation after authorization is actually recorded.


## Release verification and recovery

Delivery record: [issue #179](https://github.com/brandrice-dev/aimt-site/issues/179) and [PR #180](https://github.com/brandrice-dev/aimt-site/pull/180). The authorized release merged as `7554826af657f16d5c1cc90d1d759c9b1989dc8d`; its tree `347a4b4b54541c292064909ae4f737630e06c239` exactly matches reviewed candidate `42490f514b462d64d33017b36af83d0e18aa07da`.

Both additive migrations were applied and verified in production before the updated Functions were released:

1. `20261208160143_educator_review_workspace.sql` — private reviews/references, readiness and authorization transactions.
2. `20261208160203_certification_case_evidence.sql` — private case evidence and per-case draft/evaluation transactions.

Production role/grant checks confirmed the private storage boundary. [Cloudflare check 147643572828](https://github.com/brandrice-dev/aimt-site/runs/147643572828) reported success for the exact merge at 17:01:40 UTC (12:01:40 p.m. Eastern); deployment ID `836c7e2e-08ed-4c02-adff-d797ef692fb8`. The owner workspace at [the production admin page](https://aimtrichology.com/admin) displayed exact responses, matching rubrics, installed examples and the legacy-detail warning. Useful in-progress notes were saved and reloaded with all four text fields matching. The session-completed flag stayed false, and Attempt 4 authorization stayed disabled.

Nineteen private reference examples were installed through the existing protected import RPC, with provenance explicitly recording AI review under delegated owner approval. Answer text was unchanged, and the import produced a metadata-only audit record. This verifies the import transaction and displayed examples; it does not claim that the browser file-picker import path was exercised end to end.

The owner authorized one live synthetic calibration, capped at $0.50 for the run and $0.50 total. [Run 48112765123](https://github.com/brandrice-dev/aimt-site/actions/runs/48112765123) passed all three complete/incomplete/unsafe fixtures through the exact reviewed grader: three provider calls, zero retries, $0.029458 estimated from reported usage (not an invoice). The single-run authorization is consumed; no repeat run is authorized. This is bounded synthetic evidence, not a validation of every examination item or a retrospective regrade.

No real retake was authorized or started, no session was marked complete, and no grade or student email was changed or sent. Historical assessment hashes remained unchanged. Complete the genuine educator session and record readiness before separately authorizing Attempt 4; the resulting real student start remains an unexercised production path. Never use an actual learner's record as disposable test data. For any future environment, apply the migrations and verify grants before releasing Functions.

If application rollback is needed, restore the prior application revision and preserve the private tables/evidence. Do not drop accumulated records, change historical grades or broaden student grants. Missing new RPCs make the updated submission path fail closed; therefore the migration must precede the Function release. Local PostgreSQL-engine tests prove transaction and role behavior in the test fixture, not the production Supabase environment or multi-connection timing.
