# The GLP-1 Hair Shift: Quizzes, Interactives and Images

*This spec goes with `COMBINED_COURSE.md`. Each element below has a matching marker in the course, such as `[QUIZ 1 …]` or `[IMAGE 2-B …]`. Prepared December 2, 2026. Not AIMT_APPROVED.*

**Current UI reference:** use the actual learner-course components documented in [UI_AND_RELEASE_PLAN.md](UI_AND_RELEASE_PLAN.md) and applied in the [course-aligned Module 1 prototype](prototype/glp1-module-1-prototype.html). The public-site palette alone is not the course design system. The earlier custom header, quiz frame and dark-theme controls are superseded. The authored question/answer/feedback content below is unchanged. Later-module interactions are still specifications, not implemented web pages.

**How to read this:**
- **Sections 1–3** cover the inventory, the rules and the reusable parts.
- **Sections 4–8** take each module in order, with every question, answer and feedback line written out.
- **Section 9** covers the course-level images.
- **Section 10** covers time and what to cut.
- **Section 11** lists the owner decisions, each with a default already chosen.

---

## 1. Inventory

| ID | Type | Where | What it does | Build | Priority |
|---|---|---|---|---|---|
| **Pause & reveal** | Interactive (reused) | Every "Pause before the feedback" and "Pause and answer" block | Learner writes a response, then reveals the feedback | Small | Must |
| **Glossary** | Interactive (reused) | First use of each term | Tap a term to see a one-line definition | Small | Should |
| IMAGE 1-A | Diagram (SVG) | 1.1 | The hair cycle, with exogen shown overlapping | Small | Must |
| INTERACTIVE 1-A | Animation | End of 1.3 | **Follicle field:** independent schedules, the fire drill, then the delay | Medium | Should |
| IMAGE 1-B | Diagram (SVG) | End of 1.3 | Renée's timeline, with the gap marked | Small | Must |
| QUIZ 1 | 3 multiple choice | Before the Module 1 bridge | Delay, the 50–100 rule, distribution | Small | Must |
| IMAGE 2-A | Chart (SVG) | After the label table | "Out of 100 people" dot arrays, one panel per trial program | Small | Should (waits on label ingest) |
| INTERACTIVE 2-B | Sort | End of 2.1 | **What the studies show / don't show** | Small | Must |
| IMAGE 2-B | Diagram (SVG) | After the 4-step pathway | Solid arrows for established links, dashed for proposed | Small | Must |
| QUIZ 2 | 2 multiple choice (plus the sort) | Before the Module 2 bridge | Best reply; the least-settled link | Small | Must |
| IMAGE 3-A | Illustration | 3.1 | A whole shed strand next to a broken piece | Small | Must |
| INTERACTIVE 3-A | Match | End of 3.2 | **Clue → question** | Small | Should |
| IMAGE 3-B | Photo | 3.4 | Flat-lay of everyday foods | Photo shoot | Should |
| QUIZ 3 | 3 items (one is choose-all) | Before the Module 3 bridge | Roughness, prompt-assessment signs, biotin | Small | Must |
| INTERACTIVE 4-A | Sort | 4.1, before the three-column table | **Renée's file:** sort nine cards into three columns | Small | Must |
| IMAGE 4-A | Photo | 4.3 | Hands detangling ends-first, in sections | Photo shoot | Must |
| INTERACTIVE 4-B | Choose a response | 4.4, before the full dialogue | Three moments from the consultation, with feedback | Medium | Must |
| IMAGE 4-B | Diagram | 4.5 | "Same spot, same light": consistent photo setup | Small | Should |
| INTERACTIVE 4-C | Tap to highlight | Part A of the Module 4 practice | **Spot the three problems** in the bad answer | Small | Should |
| INTERACTIVE F-A | Compare | Final check | Two illustrated part photos, same setup, side by side or as a slider | Small | Should |
| COURSE CHECK | 6 multiple choice | Before "What you can do now" | New scenarios drawing on all four modules | Small | Should (first to cut) |
| Course images | Photo/graphic | Course card, 4 module thumbnails, share card | Catalog and link previews | Photo shoot | Must before launch |

**In total:** 9 images (4 diagrams, 1 chart, 2 illustrations and 2 photos), 7 interactives plus 2 reused components, and 4 quizzes of 2–6 items each. The course images in section 9 are extra.

---

## 2. Rules for every element

**Learning**
- Every element teaches something already in the course, and none adds a new claim. One exception is flagged: the club-root detail in IMAGE 3-A.
- Quizzes follow the spirit of `docs/course-audit/00-aimt-certification-assessment-standard.md`:
  - each question has at least two plausible answers;
  - there are no joke options or trick wording;
  - questions ask for the best next action, not trivia.
