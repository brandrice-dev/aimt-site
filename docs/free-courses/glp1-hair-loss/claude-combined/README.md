# Claude's Combined Version: The GLP-1 Hair Shift

**Status:** working manuscript and functional branch course preview for owner review. Not AIMT_APPROVED or released to production.
**Prepared:** combined manuscript December 1–3, 2026; four-module classroom built December 7, 2026.

## Current working course

[**Open the four-module course preview**](https://docs-glp1-course-authoring.aimt-site.pages.dev/glp1-design-preview).

The classroom now implements all four modules of the combined manuscript, including the continuous Renée consultation, the later follow-up, nine groups of authored questions and applied activities, eight optional written practices, the course close, and the Client Conversation Guide. It uses the same AIMT learner components established in Module 1. The rejected follicle-field animation remains removed.

Module navigation, voluntary completion, activity responses and practice drafts resume in the same browser when storage is available. Nothing is sent to AIMT. The course has no assessment gate or credential. The guide can be read in the course, printed / saved as PDF through the browser, or downloaded as standalone HTML.

The preview remains public by link, unlisted, noindex and limited to the authoring branch. Existing scientific review questions remain open. Lead capture, return email, production discovery and production release are not part of this classroom build.

[**IMAGE_PLAN.md**](IMAGE_PLAN.md) records the five implemented figures and concrete image recommendations. The highest-priority photo is real conditioned, ends-first detangling. Paired part artwork and the numerical trial chart remain deferred; the learning sequence has no broken image placeholders.

[**UI_AND_RELEASE_PLAN.md**](UI_AND_RELEASE_PLAN.md) records the shared components, permanent course location and remaining integration work. Delivery and verification receipts are in [PR #177](https://github.com/brandrice-dev/aimt-site/pull/177).

[COURSE_DRAFT.md](../COURSE_DRAFT.md) is GPT's synthesis. This folder holds Claude's version, written in parallel. Both follow the owner's four-module structure. The owner is comparing the two, so neither one replaces the other yet.

## What's here

| File | What it is |
|---|---|
| [COMBINED_COURSE.md](COMBINED_COURSE.md) | The full combined course: four modules, practice, the full consultation, the Final check, the Client Conversation Guide and sources S1–S34. Markers such as `[QUIZ 1 …]` and `[IMAGE 2-B …]` show where each element goes |
| [COMBINED_REVIEWER_NOTES.md](COMBINED_REVIEWER_NOTES.md) | Where each section came from (GPT or Claude), length and trims, evidence status with register and packet claim IDs, and open questions. **Section 0** lists what changed after reading GPT's synthesis, and what was kept against GPT's choices and why |
| [COURSE_ELEMENTS.md](COURSE_ELEMENTS.md) | Spec for every quiz, interactive and image: full questions, per-option feedback, alt text, photo briefs, accessibility and privacy rules, email fallbacks, time impact and owner decisions |
| [prototype/glp1-course-prototype.html](prototype/glp1-course-prototype.html) | Current self-contained four-module classroom. The exact-host Function serves this file; `_routes.json` remains unchanged |
| [prototype/glp1-client-conversation-guide.html](prototype/glp1-client-conversation-guide.html) | Standalone printable guide; the course downloads these same bytes as HTML |
| [IMAGE_PLAN.md](IMAGE_PLAN.md) | Implemented figures and prioritized photo/illustration briefs, placements, alt text and asset status |
| [prototype/glp1-module-1-prototype.html](prototype/glp1-module-1-prototype.html) | Retained Module 1 design reference; no longer the served course preview |
| [UI_AND_RELEASE_PLAN.md](UI_AND_RELEASE_PLAN.md) | Interaction design reference and course placement/integration plan |

**Earlier Claude work, kept for provenance**, under [`../source-materials/`](../source-materials/):
- `claude-planning/`:
  - the teaching plan (v1.2), with research notes and register gaps;
  - the one-page outline;
  - Lesson 1 drafts v1 and v2 (v2 is the analogy-rich version).
- `claude-full-course/`:
  - Claude's original five drafts (already preserved by GPT);
  - `CLAUDE_COURSE_FULL.md`, a read-through;
  - `CLAUDE_COURSE_REVIEWER_NOTES.md`.

The house recipe for making AIMT courses is [`docs/AIMT-Course-Recipe.md`](../../../AIMT-Course-Recipe.md).

## Main differences from COURSE_DRAFT.md

- **More depth:**
  - why growth stops early, with the fire-drill analogy the owner asked for;
  - the medical-records studies and what "association" means;
  - a distinct section on shedding versus breakage;
  - a list of signs that call for a prompt assessment;
  - a full "what you can do in the service" section;
  - a "rewrite the bad answer" practice.
- **More analogies:** fire drill, lightning and thunder, low tide and a tangled necklace. GPT keeps only lightning and thunder plus a familiar-voice line.
- **About 6,600 learner words, versus about 4,400.** Expect roughly 40 minutes, or 50 with the elements. Trim options are in the reviewer notes, section 2, and in COURSE_ELEMENTS.md, section 10.

## Rules for anyone continuing this work

- The same evidence boundaries as the rest of this folder apply:
  - no onset or recovery schedule tied to a GLP-1 medicine;
  - no diagnosis, medication advice, supplement regimen or meal plan;
  - no texture-to-nutrient rules.
- Claim IDs are recorded in the reviewer notes. Nothing here is AIMT_APPROVED until the scientific review signs off.
- The prototype is not the production page. Building the real page (a root `glp1-hair-shift.html`, `_routes.json` entries, the email gate) is a separate, owner-approved task.

