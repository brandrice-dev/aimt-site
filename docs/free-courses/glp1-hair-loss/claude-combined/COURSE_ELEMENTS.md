# The GLP-1 Hair Shift: Quizzes, Interactives and Images

*This spec goes with `COMBINED_COURSE.md`. Each element below has a matching marker in the course, such as `[QUIZ 1 …]` or `[IMAGE 2-B …]`. Prepared December 2, 2026. Not AIMT_APPROVED.*

**Current UI reference:** use the actual learner-course components documented in [UI_AND_RELEASE_PLAN.md](UI_AND_RELEASE_PLAN.md) and applied in the [four-module classroom](prototype/glp1-course-prototype.html). The public-site palette alone is not the course design system. The earlier custom header, quiz frame and dark-theme controls are superseded. The question stems and answer keys are preserved. Feedback for each response now explains the reasoning and connects the choice to the consultation. The classroom now implements all four modules and the authored activity feedback. Sorting/matching use choice-button steppers, and choose-all uses an explicit check step. The active visual status and replacement briefs are in [IMAGE_PLAN.md](IMAGE_PLAN.md); deferred photos/charts are recommendations, not broken learner placeholders.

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
| IMAGE 1-A | Illustration (PNG) | 1.1 | Follicle cross-sections showing growth, transition, rest and release | Small | Must |
| IMAGE 1-B | Diagram (HTML) | End of 1.3 | Renée's timeline, with the gap marked | Small | Must |
| QUIZ 1 | 3 multiple choice | Before the Module 1 bridge | Delay, the 50–100 rule, distribution | Small | Must |
| IMAGE 2-A | Chart (SVG) | After the label table | "Out of 100 people" dot arrays, one panel per trial program | Small | Should (waits on label ingest) |
| INTERACTIVE 2-B | Sort | End of 2.1 | **Supported / not established by these studies** | Small | Must |
| IMAGE 2-B | Diagram (HTML) | In the 4-step pathway | Static numbered sequence; evidence-strength arrows deferred | Small | Must |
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

**In total:** 9 images (3 diagrams, 1 chart, 3 illustrations and 2 photos), 6 interactives plus 2 reused components, and 4 quizzes of 2–6 items each. The course images in section 9 are extra.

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
  - lesson figures sit within the approved warm-ivory learner surface; photographs use the brand's warm neutrals and natural skin tones;
  - no saturated blues, greens or pinks;
  - one consistent grade: slightly lifted blacks, warm midtones, low-medium contrast.
- No text baked into photos. Diagrams use **live SVG text** in the site's fonts, so they stay sharp, translatable and readable by screen readers. IMAGE 1-A is an explicit exception: use the owner-supplied raster illustration unchanged, with descriptive alt text and a full-size view for its embedded labels.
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
- Respect `prefers-reduced-motion`; no learning step may depend on animation.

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
- **Source:** owner-supplied `Exogen follicle anatomy correction(1).png`, 1448 × 1086 pixels. Preserve the complete image and its original bytes; no cropping, recoloring or generated replacement. This version supersedes the previously supplied JPG.
- **Content:** anatomical illustrations of anagen, catagen, telogen and exogen, including the phase-length labels already present in the supplied artwork. The four-panel arrangement is illustrative; keep the lesson's explanation that release can overlap with new growth.
- **Caption:** "Each follicle follows its own schedule. The phase lengths shown are approximate. Exogen is release and can overlap with new growth."
- **Alt text:** "Simplified scalp cross-sections showing anagen (growth, 2–6 years), catagen (transition, 2–3 weeks), telogen (resting, 3–4 months) and exogen (shedding)."
- **Display:** full available figure width with the original aspect ratio; a clearly labelled full-size link opens the original image in a new tab. Do not apply the retired SVG's small-screen maximum width.
- **File:** `/assets/images/education/glp1-hair-life-cycle.png`
- **Provenance:** the PNG's Git blob SHA is `e2e090689457edf4bc07cdeea5cb2ad7cbb1ccde`, matching the supplied file. This replacement does not inherit the separate Education Library hair-cycle illustration's review record or change the course's existing review status.

### INTERACTIVE 1-A · Removed from the current course