- Every option has its own feedback, including the correct one, so the learner sees why, not just "Correct!"
- Wrong answers are mostly the real mistakes a well-meaning stylist makes: naming a cause, giving medication or supplement advice, dismissing the client, inventing a timeline, or treating texture as a nutrient test. The quiz is teaching the boundaries without lecturing about them.
- This is not a certification. No pass mark, no score that gates anything (default; see section 11), no credential language.

**Evidence and claims**
- No onset or recovery schedule tied to a medicine, and no numbers on any timeline axis.
- No diagnosis, medication advice, supplement regimen or meal plan in any option marked correct.
- Brand names appear only where the course text already uses them (the 2.1 label table). This depends on the owner's brand-name decision (reviewer notes, open question 7).

**Images: art direction** (from `docs/AIMT-Art-Direction-Brief.md`)
- Grade and palette:
  - images sit on the site's near-black warm background (#1a1814), with taupe accent (#a3968d), warm neutrals and skin tones;
  - no saturated blues, greens or pinks;
  - one consistent grade: slightly lifted blacks, warm midtones, low-medium contrast.
- No text baked into photos. Diagrams use **live SVG text** in the site's fonts, so they stay sharp, translatable and readable by screen readers.
- Prefer precision shots (hands, tools, hair detail) to wide "spa" shots.
- **Hands only for people.** No identifiable client faces, which also keeps Renée fictional.
- **Don't show:**
  - medication pens, packaging or brand names;
  - scales, tape measures or before-and-after bodies;
  - hair clogging a drain, or other fear imagery;
  - supplement bottles;
  - real before-and-after hair-loss photos.

  The pull of this course comes from skill, never from fear or stigma.
- Don't present AI-generated photos as real clients or real results. If any photo is generated rather than shot, it should be an object or hands detail, not a "client".
- File names follow the brief's pattern: `glp1-img-1a-cycle.svg`, `glp1-photo-4a-detangle.jpg`, and so on.

**Accessibility**
- Every image has alt text (supplied below). Diagrams also have a short text description for screen readers.
- Every drag interaction has a tap or keyboard alternative: tap a card, then tap a column. Nothing depends on dragging.
- Color is never the only signal. Correct and incorrect feedback also use a word and an icon.
- Animations respect `prefers-reduced-motion`, which shows the step-by-step stills instead.

**Privacy and data**
- Free-text answers in Pause & reveal stay in the learner's browser, if they're saved at all (localStorage, wrapped in try/catch). They are never sent anywhere.
- Quiz answers are not written to `growth_events`. CLAUDE.md is explicit: no private learning content in growth events. A plain "module completed" event is fine if the owner wants one.

**Build**
- Flat HTML with inline JS, no frameworks and no third-party embeds, matching the rest of the site.
- If delivery ends up being email only (section 11), each element has a fallback below. Quizzes become "answer, then scroll to the feedback".

---

## 3. Reusable components

### Pause & reveal
- A text box, then a **Show feedback** button, then the existing "Think it through" text appears.
- The button works even if the box is empty. Don't force typing, but the box invites it.
- Label: "Your response" with an optional-response hint and accurate browser-storage wording. A shared browser is not private to one learner. Keep the response editable after feedback opens, and offer "Clear my draft".
- Email fallback: the existing text as written. The feedback already sits below the prompt.

### Multiple choice with per-option feedback
- Learner picks one option, then sees the feedback for **that** option.
- After a wrong answer, they can try another, or tap "show the answer" to see the right option with its feedback. No attempt count is shown. (This is how the Module 1 prototype behaves.)
- Order of options: fixed as written below. The correct answer is in a different position in each question.
- Reuse the learner course's `.break-quiz`, `.bq-options`, `.bq-opt`, `.bq-tag` and `.bq-feedback`, following Module 5's selected-answer behavior. Keep questions in the open teaching layout; do not invent another quiz frame or badge system. Separate the retry instruction from the "Show answer" action. Any progress indicator counts questions explored, not questions passed; it does not gate the course.

### Glossary tooltips
Tap a dotted-underlined term to see a one-line definition. Terms, all already defined in the course:
- **anagen:** the growing phase;
- **catagen:** the transition, when growth stops;
- **telogen:** the resting phase;
- **exogen:** the release of an old hair;
- **TE (telogen effluvium):** increased shedding linked to altered cycling, usually spread across the scalp;
- **placebo:** an inactive comparison treatment in a trial;
- **association:** two things showing up together more often than you'd expect by chance;
- **breakage:** a hair snapping somewhere along its length.

---

## 4. Module 1 elements

