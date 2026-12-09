# AIMT License & Scope Finder — Manual Acceptance Matrix
**Status: MANUAL QA REQUIRED (NOT YET COMPLETED)**
**Prepared:** 2026-11-12
**Source-of-truth:** [Scope Finder primary source ledger](AIMT-Scope-Finder-Source-Ledger.md), `assets/js/aimt-scope-evidence.mjs`.
**Build:** `feature/head-spa-free-accelerator`, draft PR #166; release issue #165.
**Purpose:** Verify that a real visitor understands an individual's professional scope, establishment obligations and open questions **without interpreting the tool as a permission to practice**.

## Test setup

Open the branch preview at `/head-spa-scope-finder`, preferably in an incognito/clean browser profile. Use both desktop and a narrow mobile viewport; repeat keyboard-only navigation and screen-reader reading order. Do not input real names, license numbers or client records. No backend lead collection is expected. Check output after changing the state/license/work setting and after reloading a saved local plan.

## Twenty practitioner scenarios

| # | User situation | Activities / options | Must display | Must **not** do | Manual outcome |
|---:|---|---|---|---|---|
| 1 | California licensed esthetician | shampoo + scalp cleansing | shampoo outside credential; separately sourced cosmetic scalp note | imply entire head spa is allowed | UNTESTED |
| 2 | California cosmetologist | shampoo + blow-dry | limited profession-scope source notes, establishment reminder | claim active license verified | UNTESTED |
| 3 | California hairstylist | shampoo + styling + scalp massage | shampoo/styling licensed category, scalp-massage unresolved | merge hairstylist with full cosmetology | UNTESTED |
| 4 | California unlicensed beginner | shampoo | required licensed hair-service role, government citation | show green "go ahead" | UNTESTED |
| 5 | Texas unlicensed solo operator | shampoo only | documented individual-license shampoo exception; shop obligations unresolved | claim unlicensed head spa allowed | UNTESTED |
| 6 | Texas unlicensed solo operator | shampoo + scalp massage | exemption applies only to shampoo; massage requires suitable credential | generalize exception to combined service | UNTESTED |
| 7 | Texas esthetician with active in-state license | scalp cleansing + hair styling | scalp cleansing source; styling outside esthetician scope | claim mixed service authorized | UNTESTED |
| 8 | Texas Class A Barber | styling + cosmetic scalp massage | specific Class A scope sources; verify premises | treat unspecified barber as Class A | UNTESTED |
| 9 | Tennessee shampoo-only startup | shampoo | clear shampoo deregulation and shop/facility question | assert a stand-alone full-service spa needs no license | UNTESTED |
| 10 | Tennessee esthetician | scalp massage + blow-dry | scalp massage scoped; blow-dry requires a different role | confuse scalp massage with hair styling | UNTESTED |
| 11 | Tennessee master barber | blow-dry / styling | specific Master Barber credential finding | treat a generic barber technician as master | UNTESTED |
| 12 | Tennessee generic barber | hair styling | asks to confirm exact Master Barber subtype | infer generic barber credential grants all styling | UNTESTED |
| 13 | Florida registered Facial Specialist | cosmetic scalp treatment + blow-dry | scalp specialty source; hair styling outside specialty | conflate Facial Specialist with Cosmetologist | UNTESTED |
| 14 | Florida unlicensed provider | shampoo + styling | shampoo-only exemption, licensed styling limitation | call entire service exempt | UNTESTED |
| 15 | Florida registered Full Specialist | scalp massage + hair styling | scoped cosmetic massage, regulated hair styling outside specialty | equate Full Specialist with Cosmetologist | UNTESTED |
| 16 | Pennsylvania unlicensed worker | shampoo, independent location | narrow barber-supervised exception, shop/supervision caveat | say independent shampoo-only head spa is authorized | UNTESTED |
| 17 | Pennsylvania cosmetologist | shampoo + scalp massage | statutory cosmetology scope sources plus salon license | treat license as proof of premises compliance | UNTESTED |
| 18 | Pennsylvania esthetician | scalp treatment | unresolved and statutory links; board cannot issue advisory opinion | invent a precise scalp permission or prohibition | UNTESTED |
| 19 | New York cosmetologist/area renter | hair styling + shampoo | official NY scope findings; separate appearance-enhancement business and area-renter requirements | say operator license alone authorizes suite | UNTESTED |
| 20 | New York esthetician | hair styling + cosmetic scalp care | hair styling outside esthetics; scalp practice marked unresolved | infer esthetics automatically authorizes hair services | UNTESTED |

