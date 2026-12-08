# AIMT Educator Remediation Workflow

**Audience:** AIMT educators operating through an authorized owner/admin account.
**Status (December 8, 2026):** Candidate implementation and release verification pending. The workspace, private storage, reference import and authorization controls described here must be deployed and verified before being treated as available in production. This document does not authorize a deployment, change a student's score or unlock an attempt.

## Purpose and authority

After an unsuccessful third final assessment, identify the actual learning gap, teach it, document the student's independent understanding and decide whether to authorize a fourth assessment. Certification remains pending during this process.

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


## Release and recovery for this candidate

Delivery record: [issue #179](https://github.com/brandrice-dev/aimt-site/issues/179), with exact commit and test receipts in the linked implementation PR.

Before releasing the updated Functions, apply and read back both additive migrations in the intended environment:

1. `20261208160143_educator_review_workspace.sql` — private reviews/references, readiness and authorization transactions.
2. `20261208160203_certification_case_evidence.sql` — private case evidence and per-case draft/evaluation transactions.

Verify that student/anonymous roles cannot read the new tables or execute their RPCs, and that the service role has only the intended grants. Deploy the reviewed commit only with the established release authorization. Import the owner-reviewed private reference JSON through the educator workspace; public source files do not supply these examples. Validate the save/reload, separate authorization and student next-action flow in the target environment. Never use an actual learner's record as a disposable test or mark a session completed before it occurs.

No paid model calls were authorized for this build. Before treating the changed evaluator prompt/schema as semantically validated, obtain a bounded live-model evaluation authorization and test representative complete, incomplete and unsafe answers. Synthetic tests do not establish live grading accuracy.

If application rollback is needed, restore the prior application revision and preserve the private tables/evidence. Do not drop accumulated records, change historical grades or broaden student grants. Missing new RPCs make the updated submission path fail closed; therefore the migration must precede the Function release. Local PostgreSQL-engine tests prove transaction and role behavior in the test fixture, not the production Supabase environment or multi-connection timing.