The follicle-field demo was removed after design review. Do not implement the former animation, controls or three-panel still/email fallback. Section 1.3 flows directly into Renée’s timeline; the retained cycle diagram and Quiz 1 support the same explanation. This identifier is retained only to make the retirement explicit for future authors.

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
- D. Shedding this late means a nutrient deficiency has set in. "The delay tells you how the cycle works, not which trigger started it. Nutrition is one part of the history to explore, but the time between a change and shedding cannot establish a deficiency."

**1.2** A client says she's losing "way more than 100 hairs a day." What's the most useful way to think about that number?
- A. Over 100 a day means she has TE. "The 50–100 figure is a broad guide, not a diagnostic cutoff. Start with what has changed for this client and when; a count alone cannot tell you whether she has TE or explain the cause."
- **B. 50–100 is a rough guide. Change from her own usual matters more.** ✓ "Her usual experience gives the number context. Ask what she is finding during washing or detangling now compared with before, then place the change on the timeline you have been building."
- C. If it were under 100, there'd be nothing to discuss. "A client can notice a meaningful change without crossing a particular daily count. Asking what is different for her keeps the conversation focused on her experience instead of using the rule of thumb to dismiss it."

**1.3** Which detail would most change your next question?
- A. She's noticing more hair when she detangles. "More hair during detangling helps you describe the recent change and establish when it began. It fits the timeline already under discussion; the longer history at her temples introduces a separate pattern to explore."
- B. She started the medication four months ago. "The medication start date is useful because it helps you look back before the shedding became visible. You already know it, though; a years-long change at the temples adds a history this timeline does not explain."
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
- **Task:** "Do the studies discussed in this module support each statement? “Not established” means you cannot draw that conclusion from these studies; it does not mean the statement has been disproved."

| Statement | Correct answer | Feedback when correct | Feedback when incorrect |
|---|---|---|---|
| Hair loss was reported more often with treatment than with placebo. | Supported by these studies | The placebo comparison is the key. In each trial program, hair loss was reported more often among people receiving treatment than among those receiving placebo. That supports taking Renée’s question seriously while keeping the type and cause of her own hair change open for further understanding. | This conclusion is supported by the trial reports: hair loss was reported more often with treatment than with placebo. What the trials do not establish is why Renée is shedding. You can acknowledge the reported link without telling her that the medicine directly damages follicles. |
| In medical-record studies, the absolute risk was low. | Supported by these studies | Absolute risk describes how many people out of the whole group were affected. Hair-loss diagnoses can be more frequent in one group while still being uncommon overall. For Renée, this helps you acknowledge the concern without suggesting that everyone taking these medicines should expect hair loss. | An increase compared with another group does not mean hair loss became common. The medical-record studies found diagnoses somewhat more often among medicine users, while the absolute risk remained low. Keep both parts together when explaining the finding: a reported increase, without treating hair loss as inevitable. |
| Where the type of hair loss was classified, TE and pattern hair loss were most common. | Supported by these studies | The words “where the type was classified” matter. TE and pattern hair loss were the most common named types, but many reports did not identify a type at all. For Renée, the timeline helps frame your questions; it does not replace looking at where and how her hair has changed. | This statement stays within what the reports described: among cases with a named type, TE and pattern hair loss were the most common. It does not say every case was classified or that every case was TE. That distinction keeps a research finding from turning into an assumed diagnosis for Renée. |
| Renée's personal risk is 3.3%. | Not established by these studies | The 3.3% figure describes hair loss reported in the pooled semaglutide 2.4 mg trial group. It cannot tell you one person’s chance of experiencing hair loss or explain shedding that has already begun. Renée’s own timeline and pattern still need attention rather than a percentage assigned to her. | That percentage belongs to a particular study group: adults receiving semaglutide 2.4 mg in the pooled trials shown above. It is not an individual prediction for Renée. Use the figure to explain what was reported in that group, then use her history and observations to explore her own change. |
| Every reported case was TE. | Not established by these studies | “Hair loss” is a broad report, while TE names a particular cycling-related form of shedding. Some classified reports described pattern hair loss, and many did not identify a type at all. Renée’s medication history therefore gives you a reason to ask more, not a diagnosis to put in her notes. | The word “every” stretches the research beyond what was reported. “Hair loss” was the broad category; some classified reports described pattern hair loss, and many reports did not identify a type. The delayed shedding you learned about in Module 1 is one possible pattern, not a label for every event. |
| The medicine damages follicles directly. | Not established by these studies | The reports do not establish direct follicle damage as the explanation. Next, you’ll connect changes in appetite, eating and weight with the cycling delay from Module 1. That gives Renée a plausible way to understand the connection while keeping open what is contributing to her own shedding. | These studies report hair loss during treatment; they do not demonstrate that the medicine directly damages follicles. Remember from Module 1 that changes in the body can shift the hair cycle. The next section connects that idea to appetite, eating and weight change, without claiming the cause has been settled. |
| One of these medicines is better for hair than the other. | Not established by these studies | Those percentages come from separate trial programs, each with its own placebo comparison. Compare treatment with placebo within each program; the table does not rank the medicines against each other. You can use both findings to explain the reported link without naming a better medicine for Renée’s hair. | A smaller percentage in one trial program is not a fair head-to-head comparison. These medicines were studied separately, so the figures support their individual treatment-versus-placebo findings. They cannot tell Renée which medication would be better for her hair. |