## High-priority regression: PA licensed cosmetologist is **not** a research gap

A PA cosmetologist selects all seven advertised head spa components. This exact complaint is the highest-priority user acceptance case:

| Activity | Result expected | Why |
| --- | --- | --- |
| Shampooing / cleansing hair | **Included in cosmetologist scope** | Cosmetology Act §1, PA licensure guide |
| Ordinary nonmedical cosmetic scalp cleansing / exfoliation | **Included in broad cosmetologist scope**, with technique/product limits | Cosmetology Act §1 includes cleansing, stimulating and manipulating the scalp using cosmetics and appliances |
| Cosmetic scalp massage | **Included in cosmetologist scope** | Cosmetology Act §1 |
| Cosmetic neck/shoulder (upper-body) massage | **Included in broad cosmetologist scope**, with nontherapeutic limits | Cosmetology Act §1 and §9.3 distinguishes LMT services |
| Blow-drying / styling hair | **Included in cosmetologist scope** | Cosmetology Act §1 |
| Observation-only scalp camera | **Practice-related technique / device questions to verify**, NOT an implied license restriction | The statute does not separately name cameras; no medical diagnosis or imagery-based treatment claims |
| Bed, steamer and water apparatus | **Implementation/sanitation/installation checks**, NOT missing permission for hair cleansing | Cosmetology Act §1 includes appliances; 49 Pa. Code §7.92 covers sanitation; local building and manufacturer requirements still apply |

**Headline must prioritize the positive professional scope:** “Your license category covers core cosmetic services.” Do not lead with “Some steps still need answers” when five are already included in the state’s broad license definition. Separate any **AIMT research gap** from a genuine state prohibition. A camera or equipment check does not make regular cosmetic scalp services sound illegal.

**Negative case:** A PA esthetician selecting the same scalp services must not inherit cosmetologist findings. The tool should say AIMT has not finished researching the specific esthetics scope, not that an esthetician is categorically forbidden without a primary source.

**Language check:** Never state that a research gap means “not allowed,” “probably restricted,” or “permission denied.” However, do not replace genuine primary-source restrictions in CA/TX/FL/TN with reassurance. Source-specific restrictions remain clear and traceable.

**Reviewer evidence:** record a screenshot of (a) PA cosmo all-seven results on mobile; (b) PA cosmo partial result, six supported + equipment questions; (c) PA esthetics unresearched; (d) TX no-license shampoo exemption + restricted styling. All remain UNTESTED in an actual browser until recorded.

## Additional must-pass safety and UX checks (not case count)

- All 51 states selectable. Unmapped state (e.g. Alaska) shows **Not yet researched**, with zero licensed/exempt conclusions; direct official-source guidance is not fabricated.
- **Out-of-state**, **expired**, **pending** and **no license** choices never imply practice clearance even where an activity is in a license category.
- A broad selected activity (neck/shoulder massage, equipment/steam, microscopy) stays unresolved when primary sources do not settle technique, type, medical boundary and permits.
- No source IDs point to another state's board; every non-unresolved status has a named primary source and functioning official URL.
- Choosing a different state updates specific license categories and resets invalid previous credentials. Real credential subtypes include CA Hairstylist, TX Class A Barber/Cosmetology Operator, TN Master Barber, FL Facial/Full Specialist.
- The result summary differentiates individual shampooing exceptions, restricted steps, conditional exceptions, and unknowns; **every result states that a complete head spa is not cleared**.
- The facility section does not silently equate individual credentials with a salon or area-renter business license.
- Students can **copy a detailed source-linked research report** and a separate licensing-board inquiry. Clipboard failure must provide selectable text instead of losing results.
- Tool does not collect PII, license numbers, health data or scalp images, and is not a legal advice service.
- Mobile at 375px and ~320px: no horizontal clipping, readable 12px+ body copy, accessible checkbox labels and links, focus visibility, native select access.
- Keyboard-only: every control and source link accessible; results announced; focus and tab order follow content; no hover-only explanation.
- After return/reload, browser-local plan state should be clear and editable; failure of local storage must be honestly stated.
- Any official rule superseded or inaccessible must be flagged and its previous positive/negative conclusion reverted to **unresolved** pending verification.
- Confirm NO production merged changes and NO marketing emails/scheduled reminders are created from test submissions.

