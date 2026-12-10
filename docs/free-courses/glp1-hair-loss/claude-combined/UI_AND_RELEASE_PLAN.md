# The GLP-1 Hair Shift — interaction design and course placement

This is the design and integration plan for the free course. Delivery receipts and verification results belong in [PR #177](https://github.com/brandrice-dev/aimt-site/pull/177). The course remains a working draft until AIMT's existing content review and release process are complete. [IMAGE_PLAN.md](IMAGE_PLAN.md) records implemented figures and recommended imagery.

## Current starting point

The latest executable course is [the four-module classroom](prototype/glp1-course-prototype.html), alongside [COMBINED_COURSE.md](COMBINED_COURSE.md) and [COURSE_ELEMENTS.md](COURSE_ELEMENTS.md). All four modules, the full consultation, later follow-up, authored knowledge checks and applied activities, optional reflections, course close and printable/downloadable guide are implemented. The [original Module 1 prototype](prototype/glp1-module-1-prototype.html) remains a design reference, not the served page.

The classroom preserves the manuscript and authored answer feedback. Sorting and clue matching use keyboard-accessible choice buttons with one situation at a time; choose-all exercises have an explicit check step. No quiz blocks navigation. Nine activity groups contain 38 questions/statements; eight optional reflections retain editable drafts. Course completion is voluntary progress, not assessed competence.

The versioned `aimt-glp1-course-v1` state stores current view, marked-complete modules, draft text, feedback reveals, selected responses and activity positions in this browser. Storage reads/writes are guarded; unavailable storage leaves an in-memory session usable. The existing `glp1-proto-p1` draft migrates only when no new course record exists. Nothing is transmitted. The guide is available as a course view, browser print/save-as-PDF and a real standalone HTML download.

**Working design preview:** https://docs-glp1-course-authoring.aimt-site.pages.dev/glp1-design-preview

The preview is public to someone with the link, unlisted and marked noindex. It is not a private or authenticated environment. A temporary, exact-host Pages Function serves only the complete classroom prototype. Other hosts, including production, return 404. The surrounding `docs/` tree remains blocked. The preview contains fictional course material and no student records, capture form or analytics.

## The governing course design

The free course inherits the **learner interface**, not a reinterpretation of the public marketing pages. The earlier custom header, oversized serif headings, quiz frame and dark-theme controls were rejected. Do not use them as a template.

The component reference is `headspa-mastery.html` at main commit `7a7faf747a0ad752b3e6add8acb1199b57ff5ae4`, together with `assets/css/aimt-design-system.css` and the **Course foundation consistency** and **AIMT Callout System** decisions in `docs/course-audit/00-global-decisions.md`. The actual private learner snapshot pinned in `scripts/_lib/private-course-snapshot.mjs` uses the same stylesheet. This reference is newer than `course-audit-build`; historical freeze notes and stale font descriptions do not override the shipped interface. Main was rechecked before the four-module build and remains at this reference commit.

| Foundation | Reuse from the course |
|---|---|
| Lesson shell | `.lesson-nav`, `.lesson-wrap`: 56px sticky light navigation, warm ivory page, 680px total container including its padding; existing desktop and phone insets |
| Module opener | `.mod-opener` / `.mo-*`: contained near-black card, 16px corners, Montserrat 700 uppercase title, Playfair italic tagline, divided module contents list |
| Teaching hierarchy | `.sec-eyebrow`: SF Mono; `.sec-title`: Montserrat 600, maximum 34ch; `.body-text`: Outfit 300, .94rem/1.84, maximum 66ch |
| Reference figure | `.diagram-wrap` / `.diagram-label`; `.info-card` for reference panels. The supplied hair-cycle illustration uses the full figure width and the shared media radius. |
| Teaching callout | `.key-point` / `.kp-*`, using the current AIMT orbital mark and neutral surface for ordinary instruction |
| Ungraded multiple choice | `.break-quiz`, `.bq-options`, `.bq-opt`, `.bq-tag`, `.bq-feedback`; the Module 5 selected-answer pattern |
| Written practice | `.script-build`, `.sb-label`, `.sb-input`, `.sb-btn`, with the existing `.practice-feedback` reveal and `.script-card` for a spoken example |
| Module transition | `.lesson-complete` / `.lc-*` geometry, with honest next-module availability and no claim that the learner earned a credential |

Keep Playfair in the course's established editorial/script roles; it is not the general heading font. Keep eyebrows in SF Mono. The lesson surface is fixed warm ivory; there is no course theme switcher. Use the approved semantic colors only for their actual meanings, and show that meaning in words. Keep ordinary prose open, reviewer identifiers hidden by default, and design-review tools at the end of the preview. Paid Cadence assessment, voice, authentication and certification controls are not part of this free-course implementation.

### Knowledge checks

- Open question groups using the approved `.bq-*` component, separated by the course's spacing and hairlines; no bespoke dark-header quiz frame.
- A clear question stem in the teaching-text hierarchy, followed by full-width `.bq-opt` buttons. Do not add a new answer-badge system.
- Distinct hover, keyboard focus and selected states.
- Only the selected answer gains `.correct` or `.wrong`, with the written `.bq-tag` state. Explanations use the existing charcoal `.bq-feedback` treatment. Meaning never depends on color alone.
- “Choose another response” is an instruction; “Show answer” is a separate action.
- A count of **questions explored**, never a passing score or credential claim. An incorrect response still counts as explored because its feedback was opened.
- No gate, attempt penalty, celebratory animation or purchase-dependent progress.

Keep the same question order and option-specific feedback from the authored specification. Later multiple-choice and choose-all activities should inherit the approved course components while retaining their own selection behavior. The Module 5 behavior is the relevant precedent: choosing an incorrect response does not automatically reveal an unchosen correct option.

### Practice and reflection

Keep the prompt, optional response and educator feedback in a clear sequence. The learner's response stays visible and editable after feedback opens. Offer “Clear my draft” and describe saving accurately as storage in this browser, when available. A shared browser is not private to one person. Written answers are not transmitted.

Feedback can be opened without typing. These reflections support thinking; they are not an AI grading or certification system.

### Figures

The follicle-field animation has been removed after design review. Its canvas, playback controls, legend and still-image version are not part of the course. Keep the explanation moving directly from the lightning-and-thunder analogy into Renée’s timeline. The cycle diagram, timeline, written practice and knowledge check provide the learning sequence; do not rebuild the removed demo from an older specification.

The hair-cycle figure uses the owner-supplied `Exogen follicle anatomy correction(1).png` unchanged at `/assets/images/education/glp1-hair-life-cycle.png` (1448 × 1086 pixels). Show the complete image at the available figure width, preserve its aspect ratio and provide a full-size link for phone readers. Descriptive alt text includes the printed phase labels and ranges. The caption keeps the ranges approximate and explains that exogen can overlap with new growth. The former SVG loop, separate phase key, outer-arc caption and earlier JPG are superseded.

Renée's timeline uses a vertical sequence within the course's established reading width, with the same information at every screen size.

### Shared patterns implemented in Modules 2–4

| Authored activity | Use the same visual language this way |
|---|---|
| Evidence and case-file sorts | One statement at a time or a compact statement list; labelled destination buttons; clear placed state; feedback below. Tap and keyboard alternatives remain available. |
| Clue → question | Observation on the left or first on mobile, response choices next, explanation after selection. |
| Choose your response | Give Renée's line the conversation treatment, then use the assessment answer rows and feedback pattern. |
| Spot the problems | Keep the client reply readable; selected phrases gain an explicit marker and an accompanying explanation. |
| Photo comparison | Two consistently labelled views. Keep the side-by-side alternative if a slider is included. |

Do not build a separate visual style for each interaction. Do not add more interactions to compensate for weak hierarchy. The existing full-course specification already contains substantial practice; measure attentive completion time before advertising a duration.

## Where the course should live

**Recommended permanent URL: `https://aimtrichology.com/glp1-hair-shift`.**

Build one root page, `glp1-hair-shift.html`, with four module views and a clear return/resume path. Keep the course on AIMT's existing Cloudflare Pages site and flat HTML architecture. It does not need a second platform, a new repository, or an external LMS.

### Discovery

1. Add a **Free Courses** section to the existing `/free-tools` hub. Broaden that page's introduction and metadata so it describes AIMT practitioner education, not only head spa tools.
2. Add a clearly labelled free-course card or section to `/courses`, distinct from paid certifications.
3. Reuse the site's existing paths to those two destinations. Add campaign links directly to the course URL when the course is released.

The existing student dashboard is built around paid Head Spa entitlements and twelve course units. The free course should not be inserted into that paid model merely to make a card appear. A normal free-resource link is sufficient for initial dashboard discovery; account-based cross-device progress is a separate product decision.

## How people enter and return

**Recommended first release:** the existing first-name/email capture pattern, a separate optional marketing choice, immediate access to the course, browser-based progress and a genuine email containing the return link.

This is contact capture for free education, not paid entitlement verification. Reuse the existing pattern without changing Head Spa authentication, payments or paid-course access.

| Requirement | Current repository behavior | Work needed for this course |
|---|---|---|
| Capture | `assets/js/aimt-free-tool-capture.mjs` posts to `/api/free-tools/submit` | Add a distinct GLP-1 identifier and course-appropriate labels. |
| Accepted course identifier | The endpoint and `free_tool_leads.tool` database constraint accept only `service-cost` and `first-service-blueprint` | Extend both together with a reviewed migration that preserves existing rows. The database change must be applied separately. |
| Lead management | Admin labels name the two existing tools | Add the course label and verify the stored record appears correctly. |
| Return email | The current free-tools endpoint does not send one | Implement and test the actual email before promising delivery. Keep access/return email distinct from optional marketing. |
| Progress | Implemented versioned state for current module, voluntary completion, practice and responses | Verify release behavior and retain honest same-browser wording; cross-device syncing remains outside this version. |
| Privacy | Current copy names the existing free tools | Update alongside the actual course collection, saving and email behavior. |

Do not promise cross-device syncing or automatic course emails until those behaviors exist and have been tested. Keep written practice responses and quiz answers out of contact records and analytics.

## Measurement

The shared public navigation loads existing first-party measurement. That does not automatically measure free-course starts or completion. The current `lead_created` event is deduplicated across a visitor and does not distinguish these course registrations reliably.

Use the course's actual contact records for registration counts. If the launch includes a course funnel, define explicit free-course start, module-completion and completion events with a course identifier, and implement the matching server taxonomy. Do not reuse paid Head Spa progress events. Report voluntary module completion accurately; it is not proof of assessed competence. Never include the learner's written response, selected answer, email or client details in event properties.

## Build and release sequence

1. **Review the course-aligned Module 1 implementation.** The current approved learner components above govern later work; the prototype demonstrates their application to this free course. Preserve the course's useful human voice.
2. **Review the complete classroom (implemented).** Inspect the four modules, authored quizzes/interactions, navigation, browser progress/resume, course close and Client Conversation Guide. The guide download is HTML; printing can save a PDF. Review the visual recommendations in IMAGE_PLAN.md before final asset production.
3. **Connect capture, return and discovery.** Complete the endpoint/database/admin/privacy work above, the real return email, and the free-tools/catalog entries. The final education CTA must reflect the availability of Hair Loss & Scalp Certification at release.
4. **Prepare the public route.** Add the completed root page and the exact `/glp1-hair-shift`, `/glp1-hair-shift.html` and `/glp1-hair-shift/` allowlist entries. Keep the rest of `docs/` and paid assets protected. The inspected routes file has 91 combined rules; these three would make 94, subject to rechecking concurrent changes. Add the canonical URL and sitemap entry for the released course. Remove the temporary design-preview handler when its purpose is finished.
5. **Verify the actual branch page.** Check the complete path from entry through contact capture, return email, all modules, feedback, reload/resume, completion and guide access. Inspect desktop and phone layouts, keyboard focus, reduced motion and storage failures. Run the existing public-surface checks. Complete the standing course evidence/editorial review.
6. **Approve and release the identified version.** Apply the reviewed database migration separately, then merge the approved site change to `main` for Cloudflare deployment. Check the actual live course and contact/return flow after deployment.

The four-module classroom is implemented as a working branch preview. Its scientific review, capture/return/discovery integration and owner-approved production release remain separate gates. See PR #177 for actual verification receipts.