**Email fallback:** the list with answers shown under a "Check yourself" heading.

### IMAGE 2-B · A possible pathway

**Current implementation:** a static numbered HTML sequence, using the manuscript's four steps and nearby uncertainty paragraph. The older solid/dashed-arrow proposal below is deferred; it is not implemented or independently reviewed.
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
- A. "No. The studies show it's the weight loss, not the medicine." "This replaces one unproven explanation with another. Weight change and eating may contribute, but the studies do not separate their effects enough to say that weight loss, rather than the medicine or other factors, explains Renée’s shedding."
- **B. "The studies found hair loss reported more often with treatment than placebo. They don't show the medicine directly damages follicles. One possible route is the change in appetite, eating and weight, which can affect the cycle."** ✓ "This gives Renée both the finding and a way to understand it. More reports with treatment establish the association; appetite, intake and weight changes offer a possible route back to the cycle delay from Module 1."
- C. "Yes. About 3 in 100 people lose hair on it, so it's a known effect." "A trial percentage describes what happened in a studied group. It does not tell you that follicles were damaged, identify Renée’s type of hair change or predict what will happen to her personally."
- D. "We can't know anything until you see a doctor." "You can already explain the reported association and the possible pathway without claiming to know her cause. Ask about appetite and eating, then connect her answer to the timeline; that gives the consultation a useful next step."

**2.2** In the four-step pathway, which link is the least settled?
- A. Treatment can change appetite. "Changes in appetite are described in the prescribing information reviewed here. The uncertainty lies further along the pathway: how much appetite, intake, weight and other factors contribute to one person’s altered hair cycle."
- B. Eating much less can make nutritional needs harder to meet. "The nutrition guidance describes why eating much less can make needs harder to meet. What remains uncertain is how much that change contributes to Renée’s cycling, and whether other factors are also involved."
- **C. How much those body changes, versus other factors, drive altered cycling in a given person.** ✓ "The pathway connects established ideas, but it does not measure each factor’s contribution in Renée. Her smaller meals make the connection worth exploring; they do not prove that inadequate intake caused her shedding."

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

**Clue 1:** Extra hair during washing or detangling

| Question selected | Best match? | Feedback |
|---|---|---|
| "Are you finding whole strands, short pieces, or both?" | Yes | ‘More hair’ can mean whole strands, broken pieces or both. Clarifying what she is finding helps you decide whether to explore the follicle timeline, the lengths’ handling history, or both together. |
| "Where is it most noticeable, and what have those lengths been through?" | No | Location and care history become useful when you are exploring the lengths. First clarify what ‘extra hair’ means here: whole strands and short pieces point you toward different questions, even when they appear together. |
| "Did that begin before the recent shedding?" | No | Comparing timelines helps when you already have two distinct changes, such as gradual thinning and recent shedding. Here you first need to clarify what she is finding during washing or detangling. |
| "Have some of your usual foods become harder to manage?" | No | Appetite may belong in the wider history, but it cannot tell you what is coming away during washing. Ask about whole strands and short pieces first, so the observation guides the next question. |