### IMAGE 1-A · The hair cycle
- **Placement:** in 1.1, after the exogen paragraph.
- **Content:**
  - a loop, Anagen → Catagen → Telogen, each with a one-line label: "growing (usually years on the scalp)", "growth stops", "resting";
  - a separate arc for **Exogen ("release")** that overlaps telogen and the return to anagen, so it doesn't read as a fourth fixed step. This matches the course text and the Module 2 v1.5 convention.
  - a small inset: one follicle drawn at each phase.
- **Caption:** "Each follicle moves through this cycle on its own schedule. Phase lengths aren't drawn to scale."
- **Alt text:** "Diagram of the hair cycle: growing (anagen), transition (catagen) and resting (telogen), with release (exogen) shown overlapping the resting and growing phases."
- **File:** `glp1-img-1a-cycle.svg`

### INTERACTIVE 1-A · Follicle field
- **Placement:** end of 1.3, after the lightning-and-thunder paragraph. It pulls 1.1–1.3 together.
- **Playback:** the web preview opens as a still image. All three stages are directly selectable. Play/pause is explicit, a short playback stops automatically, and "Start again" resets the sequence. These playback seconds are not a biological time scale. A still-image choice and reduced-motion support retain the same stage captions and persistent snapshots on resize. The three-panel email fallback below remains available.
- **What the learner sees:** a field of about 100 small dots, each a follicle. Each dot's shade shows its phase. Three steps, each a button:
  1. **"An ordinary day."** Dots change phase independently and slowly. Now and then one dot releases a hair: a tiny strand drifts off. Caption: "Every follicle keeps its own schedule, so a little shedding is always normal."
  2. **"A big change in the body."** A soft pulse crosses the field, like the fire-drill alarm. A handful of growing dots, roughly 5 of the 100, switch to the transition together. Caption: "A significant change can push some growing follicles to stop early, at the same time. It doesn't take many."
  3. **"Months later."** A simple progress bar moves with no numbers on it, from "the change" to "later". The dots that stopped together reach release at about the same time, and several strands drift off at once. Caption: "The extra shedding shows up after a delay. That's the thunder after the lightning."
- **Rules:**
  - No numbers on the time bar, so there's no medication clock.
  - "Roughly 5 of 100" is illustrative ("a few percent"). The caption doesn't give a figure.
  - Label: "Illustration. Not to scale."
- **Reduced-motion and email fallback:** three still frames in a row with the same captions, `glp1-img-1a-field-stills.svg`.
- **Alt text (stills):** "Three panels. First, dots representing follicles in mixed phases, with an occasional strand released. Second, a small group of dots switching to the transition phase together after a change in the body. Third, later on, that same group releasing hairs at about the same time."

### IMAGE 1-B · Renée's timeline
- **Placement:** end of 1.3, after "For Renée, the start of her medication…"
- **Content:** a horizontal line with four markers:
  - "Started weekly medication (about four months ago)";
  - "Weight came off quickly" (a span, not a point);
  - "Extra shedding noticed (past few weeks)";
  - "Today's appointment".

  A soft bracket between the first marker and the third reads: "The gap you're explaining".
- **Rules:** the markers use Renée's own reported times. No general "shedding starts at X weeks" axis.
- **Alt text:** "Renée's timeline: she started a weekly medication about four months ago and lost weight quickly. The extra shedding began in the past few weeks, and today is her appointment. A bracket marks the gap between the medication start and the shedding."
- **File:** `glp1-img-1b-timeline.svg`

### QUIZ 1 · Check your understanding (3 questions)
**Placement:** after the Module 1 practice, before "You now have a way to explain the timing."

**1.1** Renée started her medication four months ago, but the extra shedding began only in the past few weeks. Which explanation fits what you've learned?
- **A. Hairs that stopped growing earlier are being released now.** ✓ "Right. Growth can stop months before a hair is released, so shedding can show up well after the change that set it off."
- B. The medicine takes about four months to reach the follicles. "It sounds plausible, but it isn't what the course teaches or what the evidence shows. The delay comes from the hair cycle, not from a medication schedule."
- C. The timing proves the medication caused it. "Timing puts events on the same timeline, which is a good reason to look at how they relate. On its own, it can't prove a cause."
- D. Shedding this late means a nutrient deficiency has set in. "The delay is a feature of the cycle. It doesn't point to any one cause."

**1.2** A client says she's losing "way more than 100 hairs a day." What's the most useful way to think about that number?
- A. Over 100 a day means she has TE. "The number is only a rough guide. It can't diagnose anything."
- **B. 50–100 is a rough guide. Change from her own usual matters more.** ✓ "Yes. Ask what she's finding now compared with before, and when it changed."
- C. If it were under 100, there'd be nothing to discuss. "A change from her usual is worth discussing whatever the count."