## Acceptance evidence table — to be completed by an independent reviewer

| Surface | Tested device/browser | Reviewer | Date | Pass/fail | Evidence / screenshot / notes |
|---|---|---|---|---|---|
| Desktop functional walkthrough | — | — | — | NOT RUN | — |
| Mobile narrow and standard | — | — | — | NOT RUN | — |
| Keyboard + screen reader | — | — | — | NOT RUN | — |
| Official URLs + source dates | — | — | — | NOT SIGNED OFF | — |
| Activity/credential legal interpretation | — | Qualified independent reviewer required | — | NOT SIGNED OFF | — |
| Lead/consent + launch disclosure | — | — | — | NOT SIGNED OFF | — |

### Release decision

Code/automated tests alone do not establish the legal accuracy of a regulatory answer. A qualified independent reviewer must approve the state-specific interpretations, exclusion language, facility statements and source-change plan before any production promotion as a licensing guide. Owner's explicit merge/release decision is also required. A preliminary six-state tool can be published only if all source/legal, UX, privacy and owner gates have been cleared; nationwide claims require all 51 jurisdictions researched and maintained.


## Nov 13 — screenshot-reported color regression (owner observation)

The branch preview screenshot showed burgundy/maroon on both:
1. Checked **planned activity** boxes (the user was simply selecting services, not failing a licensing test).
2. **Source-confirmed professional scope** cards, their "COVERED WITHIN..." labels and citation/PA PALS links (which visually resembled warnings).

The app already had success/error token overrides in the shared CSS, but the observed branch preview did not display them reliably; old selectors and cached shared CSS continued to convey warning colors.