**Clue 2:** A rougher feel

| Question selected | Best match? | Feedback |
|---|---|---|
| "Are you finding whole strands, short pieces, or both?" | No | Whole strands and short pieces help distinguish what is coming away. To understand a rougher feel, first locate it and ask what those lengths have been through; roughness alone does not establish breakage. |
| "Where is it most noticeable, and what have those lengths been through?" | Yes | ‘Rougher’ becomes more useful when you know where the change sits. Finding it mainly through processed ends gives you a reason to ask about services, heat and handling alongside the separate shedding history. |
| "Did that begin before the recent shedding?" | No | Timing can help later, but this question leaves ‘rougher’ undefined. Start by locating the change and comparing it with her usual texture, then explore the care history of that area. |
| "Have some of your usual foods become harder to manage?" | No | Reduced appetite can matter to hair, but a rough feel does not identify a missing nutrient. Locate the change and ask about those lengths before interpreting it through the nutrition part of her history. |

**Clue 3:** A part that's been changing gradually

| Question selected | Best match? | Feedback |
|---|---|---|
| "Are you finding whole strands, short pieces, or both?" | No | Whole strands and short pieces clarify shedding or breakage. A gradually changing part raises a different question: did that pattern start before the recent shedding, and has it been changing steadily? |
| "Where is it most noticeable, and what have those lengths been through?" | No | The location is already part of this clue: her part is changing. Asking when that change began helps you see whether it has its own history, rather than treating it as another effect of recent shedding. |
| "Did that begin before the recent shedding?" | Yes | A gradual change may have started long before the current shedding. Giving it its own timeline keeps you open to overlapping processes, like the ‘low tide’ example from Module 1, without naming a diagnosis. |
| "Have some of your usual foods become harder to manage?" | No | Her eating history may still matter, but it does not establish why her part is changing. First ask whether that pattern predates the recent shedding, so separate changes do not get folded into one explanation. |

**Clue 4:** A smaller appetite

| Question selected | Best match? | Feedback |
|---|---|---|
| "Are you finding whole strands, short pieces, or both?" | No | The whole-strand question is useful when clarifying hair that is coming away. This clue is about appetite, so ask what eating has become like for her and whether familiar foods are now harder to manage. |
| "Where is it most noticeable, and what have those lengths been through?" | No | Care history helps explain changes in the lengths, but it does not clarify reduced appetite. Ask about foods she usually manages comfortably; that connects the treatment history to daily life without assessing her whole diet. |
| "Did that begin before the recent shedding?" | No | The timing of a separate hair pattern matters when that pattern is the clue. Here, the useful next detail is whether reduced appetite has changed how easily she can manage her usual foods. |
| "Have some of your usual foods become harder to manage?" | Yes | This makes the appetite change specific without turning the appointment into a diet assessment. Her answer helps connect treatment and everyday eating to the possible pathway from Module 2, while leaving any deficiency unconfirmed. |

**Email fallback:** the four clues with their best-match questions and corresponding feedback.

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
- **B. There's a change in her lengths to explore alongside the shedding, including their care history.** ✓ "You have located the change rather than guessed its cause. Record the roughness through her processed ends and ask about their service and handling history, while keeping the recent shedding on its own timeline."
- C. The hair is definitely breaking. "A rough feel describes texture; it does not show that a strand has snapped. Ask whether she is finding short pieces, whole strands or both, then combine that answer with where the roughness sits."
- D. It's unrelated to her concern and can be left alone. "Renée mentioned this change because it matters to her. Locating the roughness gives today’s service a practical focus: review those lengths’ history and adapt handling, even while the cause of the shedding remains open."

**3.2** Which of these call for a prompt assessment? *(Choose all that apply.)*
- **Burning or itching where hair is being lost.** ✓ "Discomfort where hair is being lost adds a scalp concern to the shedding story. It deserves prompt assessment rather than being explained away as an expected medication effect; describe the symptom and its location without diagnosing it."
- **Smooth, shiny patches where the follicle openings seem to have gone.** ✓ "This is one of the findings the lesson flags because it can suggest a scarring process. That possibility makes prompt assessment important: document what you see rather than waiting for the usual shedding timeline to resolve it."
- **Patchy loss rather than shedding from all over.** ✓ "Patchy loss differs from the diffuse shedding pattern introduced in Module 1. It deserves prompt assessment rather than being fitted into the same explanation; the pattern alone does not tell you which condition is present."
- More hair than usual in her brush, first noticed a few weeks ago. "On its own, this is worth discussing and tracking rather than a prompt-assessment sign. She can still seek an assessment whenever she wants one."