**1.3** Which detail would most change your next question?
- A. She's noticing more hair when she detangles. "This fits the timeline you're already building. It's useful, but it doesn't change your direction."
- B. She started the medication four months ago. "This is already part of the timeline. It's the reason you're asking about the months before."
- **C. Her temples have been slowly receding for years, since before the shedding started.** ✓ "Right. That's a different pattern with its own history. Increased shedding can happen alongside another process, so ask about it separately."

**Email fallback:** each question, then "Scroll for the answer", then the correct option with its feedback.

---

## 5. Module 2 elements

### IMAGE 2-A · Out of 100 people
- **Placement:** directly after the label table and its sources line.
- **Content:** two **separate** panels, never one chart placed side by side, so there's no "which is better" comparison.
  - **Panel 1:** "Trials of semaglutide 2.4 mg". Two 10×10 dot grids. Treatment: about 3 filled dots per 100 (3.3%). Placebo: 1 filled dot.
  - **Panel 2:** "Trials of tirzepatide 5/10/15 mg". Treatment: 4–5 filled dots per 100. Placebo: 1.
  - Use dots, not person icons, to avoid body imagery.
- **Caption:** "Hair loss reported in each trial program, per 100 adults. The two programs were separate studies, so don't compare them with each other. These figures can't predict any one person's risk."
- **Rules:** uses exactly the label figures already in the course. **Waits on the label ingest** (reviewer notes, open question 1). If the table is replaced, replace this chart too.
- **Alt text:** "Two separate dot charts. In trials of semaglutide 2.4 mg, hair loss was reported in about 3 of every 100 adults on treatment and 1 of every 100 on placebo. In trials of tirzepatide, about 4 to 5 of every 100 on treatment and 1 of every 100 on placebo."
- **File:** `glp1-img-2a-per100.svg`

### INTERACTIVE 2-B · What the studies show
- **Placement:** end of 2.1, after "Many reports didn't classify it at all."
- **Task:** "Sort each statement: is it something the studies show, or something they don't show?"

| Statement | Answer | Feedback |
|---|---|---|
| Hair loss was reported more often with treatment than with placebo. | Show | "This is the core trial finding." |
| In medical-record studies, the absolute risk was low. | Show | "Somewhat more often, but still uncommon." |
| Where the type of hair loss was classified, TE and pattern hair loss were most common. | Show | "Yes, and many reports didn't classify it at all." |
| Renée's personal risk is 3.3%. | Don't show | "A trial figure describes a group. It can't tell you one person's risk." |
| Every reported case was TE. | Don't show | "The category was 'hair loss'. Many reports didn't classify the type." |
| The medicine damages follicles directly. | Don't show | "A direct effect hasn't been established as the explanation." |
| One of these medicines is better for hair than the other. | Don't show | "The trial programs were separate, so they can't be compared that way." |

**Email fallback:** the list with answers shown under a "Check yourself" heading.

### IMAGE 2-B · A possible pathway
- **Placement:** directly after the four numbered steps in 2.2.
- **Content:** four boxes left to right, matching the steps word for word.
  - **Solid** arrows for links the course presents as established: treatment → appetite/eating; eating less → weight change and harder-to-meet nutritional needs.
  - A **dashed** arrow into "contributes to altered follicle cycling", with a small key: "solid = established · dashed = proposed".
  - From the cycling box, a "delay" bracket (lightning icon) leads to "shedding becomes visible".
  - A faint side arrow from treatment to the follicle, labeled "direct effect? not established", so learners see that it was considered and left open.
- **Caption:** "One plausible route from treatment to shedding. The dashed links are the parts still being worked out."
- **Alt text:** "Pathway diagram. Treatment changes appetite and eating, with a solid arrow. Eating less leads to weight change and makes nutritional needs harder to meet, also solid. That change may contribute to altered follicle cycling, shown with a dashed arrow. After a delay, shedding becomes visible. A faint arrow from treatment directly to the follicle is labeled 'not established'."
- **File:** `glp1-img-2b-pathway.svg`
- **Reviewer note:** the solid/dashed split visually encodes evidence strength. It needs the same sign-off as the pathway wording (reviewer notes, open question 2).

### QUIZ 2 · Check your understanding (2 questions plus the sort above)
**Placement:** after the Module 2 practice, before "You've moved from recognizing a symptom…"

