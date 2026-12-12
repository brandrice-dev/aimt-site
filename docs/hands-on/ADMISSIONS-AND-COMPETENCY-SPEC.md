# AIMT Hands-On Intensive — Admissions & Competency Assessment Specification (Draft)

**Status:** Draft for owner/educator review; not deployed or available to applicants.  
**Date:** December 12, 2026  
**Parent:** [Launch Blueprint](./LAUNCH-BLUEPRINT.md) / [Priority issue #194](https://github.com/brandrice-dev/aimt-site/issues/194)

## Design intent

The admissions assessment establishes **basic readiness to benefit from a supervised two-day practical intensive**, not mastery of AIMT's 12-module Head Spa Certification curriculum and not independent clinical/trichological competency. Keep it brief and fair. Do not undermine the standards of the existing full online credential.

The test **cannot grant legal scope**. An active professional license or other documented jurisdiction-specific authorization for the full practical activities remains a separate admission requirement. PA esthetics, barber, shampooing or other narrower licenses should **not** be presumed to authorize every hands-on head spa technique.

## Route rules

| Entrant | Knowledge requirement | Professional eligibility | Award after live training |
| --- | --- | --- | --- |
| AIMT Head Spa Certification graduate | Server-verified passed/completed existing AIMT final assessment; **no duplicate entrance test** | Current license/authorization verified before class | Separate practical-competency credential if and only if final live assessment passes |
| Outside practitioner, hands-on only | Pass short entrance competency assessment | Current license/authorization verified | Same practical-competency credential; **never automatically receives the full online Head Spa Certification** |
| New online + hands-on bundle | Must complete/passing existing full online Head Spa Certification **before practical date**; show clear timelines and transfer terms | Current license/authorization verified before class | Existing online certificate earned by online standards; then separate practical credential if passed |

**Technical:** Reuse the student's established AIMT account. Supabase/Stripe authorization and database evidence remain authoritative; not a JavaScript boolean from a page or a student-uploaded certificate screenshot.

## Proposed short test

**Length:** approximately 15–25 attentive minutes.  
**Coverage:** 15 items in total:
- 10 scenario-based single-answer items;
- 3 multi-select decision items that grant proportional/partial credit for substantially correct safe reasoning rather than all-or-nothing for one omitted option;
- 2 short applied client cases with tightly defined human-reviewed rubrics (or a separately validated grader if later approved).

**Knowledge threshold:** at least **80%** of available scored credit.  
**Critical-safety condition:** All explicitly tagged critical behaviors must demonstrate safe judgment; passing the numerical total alone is insufficient when a critical element is unsafe. Flag genuinely unsafe actions, **not** missing conversational flourishes or exact wording.

**Reattempt:** Provide a focused performance review with the exact concept(s) to study, then one prompt remediation/retest path. No punitive lockout, revenue-driven test fees or endlessly regenerated quizzes. An applicant who does not clear the requirements is routed to the **full online Head Spa Certification**, not booked into a practical seat without readiness.

**Security:** The public repo must contain only this blueprint; a real answer key, operational item bank and grading rubrics must be protected in the appropriate server-side source, not exposed in client JS, public files or anonymous API responses.

## Target competency domains

| Domain | Approx. emphasis | What a safe entrant should already know |
| --- | ---: | --- |
| Sanitation, client safety and limitations | 25% | Cross-contamination prevention; when not to perform or adapt a treatment; water/heat/irritant concerns; follow legitimate product requirements |
| Intake and scalp observation | 20% | Ask relevant questions, use a scope for observation only, distinguish cosmetic findings from diagnosis, identify referral needs |
| Hair/scalp foundation and adaptation | 20% | Basic scalp structures, broad patterns and hair-cycle context, non-diagnostic language, localized product/technique selection |
| Equipment and treatment-room preparation | 15% | Proper bed/basin/halo/steam preparation, temperature checks, positioning and towels |
| Full-service sequencing and pacing | 15% | Reason about Core 60 and Extended 90 reference formats, rinse/product steps, where time may safely expand |
| Communication/scope | 5% | Short, useful client explanations, comfort, pressure and scope-conscious handoff |

The proportions are target coverage, not question-level final weight. Calibrate item difficulties and avoid double-counting safety gates.

## Example competencies and question *formats* (not production test items)

**Scenario frame — observation vs. diagnosis:** A model has oily residue at the crown but visibly different texture along the hairline. A strong applicant proposes separate observations, checks client history, and adapts cleansing/pressure by region without assigning a medical diagnosis from one image.

**Scenario frame — conditional procedure:** A client reports discomfort with a product. A strong applicant pauses the exposure, checks the concern, changes/avoids the intervention, and distinguishes when professional referral or no treatment is appropriate.

**Scenario frame — timing:** Extended is not obtained by stretching every rinse and product step proportionally. A strong applicant can identify suitable expansion zones and steps bounded by product or comfort requirements.

**Scenario frame — communication:** A good answer can be concise and natural. Do not require repeatedly asking permission to carry out every ordinary step after intake and meaningful consent, while still respecting boundaries, new touch, pressure and safety transitions.

These are public examples, *not* the actual scored bank and should never leak answer order or repeat the bank verbatim.

## Assessment scoring and fairness constraints

- **One displayed question = one evaluated question.** Preserve wording and relevant material.
- For multi-select, score individual claims/choices proportionally and avoid giving a zero when most safe distinctions are correct; still handle actively unsafe selections as critical errors when truly warranted.
- Applied cases: reward observable sound decisions; do not fail for spelling, grammar, non-native English, short answers or not using a memorized script.
- Give a **single focused correction** for each meaningful omission, not a page of boilerplate feedback.
- Separate the **technical/knowledge total** from **critical safety status** and from **license verification**.
- If an evaluator thinks a case is unsafe, supply the precise quoted student decision and the relevant critical criterion for educator review; do not create an unexplained rejection.
- Log assessment version, attempted items IDs, scores, human decision, appeal/remediation, time and the exact eligible cohort.
- Do not store raw open-text answers in analytics, marketing pixels, logs or publicly accessible records.

## Final in-person practical assessment

**Practical rubric** is documented in the launch blueprint (100 points, 7 domains). Students must:
- Run one observed end-to-end live-model reference service, not just a 10-minute segment.
- Explain their service plan and any adaptation using an intake/scalp observation.
- Keep water/equipment/sanitation/positioning safe and clients comfortable.
- Demonstrate deliberate technique, coverage, transitions and steady service flow.
- Achieve proposed **80 points** and **no critical safety fail**.
- Receive private, itemized observations and a focused practice plan.

**Fairness and remediation:** A single safely correctable omission can receive an immediate focused repeat. Unsafe conduct that would risk the model must result in intervention and a separate reassessment plan. Do not present a certificate as earned when it is merely attendance.

## Admission and checkout state machine

```text
signed_out -> account_created_or_signed_in
signed_in -> eligibility_pending
  -> graduate_server_verified -> license_review
  -> outsider_short_exam -> passed -> license_review
  -> combo_online_course -> final_exam_passed -> license_review

license_review -> qualified -> cohort_selected -> seat_hold
seat_hold -> paid_and_confirmed -> prearrival -> attended -> practical_review
practical_review -> passed -> separate_hands_on_credential_issued
practical_review -> needs_refinement -> remediation/reassessment (no competency credential yet)
```

**Inventory integrity:** All three entry situations use the **same 4 seats** per cohort. A Stripe checkout session, deposit or rejected payment may not claim a permanent seat. Build transactional/atomic capacity control; use server webhooks for payment finality, expiry and cancellation. Reattempts, refunds, transfers and reschedules have auditable administrative paths.

## Student-facing prearrival packet (planned)

After eligibility and confirmed payment:
1. Arrival and accessibility instructions for ATRIUM; realistic travel/parking details and access to the third-floor training spaces; identify any mobility access limitations clearly.
2. Class hours, breaks, dress/shoe guidance, basic hygiene and applicable professional license verification.
3. What AIMT provides versus what the participant must bring; model participation responsibilities; fragrance-free alternative.
4. Link to the **actual** Core / Extended service maps and approved Module 8 reference resources only for learners with the relevant course entitlement. Outside learners receive a separately authorized concise preparation pack, **not unrestricted access to paid AIMT course files**.
5. Consent, photography and privacy options; lodging suggestions stated as suggestions, not booked travel.
6. Instructor contact and realistic arrival timing; balance/cancellation rules copied from final signed enrollment terms.

## Practical credential proposal

**Display name:** AIMT Advanced Hands-On Head Spa Training — Practical Competency.  
**Credential basis:** Named educator documented individual live-model performance against a versioned rubric.  
**Public verification:** May confirm participant name, awarded practical training and issue date once consent and verified publishing policy are approved. Do not expose examination responses, legal documents, models or personal contact information.  
**Clarifier:** The stand-alone practical credential does **not** imply completion of the full Head Spa Certification Course. Neither document is a state cosmetology license, governmental accreditation or guaranteed employment.

## Outstanding approvals

- Pennsylvania license/school classification and professional-practice scope for the live venue and visiting practitioners.
- Final item count, case rubric, 80% readiness threshold and critical gates; psychometric review, not merely copying the online final exam.
- Two-instructor practical exam feasibility.
- Non-passing candidate remediation/rescheduling/refund rules.
- Hands-on credential title and public display/verification.
- Safe platform implementation and FERPA-like privacy claims avoided unless actually legally applicable.