Feedback after checking the full selection: "Some of these can signal a scarring process, and hair lost to scarring doesn't come back. That's why a prompt look matters."

**3.3** A client mentions she takes a high-dose biotin product and has blood work next week. What's most useful to say?
- A. "Stop taking it before your blood work." "The useful information is that high-dose biotin can interfere with some blood tests. Share that connection and encourage her to tell the clinician taking the tests; the clinician should guide any change to what she takes."
- **B. "Let your clinician know you're taking it before the blood work, because it can affect some test results."** ✓ "Some blood tests can give misleading results when high-dose biotin is involved. Telling her clinician before the appointment makes that information available when tests are planned or interpreted, without you setting a supplement schedule."
- C. "Good choice. Biotin is the best vitamin for hair." "A ‘hair vitamin’ label does not establish that a client needs it or will benefit. The lesson found no good evidence for extra biotin improving hair in healthy people, and her upcoming blood work makes disclosure especially relevant."
- D. Say nothing, since supplements aren't your area. "You do not need to recommend a supplement to explain this useful connection. A simple reminder to tell her clinician about high-dose biotin can help avoid misleading test results while keeping the decision with the person arranging the tests."

---

## 7. Module 4 elements

### INTERACTIVE 4-A · Renée's file
- **Placement:** in 4.1, before "As the conversation unfolds, keep three columns in your head." The table that follows then works as the answer key.
- **Task:** "Sort what you know about Renée into three columns: What she reports · What you observe · What's still to work out."

**Card 1:** More hair in the shower for a few weeks

**Correct column:** Reports.

| Response selected | Correct? | Feedback |
|---|---|---|
| What she reports | Yes | This is Renée’s account of a change she notices at home. Record her words and when it began; that gives you a starting point for comparison without treating her report as proof of a cause. |
| What you observe | No | You have heard about the hair in her shower rather than observed that change yourself. It is still useful information: record it as her report, then keep your own examination findings in the observation column. |
| What's still to work out | No | The reason for the extra hair is still to work out, but her experience is already clear enough to record. Keep ‘she reports more hair in the shower’ separate from any explanation for why it is happening. |

**Card 2:** Started a weekly medication four months ago

**Correct column:** Reports.

| Response selected | Correct? | Feedback |
|---|---|---|
| What she reports | Yes | The start date comes from Renée’s history. Put it on the timeline beside her weight change and the later shedding; those dates help you explore a relationship without establishing that the medication caused it. |
| What you observe | No | Renée supplied this date in conversation; you did not discover it by examining her hair. Record it as part of her reported history, then use it to ask about the months before the shedding began. |
| What's still to work out | No | You already have her account of when treatment began. What remains unresolved is how it relates to the hair change, so place the date in her history and keep the possible explanation separate. |

**Card 3:** Smaller meals; sometimes skips lunch

**Correct column:** Reports.

| Response selected | Correct? | Feedback |
|---|---|---|
| What she reports | Yes | These are details Renée shared about everyday eating. They make the appetite pathway relevant to her consultation, but smaller meals and skipped lunches do not by themselves establish a deficiency or explain the shedding. |
| What you observe | No | You have her description of meals, not a finding from your hair examination. Keeping it in the report column lets you use the information without implying that you have assessed her nutrition. |
| What's still to work out | No | You do know what she has told you about eating. Whether it meets her needs, and how it contributes to her hair change, remain separate questions; record the report without turning it into a conclusion. |

**Card 4:** Her hair feels rougher when she washes it

**Correct column:** Reports.

| Response selected | Correct? | Feedback |
|---|---|---|
| What she reports | Yes | This describes how washing feels to Renée, so it belongs in her words. Your next contribution is to make the clue more precise: ask permission to look and locate where the roughness is most noticeable. |
| What you observe | No | At this point the rougher feel is her experience. Your own finding belongs in a separate note: after examining the lengths with permission, you locate the roughness mainly through her processed ends. |
| What's still to work out | No | The cause of the roughness is open, but her report of a change is already useful. Keep what she feels on record, then add what you find when you examine the lengths. |