**2.1** Renée asks, "So the study proves the medicine is damaging my hair?" Which reply is best?
- A. "No. The studies show it's the weight loss, not the medicine." "This overclaims in the other direction. How much weight change, eating and other factors each contribute is still unresolved."
- **B. "The studies found hair loss reported more often with treatment than placebo. They don't show the medicine directly damages follicles. One possible route is the change in appetite, eating and weight, which can affect the cycle."** ✓ "Yes. It separates what was reported from one possible explanation, then links back to the cycle."
- C. "Yes. About 3 in 100 people lose hair on it, so it's a known effect." "This turns a group figure into a cause and into her personal risk. The studies support neither."
- D. "We can't know anything until you see a doctor." "A clinician can help establish her cause, but this leaves her with nothing. You can explain the evidence and the pathway now."

**2.2** In the four-step pathway, which link is the least settled?
- A. Treatment can change appetite. "This one is described in the prescribing information."
- B. Eating much less can make nutritional needs harder to meet. "Nutrition guidance on these treatments describes this."
- **C. How much those body changes, versus other factors, drive altered cycling in a given person.** ✓ "Right. This is the part still being worked out. It's why the course calls the pathway plausible, not proven."

---

## 6. Module 3 elements

### IMAGE 3-A · Whole strand or short piece?
- **Placement:** in 3.1, after the two bullets defining shedding and breakage.
- **Content:** line illustrations on the dark background, not a photo.
  - **Left:** a full-length strand with a root end, labeled "Shed: a whole hair, released from the follicle".
  - **Right:** two or three short pieces with blunt or frayed ends and no root, labeled "Broken: snapped along the length".
- **Caption:** "Whole strands or short pieces? It's the first question that tells these apart. A rough feel alone doesn't prove breakage."
- **Optional detail, NEEDS RICK:** draw the shed hair's root as a small rounded, light-colored end (a club hair), with the caption addition: "A shed hair often has a small rounded end at the root." This draws on `headington-telogen-effluvium-1993--c01` ("normal club hairs"). It's new learner-facing detail, so it needs sign-off before use. Without it, draw a plain root end.
- **Alt text:** "Two illustrations. Left: a whole hair, full length with its root end, labeled shed. Right: short pieces with blunt, frayed ends and no root, labeled broken."
- **File:** `glp1-img-3a-strands.svg`

### INTERACTIVE 3-A · Clue → question
- **Placement:** end of 3.2, after "…isn't a sign of poor nutrition."
- **Task:** "Match each clue to the question that helps most." Four clues and four questions, taken from the course and guide. Tap a clue, then tap a question.

| Clue | Best question | Feedback |
|---|---|---|
| Extra hair during washing or detangling | "Are you finding whole strands, short pieces, or both?" | "This sorts shedding from breakage." |
| A rougher feel | "Where is it most noticeable, and what have those lengths been through?" | "Location and care history come before any other explanation." |
| A part that's been changing gradually | "Did that begin before the recent shedding?" | "A separate history can mean a separate process." |
| A smaller appetite | "Have some of your usual foods become harder to manage?" | "It links eating to the hair without assessing her whole diet." |

**Email fallback:** the table as a "Clue → question" reference.

### IMAGE 3-B · Everyday foods
- **Placement:** in 3.4, after the quoted food explanation.
- **Content:** a top-down flat-lay on a dark, warm surface showing eggs, a small bowl of yogurt, cooked lentils or beans, tofu, a sliced pepper and an orange half. Loose, natural arrangement.
- **Don't show:** portion plates, supplement bottles, protein powders, "superfood" styling, labels, or anything that looks like a meal plan.
- **Caption:** "Familiar foods make 'protein', 'iron' and 'vitamin C' easier to picture. They're examples, not a prescription."
- **Alt text:** "Overhead photo of everyday foods: eggs, yogurt, lentils, tofu, a sliced pepper and half an orange."
- **Spec:** 3:2, 1200×800 minimum, AIMT grade.
- **File:** `glp1-photo-3b-foods.jpg`

### QUIZ 3 · Check your understanding (3 questions)
**Placement:** after the Module 3 practice, before "You've learned to connect a clue with a question."

**3.1** You find that the roughness is mainly at Renée's processed ends. What does that tell you?
- A. She's probably low in zinc. "Brittleness can occur with deficiency, but also with heat or chemical damage. Touch can't test for a nutrient."
- **B. There's a change in her lengths to explore alongside the shedding, including their care history.** ✓ "Yes. It's a real observation to record and explain, without assuming one cause covers everything."
- C. The hair is definitely breaking. "Roughness alone doesn't prove breakage. Ask about whole strands or short pieces."
- D. It's unrelated to her concern and can be left alone. "It's part of what she noticed, and it gives today's service a focus."

**3.2** Which of these call for a prompt assessment? *(Choose all that apply.)*
- **Burning or itching where hair is being lost.** ✓
- **Smooth, shiny patches where the follicle openings seem to have gone.** ✓
- **Patchy loss rather than shedding from all over.** ✓
- More hair than usual in her brush, first noticed a few weeks ago. "On its own, this is worth discussing and tracking rather than a prompt-assessment sign. She can still seek an assessment whenever she wants one."

