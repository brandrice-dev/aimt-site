# The GLP-1 Hair Shift — interaction design and course placement

This is the design and integration plan for the free course. Delivery receipts and verification results belong in [PR #177](https://github.com/brandrice-dev/aimt-site/pull/177). The course remains a working draft until AIMT's existing content review and release process are complete.

## Current starting point

The latest executable course work is [the Module 1 prototype](prototype/glp1-module-1-prototype.html), alongside [COMBINED_COURSE.md](COMBINED_COURSE.md) and [COURSE_ELEMENTS.md](COURSE_ELEMENTS.md). The full manuscript and interaction specifications cover four modules; the HTML currently implements Module 1 only. The separate [COURSE_DRAFT.md](../COURSE_DRAFT.md) remains available for editorial comparison.

This pass refines the existing prototype. It does not rewrite the manuscript, change the quiz questions or per-option teaching feedback, or claim that Modules 2–4 have been built.

**Working design preview:** https://docs-glp1-course-authoring.aimt-site.pages.dev/glp1-design-preview

The preview is public to someone with the link, unlisted and marked noindex. It is not a private or authenticated environment. A temporary, exact-host Pages Function serves only this prototype. Other hosts, including production, return 404. The surrounding `docs/` tree remains blocked. The preview contains fictional course material and no student records, capture form or analytics.

## The visual approach

Use the existing AIMT palette and font system: warm cream for the reading surface, charcoal for key section headers, taupe for emphasis, Outfit for learning text, Montserrat for small labels and restrained Playfair for editorial headings. These are the current design-system tokens and site patterns; the prototype supplies portable fallbacks when opened as a file.

Give the explanation, learner action and feedback distinct positions. Use one clear container per activity, enough space to read comfortably, and fine rules instead of nesting similar cards inside one another. Keep reviewer identifiers available but hidden by default.

### Knowledge checks

- One assessment frame; questions separated by spacing and a rule.
- A clear question stem, followed by full-width response rows with real, readable letter labels.
- Distinct hover, keyboard focus and selected states.
- Correct/incorrect feedback uses words and symbols as well as restrained semantic color.
- “Choose another response” is an instruction; “Show answer” is a separate action.
- A count of **questions explored**, never a passing score or credential claim. An incorrect response still counts as explored because its feedback was opened.
- No gate, attempt penalty, celebratory animation or purchase-dependent progress.

Keep the same question order and option-specific feedback from the authored specification. Later multiple-choice and choose-all activities should inherit this design while retaining their own selection behavior.

### Practice and reflection

Keep the prompt, optional response and educator feedback in a clear sequence. The learner's response stays visible and editable after feedback opens. Offer “Clear my draft” and describe saving accurately as storage in this browser, when available. A shared browser is not private to one person. Written answers are not transmitted.

Feedback can be opened without typing. These reflections support thinking; they are not an AI grading or certification system.

### Demonstrations and figures

The follicle field has three directly selectable stages, explicit play/pause controls and a still-image option. Animation never starts merely because the learner scrolls to it. Playback ends after a short demonstration; its running time is not a biological time scale. Reduced-motion preference opens the still version. State descriptions change with the image, and still frames survive resizing.

The cycle diagram separates the visual loop from readable labels. Exogen remains an overlapping release process, not a fourth fixed step. Phone layouts stack the visual and labels instead of shrinking them or requiring horizontal scrolling.

Renée's timeline uses the same information at every screen size: a horizontal sequence where space permits and a vertical sequence on phones.

### Applying this to the remaining modules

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
| Progress | The prototype saves one written response only | Add a versioned free-course state with current module and reviewed/completed steps. Explain that this first version resumes in the same browser. |
| Privacy | Current copy names the existing free tools | Update alongside the actual course collection, saving and email behavior. |

Do not promise cross-device syncing or automatic course emails until those behaviors exist and have been tested. Keep written practice responses and quiz answers out of contact records and analytics.

## Measurement

The shared public navigation loads existing first-party measurement. That does not automatically measure free-course starts or completion. The current `lead_created` event is deduplicated across a visitor and does not distinguish these course registrations reliably.

Use the course's actual contact records for registration counts. If the launch includes a course funnel, define explicit free-course start, module-completion and completion events with a course identifier, and implement the matching server taxonomy. Do not reuse paid Head Spa progress events. Report voluntary module completion accurately; it is not proof of assessed competence. Never include the learner's written response, selected answer, email or client details in event properties.

## Build and release sequence

1. **Review the interaction direction in Module 1.** Use this preview as the reusable component reference. Preserve the course's useful human voice.
2. **Build the complete classroom.** Implement the selected four-module manuscript, remaining quizzes/interactions, module navigation, honest progress/resume behavior, completion page and final Client Conversation Guide. Check that every promised resource exists.
3. **Connect capture, return and discovery.** Complete the endpoint/database/admin/privacy work above, the real return email, and the free-tools/catalog entries. The final education CTA must reflect the availability of Hair Loss & Scalp Certification at release.
4. **Prepare the public route.** Add the completed root page and the exact `/glp1-hair-shift`, `/glp1-hair-shift.html` and `/glp1-hair-shift/` allowlist entries. Keep the rest of `docs/` and paid assets protected. The inspected routes file has 91 combined rules; these three would make 94, subject to rechecking concurrent changes. Add the canonical URL and sitemap entry for the released course. Remove the temporary design-preview handler when its purpose is finished.
5. **Verify the actual branch page.** Check the complete path from entry through contact capture, return email, all modules, feedback, reload/resume, completion and guide access. Inspect desktop and phone layouts, keyboard focus, reduced motion and storage failures. Run the existing public-surface checks. Complete the standing course evidence/editorial review.
6. **Approve and release the identified version.** Apply the reviewed database migration separately, then merge the approved site change to `main` for Cloudflare deployment. Check the actual live course and contact/return flow after deployment.

The current design work completes the first implementation pass. It does not represent a finished four-module web course or authorize production publication.