**Card 5:** Roughness most noticeable through the processed ends

**Correct column:** Observes.

| Response selected | Correct? | Feedback |
|---|---|---|
| What she reports | No | Renée first described a rougher feel while washing. This card adds something you established by examining the hair with her permission: where the roughness is most noticeable. That makes it an observation. |
| What you observe | Yes | You have made the description more precise through your own examination. Locating roughness in the processed ends gives you a reason to explore those lengths’ history alongside the separate timeline of recent shedding. |
| What's still to work out | No | The location of the roughness is now an observation you can record. Why it developed is still to work out; keeping those separate helps you offer useful care without claiming the observation proves a cause. |

**Card 6:** What's causing the shedding

**Correct column:** Still to work out.

| Response selected | Correct? | Feedback |
|---|---|---|
| What she reports | No | Renée has asked whether treatment is connected; she has not established what caused the shedding. Record her question and history, but keep the explanation open rather than turning a concern into a confirmed cause. |
| What you observe | No | An examination can add findings such as the location of roughness, but it does not make the cause directly visible. The timeline and appetite history support questions to explore, not a cause to record as an observation. |
| What's still to work out | Yes | The timing, weight change and appetite history make a connection plausible. They do not establish which factor, or combination of factors, explains the shedding; this is where your notes guide further questions. |

**Card 7:** Whether another hair-loss process is also present

**Correct column:** Still to work out.

| Response selected | Correct? | Feedback |
|---|---|---|
| What she reports | No | Renée has described recent shedding, but she has not reported a separate diagnosis. Ask whether her part or hairline was already changing before this began, then keep that history distinct from any conclusion about another process. |
| What you observe | No | The findings at this visit do not establish another hair-loss process. A separate pattern or change over time could add evidence; for now, keep the possibility open rather than writing it as something you have observed. |
| What's still to work out | Yes | More than one process can be present, as the ‘low tide’ example showed. That possibility remains open here; questions about earlier thinning and consistent comparisons can help you notice a pattern the recent shedding does not explain. |

**Card 8:** Her part is wider than before

**Correct column:** Still to work out.

| Response selected | Correct? | Feedback |
|---|---|---|
| What she reports | No | At this first visit, Renée has not reported a widening part. That detail appears later in the course; do not add it to her present history simply because it would be useful to know. |
| What you observe | No | ‘Wider than before’ needs an earlier comparison, which you do not have at this visit. In the later Final check, photos taken the same way provide that comparison and make the change an observation. |
| What's still to work out | Yes | This has not been established at the first visit: there is no earlier photo to compare and Renée has not reported it. The later Final check shows how consistent documentation can change what you know. |

**Card 9:** How her hair will change from here

**Correct column:** Still to work out.

| Response selected | Correct? | Feedback |
|---|---|---|
| What she reports | No | Renée can tell you what she hopes or fears will happen, but that is different from knowing her future hair change. Record her concern while keeping the outcome open and agreeing what you will track. |
| What you observe | No | You can observe her hair today and compare it with later visits. You cannot observe a future outcome; explain what is common with temporary shedding, then use follow-up to see how her own picture develops. |
| What's still to work out | Yes | The course gives a reason for hope and patience with temporary shedding, not a promise about Renée’s outcome. Track shedding and visible fullness separately, and revisit the plan if the picture persists, worsens or changes. |

The two "trap" cards are deliberate: "feels rougher" (her report versus your finding) and "part is wider" (no comparison yet). They carry most of the teaching.

**Email fallback:** each card with its correct column and corresponding feedback.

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
- "Don't worry, everyone sheds a bit." "Everyday shedding is real, but Renée is describing a change from her usual. Starting with reassurance skips what that change means to her; asking what worries her most helps you choose an explanation she can use."
- **"I'm glad you told me. What worries you most about it?"** ✓ "This helps you learn whether she is most worried about thinning, regrowth or something else. Let her answer before explaining the cycle, so your knowledge responds to her concern instead of becoming a lecture."
- "That's really common with those shots." "This moves to a medication explanation before you have heard her history. The studies support a reported association, but they do not establish her cause; first make room for her concern, then build the timeline."
- "You should ask your doctor about that." "An assessment may help establish the cause, but there is useful work you can do now. Listen to her concern, clarify the timeline and explain the possible connection before deciding together what would help next."