Shared feedback: "Some of these can signal a scarring process, and hair lost to scarring doesn't come back. That's why a prompt look matters."

**3.3** A client mentions she takes a high-dose biotin product and has blood work next week. What's most useful to say?
- A. "Stop taking it before your blood work." "Deciding what she stops, and when, belongs with her clinician."
- **B. "Let your clinician know you're taking it before the blood work, because it can affect some test results."** ✓ "Yes. It's useful, accurate and within your role."
- C. "Good choice. Biotin is the best vitamin for hair." "There's no good evidence that extra biotin helps hair in healthy people."
- D. Say nothing, since supplements aren't your area. "You know something that could protect her test results. Sharing it simply is part of helping."

---

## 7. Module 4 elements

### INTERACTIVE 4-A · Renée's file
- **Placement:** in 4.1, before "As the conversation unfolds, keep three columns in your head." The table that follows then works as the answer key.
- **Task:** "Sort what you know about Renée into three columns: What she reports · What you observe · What's still to work out."

| Card | Column | Feedback |
|---|---|---|
| More hair in the shower for a few weeks | Reports | "Her experience, in her words." |
| Started a weekly medication four months ago | Reports | "Part of her history, as she told it." |
| Smaller meals; sometimes skips lunch | Reports | "What she told you about her appetite." |
| Her hair feels rougher when she washes it | Reports | "This is how it feels to her. Your own finding is a separate card." |
| Roughness most noticeable through the processed ends | Observes | "You found this yourself, with her permission." |
| What's causing the shedding | Still to work out | "Timing and history suggest a possible link. They don't establish it." |
| Whether another hair-loss process is also present | Still to work out | "Keep this open, especially if the pattern changes." |
| Her part is wider than before | Still to work out | "You don't have an earlier photo to compare at this visit, so this isn't an observation yet. In the Final check, it becomes one." |
| How her hair will change from here | Still to work out | "You can explain what's common, but not promise what will happen." |

The two "trap" cards are deliberate: "feels rougher" (her report versus your finding) and "part is wider" (no comparison yet). They carry most of the teaching.

**Email fallback:** the existing table.

### IMAGE 4-A · In the service
- **Placement:** in 4.3, after "That's real help, and it's squarely your expertise."
- **Content:** close-up of a stylist's hands working conditioner through the ends of relaxed, shoulder-length hair. The hair is sectioned with clips, and the stylist uses a wide-tooth comb at the ends while holding the section above so there's no pull at the scalp. Shoot at the shampoo bowl or chair, with warm, controlled light. Hands and hair only, no faces.
- **Caption:** "Small sections, plenty of conditioner, working up from the ends."
- **Alt text:** "Close-up of a stylist's hands working conditioner through the ends of a section of relaxed hair with a wide-tooth comb, holding the hair above to avoid pulling at the scalp."
- **Spec:** 16:9, 2400×1350, plus a 4:5 crop for mobile. It doubles as the Module 4 thumbnail crop.
- **File:** `glp1-photo-4a-detangle.jpg`

### INTERACTIVE 4-B · Choose your response
- **Placement:** in 4.4, after the section's opening paragraph and before the full dialogue. Intro line: "Before you read the whole conversation, try three moments from it."
- **Format:**
  1. Renée's line appears, and the learner picks one of three or four replies.
  2. Feedback appears for the reply they picked.
  3. The model reply is shown, and the learner moves to the next moment.
- There's no branching: every path ends at the model reply, so the build stays simple.

**Moment 1.** *Renée: "There's so much more hair in my shower lately. Is the medication making it fall out?"*
- "Don't worry, everyone sheds a bit." "It's kindly meant, but it dismisses what she's noticed. It's on the guide's avoid list."
- **"I'm glad you told me. What worries you most about it?"** ✓ "Yes. It makes room for her concern before you explain anything."
- "That's really common with those shots." "This names a cause nobody has established."
- "You should ask your doctor about that." "It may become a useful next step, but said now, it ends the conversation before you've helped."

**Moment 2.** *Renée: "Does it mean I'm missing vitamins?"*
- "Probably. Rough hair usually means low iron." "No particular texture identifies a deficiency."
- **"It tells us there's a change to look into, but it can't tell us whether a vitamin is missing. Nutrition and the hair's care history both matter, so we can look at both."** ✓ "Yes. It's honest and specific, and it keeps both explanations open."
- "Not at all. It's just from your relaxer." "This names a cause and dismisses a real connection to nutrition."