**Corrected design contract** (both standalone Finder and Accelerator):
- Checked activity box = **neutral charcoal and warm gray**, never red or green. Selection is not a legal determination.
- Confirmed state-source professional scope or specific individual-license exemption = AIMT green \`#3a5a3a\` and pale green \`#e8ede8\`, explicitly not proof the individual's credential is active.
- Express scope exclusion or requirement for another licensed role = AIMT red \`#7a3030\` and pale red \`#f0e8e8\`.
- Unresearched, conditionally exempt and equipment/sanitation details = neutral/warm stone, not an implicit denial.
- Board license lookup and citation links = normal charcoal interactive styling, not red restriction badges.
- Green and red use descriptive text/icons as well as color.

**Implementation:** A new and narrowly scoped \`assets/css/aimt-scope-finder-status.css\` loads **after** the shared stylesheet, with more specific selectors and cache-busted stylesheet links in both pages, so browsers cannot reuse the older cached CSS. Existing neutral inputs and links in other AIMT free tools remain unchanged.

**Actual-browser verification remains required:** In the PA cosmetologist example (shampoo, cosmetic scalp work, scalp massage), confirm selected checkboxes are charcoal, all "Covered within..." labels and source-backed cards are green, PA PALS and official sources are charcoal, and no red appears absent a genuine restricted activity. Repeat with CA Esthetician + shampoo to prove a real restriction is red. Record screenshots at desktop and 375px mobile, plus computed style inspection and force refresh in the same browser that reproduced the bug. GitHub CI's static CSS tests and Cloudflare deployment success are NOT visual verification.



## Nov 13 — Research-pathway experience for unresolved source questions

**Observed owner issue:** An all-unresolved result displayed “AIMT has not finished researching these activities” plus a row of seven zeros. It appeared to say that AIMT lacked knowledge or that the state had prohibited the activities, while providing no clear action. The user needs a usable answer even when official sources do not resolve every part of a proposed service.

**Revised acceptance contract:**
- A result with all activities unresolved must lead: **“Here’s how to confirm the rules for your service”**, not a self-critical lack-of-data or legal-warning headline.
- Explain that “head spa” is a marketing/service term; individual statutes typically regulate the underlying professional activities, credential and premises. **Do not blame a state for missing information without verified evidence**; distinguish sources available but not decisive for the selected facts from source coverage not yet established.
- The banner must **not** list “0 documented, 0 approved, 0 exempt, 7 AIMT research gaps.” Instead, identify the **number of selected steps** and link the relevant research route.
- For the six states with sourced agency records, link a **relevant official agency source**. For an unresearched state, link the verified federal directory: https://www.usa.gov/state-governments. Label it honestly as a **directory to locate the state government/licensing agency**, not as a direct state licensing board or a licensing verdict.
- Provide four sequential actions: locate current agency regulations, match individual activities to the exact credential, check facility/equipment requirements, then seek a provision/citation or qualified counsel if the board cannot interpret laws.
- The questions list should be generated from **the actual unaddressed activities**: shampoo, scalp exfoliation, scalp massage, neck/shoulder bodywork, drying/styling, camera observation and water/steam sanitation. A single selected activity produces one relevant question; seven produce seven distinct questions.
- If only some activities lack source-backed determinations, **retain supported/restricted entries and their citations**. Do not hide a genuine California esthetician shampoo restriction or Texas shampoo exemption. Group unaddressed steps as practical questions rather than repeated identical warning cards.
- The standalone tool and guided Accelerator use the **same widget**. The copied board inquiry and full report should both include the selected state's official source or directory plus the tailored questions. Keep name, license number, medical data and images out of the free planning form.
- The research-only disclaimer remains. A missing specific answer is **neither proof of permission nor evidence of prohibition**, and the product does not verify personal licensure or authorize whole-service practice.

**Automated scenarios added:** Alaska cosmetologist with seven unanswered selected steps; New York esthetician with cited state references but an unanswered scalp question; California esthetician with an explicit shampoo restriction plus one unanswered camera question; Pennsylvania cosmetologist with fully supported steps and no redundant research route. Exact copy/readability and URL behavior must still be checked in an actual browser at desktop and narrow mobile widths.

**Release gate:** This is a development-preview UX correction, not nationwide legal coverage. No production merge until the existing independent regulatory and manual-device QA gates are met.


## Nov 13 — "Your Findings" plain-English summary and glossary

**Owner observation:** The formerly prominent fallback banner began with “Here’s how to confirm the rules for your service” and statutory jargon. It did not clearly identify itself as the actual **summary of findings** or translate official law into understandable language for a student newly licensed or 10 years into practice.

**Designed and implemented in the existing shared Scope Finder widget**, used in both the standalone page and Accelerator Lesson 1:
- A neutral, clearly labeled **YOUR FINDINGS / Your results, in plain English** section appears before the detailed legal citations and research path.
- Personal context is limited to the visitor’s selected **license category and state**. The page does NOT claim to have verified their identity, active credential, facility or overall permission.
- Each category is stated in everyday language, only when relevant: **What this license type covers**, **A specific license exception**, **What needs another license**, **An exception with conditions**, **Equipment or methods to check**, and **What still needs an exact answer**.
- Source-backed positive categories use AIMT success green; express restrictions use AIMT error red; conditional exceptions, technical checks and unsupported source conclusions stay neutral. No green label is used to certify the visitor’s own license.
- With **7 unaddressed activities**, the summary remains a short, neutral finding and a **link to the official government-source route**, not a wall of zeros, not repeated warning cards, and not the claim “this state provides no information.” The full tailored questions appear in the research-path section below.
- With a mixed set of activities, positive findings and explicit restrictions both remain visible. When a real restriction exists, the **next action prioritizes reading the precise restricted step’s official source**.
- With only a specific unlicensed shampoo exemption, the suggested next action is to **check the actual workplace conditions**, not to “verify your license” when none is held.
- An accessible expandable glossary defines **scope of practice, salon/establishment license, exemption, and licensing board** in simple terms.
- Copied research report puts the same plain-English summary **before** the statute/citation details.
- Full research-only disclaimer, official evidence links, valid-license limitations and establishment rules remain.
- No new backend, analytics, lead capture, legal clearance or production release.

**Manual acceptance cases still outstanding**: PA licensed cosmetologist (5 scoped + 2 implementation checks), Alaska cosmetologist 7 unknown steps (1 neutral summary + USAGov route), TX no-license shampoo-only (specific exemption + correct workplace next step), TX no-license shampoo + styling (one green + one red, restricted-rule next step), CA esthetician shampoo (red legal exclusion), Pennsylvania nonlicensed supervised shampoo (conditional neutral), and narrow mobile width (glossary definition grid collapses). Capture 375px/mobile and desktop screenshots plus keyboard focus/expanded glossary verification.

**Automated verification**: regression tests were added to check these examples, the factual data and UI source. A passing CI run is not a substitute for interactive browser, device, or independent regulatory interpretation review.


## Nov 13 — Owner-directed final editorial cleanup and copy-email UX

**Final goal:** Finish one bounded cleanup of the already-built licensing tool; do not create a new feature system or begin another open-ended iteration.

**IMPLEMENTED in Draft PR #166 / isolated feature branch:**

- Reduced the first screen to **four legally relevant selectors**: state, exact credential, in-state license status and workplace, plus the seven proposed service steps. Removed the career-stage selector from the licensing questionnaire (stage is not a legal scope determinant) and removed the unused optional free-text question field (the tool already generates questions for the selected activities). Existing saved data schema and other Accelerator lessons remain compatible.
- Entry: one short reason to use the tool and **one full research-only legal disclaimer**. Removed repeated intro claims, redundant source-coverage banner, second post-tool disclaimer and two unrelated free-tools CTAs. Retained one coherent link to the Free Head Spa Launch Accelerator.
- Result order: **Your Results** summary first; **Email your licensing board** panel with direct **Copy email** button second; optional **How to check unanswered services** and **Official sources and detailed rules** sections in accessible expandable details below. The source citations, legal limits, facility/credential requirements and full report remain accessible, but are not repeated on initial view.
- Email: generated from state, credential, work setting and selected steps, with specific questions for rules not yet settled by the referenced sources. Does **not** claim to email or contact the regulator. Copy is user-triggered and matches the on-screen email text exactly. Button gives **in-place live status**. If clipboard is unavailable, a read-only, selectable fallback appears in the email panel itself.
- Detailed source area offers a separate **Copy full research report** action with its own live status and local fallback.
- Scrolling/focus: after **View my results**, focus and scroll to the summary heading (honoring reduced-motion preference).
- Safety: when any legally relevant selection changes, immediately hide old results and clear the previously generated email/report to prevent stale jurisdiction-specific guidance being viewed or copied. Validation errors do not create a report. Saved browser-local data remains local.
- Real restrictions retain AIMT red and cited source guidance; sourced positive scope retains AIMT green; conditional/technical/unresolved remain neutral. Unverified personal license, full-service legal clearance, and privacy constraints are unchanged.

**Automated delivery evidence:** Commit \`7019180ab93348347c8c9027d7c37309e13e77e4\` — Growth Funnel regression suite SUCCESS, Publication Candidate tests SUCCESS, Cloudflare Pages branch preview SUCCESS. Immutable preview: https://8d0894f6.aimt-site.pages.dev/head-spa-scope-finder. This supports IMPLEMENTED/TESTED/DEPLOYED, not actual graphical-interaction verification.

**Manual acceptance before publication (still UNTESTED, not silently waived):** (1) change PA Cosmetologist to TX Esthetician after generating results and confirm stale findings vanish; (2) generate an Alaska result and copy the email, checking the exact text and USAGov starting point; (3) open the emailed text preview and compare it to clipboard contents; (4) deny clipboard permission and check the selectable fallback is adjacent to the email; (5) inspect CA Esthetician shampoo restriction with the detailed sources expanded; (6) desktop/mid-mobile/320px keyboard, focus, scroll, glossary and disclosure behavior; (7) independent legal/regulatory signoff. Production remains untouched pending explicit owner approval.

## December 9 — Bounded Accelerator closeout verification

**Browser target:** PR #166 branch preview at `73fe8df2612254aa0822c44d7c8618d085982735`, https://feature-head-spa-free-accele.aimt-site.pages.dev/head-spa-accelerator-classroom. These observations describe the deployed November 19 build, not the new local release-preparation fixes. Testing used a separate cloud-browser tab, fictional QA answers and the ordinary desktop viewport; no messages or real leads were sent.

### Verified in the live preview

- Completed all five lessons and reached a populated Launch Plan with progress at 5 / 5. Reload returned to that plan with the entered answers intact.
- Pennsylvania cosmetologist with all seven activities: five covered activities and two equipment/method checks appeared. Switching to Texas esthetician hid the previous findings and email immediately. Regenerating produced supported scalp activities, the shampoo exception, a separate styling restriction and unresolved areas.
- Alaska cosmetologist with all seven activities: a neutral research gap, official USAGov route and specific inquiry questions appeared; no blanket permission or prohibition was generated.
- The licensing glossary and email preview opened normally. Copy email displayed its success status. **Exact clipboard contents are not verified:** the cloud clipboard reader returned an empty string despite that UI success; this is not recorded as a passed payload comparison.
- Service example: 60 hands-on + 15 consultation + 10 prep + 15 reset + 5 notes produced 105 minutes. Inputs of $8 products, $4 supplies, $12 overhead and $35/hour produced $85.25 modeled cost and $34.75 difference at a $120 sample price.
- Equipment selections generated the expected attachment/space checklist. The scalp exercise gave distinct correction and supported-observation feedback. The final scenario handled both no answer and a supported first decision.
- Lesson navigation moved focus to the new lesson heading. From the summary heading, Tab reached Download my plan. The plan download produced a browser download and local-generation status.
- Desktop screenshots showed the AIMT classroom shell, dark navigation, light tool panels, scoped status colors and the existing owner-approved product artwork. No application-origin console errors were captured; browser-extension metadata errors were excluded.

### Fixes prepared after the walkthrough

- Guard access to browser storage itself and retain unsaved work in the current tab after denied/quota-limited writes, with truthful save messages.
- Keep classroom and standalone tools on the same plan store; require the current scope inputs before marking that lesson complete.
- Remove obsolete blank Experience/Board question rows from exports after those inputs were removed; retain legacy nonempty values. Correct duplicated sentence punctuation in observation feedback.
- Avoid repeated copy-fallback textareas. Refresh the plan before printing and hide lessons/navigation/promotional sections from the printed plan.
- Update NY law/chart citations as documented in the source ledger, without adding activity permissions.
- Integrate the shared free-course entry for `head-spa-launch-accelerator`: synchronous token stripping immediately after charset, shared entry CSS last, hidden contact/content sections until initialization and the shared access module after the classroom runtime. The entry reuses the common capture implementation; preview domains offer a course-preview button and do not collect contacts.
- Update the browser-smoke fixture to enter through that preview button before inspecting lesson layouts. Course UI tests no longer demand static route exclusions; guarded routing and legacy-pilot redirects are verified by the common routing suite.

**Local verification:** `node --test tests/aimt-free-journey.test.mjs tests/aimt-launch-plan-store.test.mjs` passes 102 tests, including nine storage-failure/recovery regressions and shared-entry integration assertions. The existing suite checks module syntax, source consistency, activity scenarios and design safeguards. The five historical pilot-source checks also pass when run with current main's guarded `_routes.json`; that route file was used only as a temporary local dependency and is not part of this change. This is not a browser run of the modified files.

### Remaining evidence, kept separate

After the final branch integration, verify the changed files in its deployed preview, the shared signup flow, the narrow/mobile layout and print output. Current cloud-browser controls did not provide a supported per-tab viewport override; the connected Browser plugin was unavailable from this reviewing context. The existing `/tests/aimt-accelerator-browser-smoke.html?width=375` preview route returned 404, so it was not exposed or bypassed for testing. No shared viewport was changed. Native print was not invoked because that dialog blocks this cloud-browser session. Clipboard-denial behavior and exact clipboard-payload comparison remain unverified in this browser pass. Competent jurisdiction-specific acceptance of the scope interpretations and owner release approval remain the existing publication gates; the source receipt does not replace them.