**Moment 2.** *Renée: "Does it mean I'm missing vitamins?"*
- "Probably. Rough hair usually means low iron." "No particular texture identifies low iron or another deficiency. Renée’s appetite history gives nutrition a place in the conversation, while roughness through processed ends gives you a separate reason to explore the lengths’ care history."
- **"It tells us there's a change to look into, but it can't tell us whether a vitamin is missing. Nutrition and the hair's care history both matter, so we can look at both."** ✓ "This keeps both clues useful without making either a diagnosis. Ask what has changed in her usual eating and what her processed lengths have been through, so each clue leads to a more focused question."
- "Not at all. It's just from your relaxer." "The processed ends make service history relevant, but they do not establish that one explanation covers everything. Renée also has recent shedding and reduced appetite, which deserve their own questions rather than being dismissed."

**Moment 3.** *Renée: "What can we do here today?"*
- "Not much until you've seen a dermatologist." "Her existing lengths still benefit from skilled care while the cause is being clarified. Gentle detangling, appropriate heat and low-tension styling give today’s appointment a practical purpose, alongside clear notes for the next comparison."
- **"We'll detangle gently with plenty of conditioner from the ends, use heat only on dry hair and keep it low, and choose a style that doesn't pull. We'll also note what we've seen so we can compare next time."** ✓ "Each step addresses something you can influence: tangles and snags, heat exposure, styling tension and the quality of your follow-up. Explain that protecting her lengths is useful care even while the follicle-cycle question remains open."
- "I can do a scalp treatment that will help it grow back." "A gentle scalp service can offer comfort, but this promises a growth result the course does not support. Describe the service honestly and pair it with practical care for her lengths, without making regrowth the selling point."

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
  1. "that's definitely the medication". Feedback: "‘Definitely’ turns a possible connection into a confirmed cause. The studies and Renée’s history justify exploring the link; a better reply asks about timing and explains the appetite–intake–cycle pathway without claiming it proves her explanation."
  2. "My other client stopped taking hers and her hair came right back". Feedback: "This story suggests changing medication and promises a similar outcome from one person’s experience. Clients can have different histories and overlapping hair changes, so use her own timeline rather than another client’s result to guide the conversation."
  3. "You should try biotin". Feedback: "Nothing in this consultation establishes a need for biotin, and the lesson found no good evidence that extra biotin improves hair in healthy people. A useful response explores what changed instead of making a supplement the solution."

  Tapping a neutral phrase such as "Oh," shows: "That part's fine. Look for what could mislead her."
- After all three are found, the Pause & reveal rewrite box opens.
- **Email fallback:** the existing "Think it through" text.

---

## 8. Final check and Course check

### INTERACTIVE F-A · Compare the photos

**Current implementation:** the fictional later visit is presented with its stated comparison and three written reflections. No clinical photograph or invented before/after evidence is supplied. The paired illustration remains a recommendation in IMAGE_PLAN.md.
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
- A. Tell her it's TE and it should stop in about three months. "The timeline can fit delayed shedding, but it does not establish a diagnosis or a recovery date. First ask what changed and when, then explain the cycle in a way that leaves room for her individual history."
- B. Suggest she ask her prescriber about lowering the dose. "A dose change does not follow from the timing alone. First clarify the hair change and the months before it; those details can support a useful conversation with her prescriber if medication questions arise."
- **C. Ask when it started to feel different and what changed in the months before.** ✓ "You are building the timeline before choosing an explanation. The cycle delay makes earlier events relevant, so ask about changes in her body and daily life before the shedding became noticeable, then connect the details you actually learn."
- D. Tell her it's too early for the medication to be involved. "The course does not give a fixed onset rule for shedding during these treatments. Two dates alone cannot rule the medication in or out; ask about the full history rather than closing the question early."