**Moment 3.** *Renée: "What can we do here today?"*
- "Not much until you've seen a dermatologist." "This undersells you. Protecting her lengths is real help, today."
- **"We'll detangle gently with plenty of conditioner from the ends, use heat only on dry hair and keep it low, and choose a style that doesn't pull. We'll also note what we've seen so we can compare next time."** ✓ "Yes. These are concrete steps, and each one has a reason."
- "I can do a scalp treatment that will help it grow back." "A regrowth promise is a drug claim, and it isn't supported. Offer scalp services as comfort."

**Email fallback:** the full dialogue as written. The moments can be dropped.

### IMAGE 4-B · Same spot, same light
- **Placement:** in 4.5, after "That clarity is part of the service."
- **Content:** a simple diagram, not a real client:
  - a chair seen from above;
  - a phone held at a marked distance and angle;
  - a light source on the same side both times;
  - a small "part placed in the same spot" note.

  Two thumbnail frames show the identical setup, labeled "Visit 1" and "Visit 3".
- **Caption:** "Comparison photos only help when they're taken the same way each time, and only with permission."
- **Alt text:** "Diagram of a consistent photo setup: the same chair position, camera distance and angle, light direction and part placement at each visit."
- **File:** `glp1-img-4b-photo-setup.svg`

### INTERACTIVE 4-C · Spot the three problems
- **Placement:** Part A of the Module 4 practice. It comes after the bad quote and before "Before you read on, rewrite it."
- **Task:** "Tap the three parts of this answer that cause problems."
  1. "that's definitely the medication". Feedback: "Names a cause nobody has established."
  2. "My other client stopped taking hers and her hair came right back". Feedback: "Medication advice wrapped in a story. One client's experience can't predict another's."
  3. "You should try biotin". Feedback: "Recommends a supplement the evidence doesn't support."

  Tapping a neutral phrase such as "Oh," shows: "That part's fine. Look for what could mislead her."
- After all three are found, the Pause & reveal rewrite box opens.
- **Email fallback:** the existing "Think it through" text.

---

## 8. Final check and Course check

### INTERACTIVE F-A · Compare the photos
- **Placement:** in the Final check, after "Her part does look wider."
- **Content:** two illustrated top-down views of a center part, drawn in the same style, light and framing, labeled "First visit" and "Today". The part in "Today" is slightly wider. Show them side by side, or with a drag slider (tap-friendly) that wipes from one to the other.
- **Label:** "Illustration. Not a real client."
- **Rules:** subtle, not dramatic, so it doesn't become fear imagery. No real photos.
- **Alt text:** "Two matching illustrations of a center part from above, taken the same way. In the second, labeled today, the part looks slightly wider."
- **File:** `glp1-img-fa-compare.svg`

### COURSE CHECK · Bring it together (6 questions)
- **Placement:** after the Final check, before "What you can do now".
- **Intro:** "Six new situations. There's no pass mark, and this isn't a credential. It's a chance to see what's stuck."
- **End screen:** "You answered X of 6 the way the course would." Then a link to review the modules each missed question came from, and on to the guide.

**C1** A client has been on a weight-loss medication for two months. She says the extra shedding started this week. What's your best first move? *(Modules 1–2)*
- A. Tell her it's TE and it should stop in about three months. "This is a diagnosis plus an invented timeline. Neither is yours to give."
- B. Suggest she ask her prescriber about lowering the dose. "Medication decisions are for her and her prescriber. Start by understanding her timeline."
- **C. Ask when it started to feel different and what changed in the months before.** ✓ "Yes. The timeline comes first."
- D. Tell her it's too early for the medication to be involved. "There's no established onset rule for these medicines, so don't invent one in either direction."

**C2** A client says, "My friend lost loads of hair on the same medicine. Will I?" *(Module 2)*
- **A. "Studies report hair loss in a small share of people, but they can't predict what will happen for you. We can keep an eye on it together."** ✓ "Yes. It's honest about the evidence, and it offers to follow things with her."
- B. "Probably. It's a known side effect." "This turns a group figure into a personal prediction."
- C. "No, that's too rare to worry about." "It dismisses her, and it overstates what the evidence can rule out."

**C3** Which of these is an observation rather than something the client reports? *(Modules 1, 3 and 4)*
- A. She says her ponytail feels thinner. "Her experience. It's useful, but it's a report."
- B. She thinks it started after a fever in the spring. "Her history, as she tells it."
- **C. Her part looks wider than in the photo from her March visit, taken the same way.** ✓ "Yes. You saw it, with a real comparison."
- D. She's been under more stress at work. "Her report. It's worth noting on the timeline."

**C4** A client has short broken pieces, mostly at the ends, and she had a lightening service six weeks ago. Where do you look first? *(Module 3)*
- A. Iron deficiency. "No texture identifies a deficiency, and this pattern points somewhere more specific."
- **B. The service and handling history of those lengths: likely breakage.** ✓ "Yes. Short pieces at processed ends point to the shaft's history."
- C. Delayed shedding from the cycle. "Shedding releases whole strands from the follicle. These are short pieces."
- D. Pattern hair loss. "That's a gradual pattern of thinning, not short pieces at the ends."

**C5** Renée's shedding has eased, but her hair doesn't look fuller yet. What's the best explanation to give her? *(Module 4)*
- **A. Less shedding comes first. Getting back visible fullness takes longer.** ✓ "Yes. They're two different changes to watch for, on different timelines."
- B. The regrowth hasn't worked. "Fullness lagging behind is expected. Keep following it, and reassess if it worsens or doesn't improve."
- C. She needs a hair supplement to finish the job. "Nothing in her history points to that, and no supplement is the answer here."

**C6** Which of these is an honest way to describe a product? *(Module 4)*
- A. "This serum will regrow what you've lost." "This is a regrowth claim, and that makes it a drug claim."
- B. "This scalp massage will restart your growth cycle." "Massage studies found relaxation effects, not regrowth."
- **C. "These fibers help the scalp show through less."** ✓ "Yes. It says what the product does: change how hair looks."
- D. "This shampoo stops shedding." "A shampoo can't stop shedding that's coming from the follicle."

**Email fallback:** questions first, then a separate "Answers" section.

---

## 9. Course-level images

| Image | Content | Spec | File |
|---|---|---|---|
| **Course card** | A consultation moment at the mirror. The stylist's hands rest on the client's shoulders or hold a section of hair. The client's face is turned or out of frame. Calm, warm and attentive: a conversation, not a problem. | 3:2, 1200×800 | `card-glp1-hair-shift.jpg` |
| **Module 1 thumbnail** | Macro of a few hair strands caught in warm side light against black. | 1:1, 800×800 | `glp1-module-1.jpg` |
| **Module 2 thumbnail** | A consultation notebook open on a station, a pen and a dated timeline sketch. No medication. | 1:1, 800×800 | `glp1-module-2.jpg` |
| **Module 3 thumbnail** | Fingers holding the ends of a section of hair up to the light. | 1:1, 800×800 | `glp1-module-3.jpg` |
| **Module 4 thumbnail** | A crop of IMAGE 4-A. | 1:1, 800×800 | `glp1-module-4.jpg` |
| **Share card** | The AIMT mark plus the course-card image. Keep important content in the center 1000×524. Course title as live text in the page meta, not baked in. | 1200×630 | `og-glp1-hair-shift.png` |

All of these use the same grade as the rest of AIMT, so the free course reads as part of the catalog family.

---

## 10. Time and what to cut

**Added time, roughly:**
- Quizzes: 8 questions plus one sort in the modules, and 6 in the course check ≈ 5–7 minutes.
- Interactives: ≈ 5–6 minutes.
- Images: little or no added time. Several make the reading faster (1-A, 1-B, 2-B).

**Total:** the course was about 40 minutes with practice. With everything above, expect **about 50 minutes**. That's long for a free course, so here's what to cut, in order:
1. **The Course check** (–3 min). The module quizzes already cover the same ground. It could become an optional "Test yourself" page.
2. **INTERACTIVE 4-B (Choose your response)** (–2 min). Keep it if you cut the Module 4 Part A rewrite instead. They teach similar things.
3. **The four text trims in the reviewer notes, section 2** (about –7 min of reading).
4. **INTERACTIVE 1-A (Follicle field)**, keeping the still frames (–1 min). It's the most expensive to build.

Doing 1 and 3 brings the course back to roughly 40–45 minutes with every must-have element.

---

## 11. Owner decisions (with defaults)

| Decision | Default I've assumed | Why |
|---|---|---|
| Web pages or email delivery? | **Web**, with an email fallback written for every element | Most elements need a page. The fallbacks keep email possible |
| Photos: shoot, generate or illustrate? | **Shoot** the two photos (3-B, 4-A) and the course images, hands and objects only. **Illustrate** everything else as SVG | Real craft photos match the art brief. Diagrams stay sharp and accessible |
| Course check: pass mark or gating? | **No pass mark, no gating.** The guide is available to everyone | It's a free lead magnet. Gating adds friction and could read like a credential |
| Keep IMAGE 2-A (dot arrays)? | **Yes, once the labels are ingested** | It's the clearest way to show "low absolute risk". It goes or stays with the label table |
| Club-root detail in IMAGE 3-A | **Off** until Rick signs off | It's new learner-facing detail |
| Save free-text answers? | **In the learner's browser only**, or not at all | Private learning content stays private |