**C2** A client says, "My friend lost loads of hair on the same medicine. Will I?" *(Module 2)*
- **A. "Studies report hair loss in a small share of people, but they can't predict what will happen for you. We can keep an eye on it together."** ✓ "This separates a group finding from her personal future and gives her something practical to do with the uncertainty. Ask what concerns her, explain the possible connection and agree how you will notice and record any change."
- B. "Probably. It's a known side effect." "Her friend’s experience and a reported side effect do not predict her outcome. Keep the evidence attached to the group studied, then explain what changes she could mention at future appointments without assuming they will happen."
- C. "No, that's too rare to worry about." "A low reported rate does not mean an individual client cannot experience a change. This answer also closes down her concern; acknowledge it, explain the limits of prediction and offer to follow what she notices."

**C3** Which of these is an observation rather than something the client reports? *(Modules 1, 3 and 4)*
- A. She says her ponytail feels thinner. "She is describing her own experience of her ponytail, which is useful to record in her words. An observation is something you establish yourself, such as a change visible in photographs taken consistently."
- B. She thinks it started after a fever in the spring. "This is her account of the timing and a possible earlier event. Add it to the history without treating the fever as a confirmed cause; it differs from a change you directly see in a comparison."
- **C. Her part looks wider than in the photo from her March visit, taken the same way.** ✓ "The earlier photograph gives ‘wider’ a basis for comparison, and taking both the same way makes the comparison meaningful. You can record the visible change while leaving its cause, or combination of causes, open."
- D. She's been under more stress at work. "Stress at work is part of the history she has shared, not a finding from examining her hair. Record when it changed and how she describes it, while keeping your visual observations separate."

**C4** A client has short broken pieces, mostly at the ends, and she had a lightening service six weeks ago. Where do you look first? *(Module 3)*
- A. Iron deficiency. "The short pieces and their location give you a more specific starting point than a nutrient guess. Explore what the processed lengths have been through; their appearance cannot establish iron deficiency."
- **B. The service and handling history of those lengths: likely breakage.** ✓ "Short pieces at the ends fit breakage along the shaft rather than release of whole hairs. The lightening history gives you a focused question about those lengths, which can guide gentler handling and service choices."
- C. Delayed shedding from the cycle. "The cycle explanation concerns whole hairs released from follicles; this clue describes short broken pieces. Start with the lengths’ history, while staying open to a separate shedding concern if she also reports whole strands coming away."
- D. Pattern hair loss. "Gradual thinning in a pattern is a different kind of clue from short pieces at processed ends. Here, the service and handling history best matches what you are finding; explore a separate pattern if one is also present."

**C5** Renée's shedding has eased, but her hair doesn't look fuller yet. What's the best explanation to give her? *(Module 4)*
- **A. Less shedding comes first. Getting back visible fullness takes longer.** ✓ "Less shedding and visible fullness tell you about different stages of change. Hair reflects earlier activity in the follicle, so fullness takes time; explain that difference and keep comparing both changes rather than promising a date."
- B. The regrowth hasn't worked. "Lack of immediate fullness does not establish that recovery has failed. The lesson separates reduced shedding from the later return of visible fullness, so track both and revisit the plan if the picture worsens or fails to improve."
- C. She needs a hair supplement to finish the job. "The lag in visible fullness does not establish a nutrient deficiency or a need for a supplement. Explain the two timelines first, then use her history and any new findings to decide what questions still need attention."

**C6** Which of these is an honest way to describe a product? *(Module 4)*
- A. "This serum will regrow what you've lost." "This promises a change in hair growth rather than describing a cosmetic effect. The course’s distinction is practical: recommend a product for the result it can honestly provide, such as helping thinning show less."
- B. "This scalp massage will restart your growth cycle." "This gives a comfort service a growth claim the course does not establish. A gentle scalp service can be presented for relaxation; it does not need a promise to restart follicles to have value in her appointment."
- **C. "These fibers help the scalp show through less."** ✓ "This describes a visible cosmetic effect without promising a change inside the follicle. It gives the client a clear reason to choose fibers while keeping expectations about shedding and regrowth separate."
- D. "This shampoo stops shedding." "A shampoo does not resolve the follicle-cycle shedding described in the lesson. Keep recommendations tied to what they can do for the hair or scalp, and explain how protecting existing lengths differs from changing the shedding process."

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

