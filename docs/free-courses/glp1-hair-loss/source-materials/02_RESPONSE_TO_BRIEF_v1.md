# Response to the GLP-1 free course brief and evidence check (28 Nov 2026)

**From:** Claude (course builder), for Brandon Rice (AIMT)
**Re:** `GLP1_FREE_COURSE_CLAUDE_BRIEF.md` and `GLP1_FREE_COURSE_EVIDENCE_CHECK.md`
**Status:** Teaching plan v1.1 is drafted and waiting for Brandon's approval. No lesson copy has been written.

I checked both documents line by line against the official library (`CLAIMS.csv`, 2,255 rows) and the named research packets. Every allowed claim ID from a library source exists and is `CLAIM_VERIFIED`, with use_status provisional. The evidence check's coverage table matches what I found, apart from the corrections in §4.

**How answers need to come back:** as CLAIMS.csv rows (claim ID plus text), or as Rick-verified packet claims (packet ID plus claim ID). Public-scan findings can't be used until Rick verifies them, as both documents say.

---

## 1. Endorsing the Rick sprint, with four additions
The evidence check's ten research questions (§4 there) are the right sprint. Please run them as written. The highest-value item is Q1, ingesting the labels. Four additions:

- **A1 · Ingest the non-GLP-1 packet claims the course uses.** The brief lists five packets as allowed, but none has rows in CLAIMS.csv. I'm citing their packet-level `CLAIM_VERIFIED` claims as "library ingest pending". Each one must be ingested before publication, or its sentence comes out.

  | Packet | Claims | Used for |
  |---|---|---|
  | HLPSYCH | c02, c06, c08 | Distress is real and can't be judged from the chair (Lesson 3) |
  | WETMECH | c01, c02, c05, c11 | Gentler wet detangling, including tightly curled hair (Lesson 4) |
  | HEATFIBER | c01, c10, c13 | Less heat on damp hair; heat protectants (Lesson 4) |
  | CAMO | CLAIM-CAMO-02, -11, -17 | Camouflage is cosmetic; the line between a cosmetic and a drug (Lesson 4) |
  | REFERRAL | c02, c04, c12, c16 | Referral cues; stylists are often asked about hair loss; clinicians rule out other causes (Lessons 3–4) |

- **A2 · Ingest the GLP1WL claims that aren't label-based:** c06, c11, c14, c15, c17. Note that c11 is the only verified source for the brief's Lesson 2 line "the leading explanation is delayed shedding related to rapid weight loss and lower intake". The brief's allowed list doesn't include it. If it isn't ingested, Lesson 2 has to soften that line.
- **A3 · A brand ↔ generic reference claim.** Ozempic, Wegovy and Rybelsus (semaglutide); Mounjaro and Zepbound (tirzepatide); Saxenda (liraglutide), with their approved uses. Lesson 2 needs it to teach that these are all the same conversation. It can probably come out of the Q1 label ingest.
- **A4 · Two wording sign-offs:**
  1. The single timing line "often around two to three months, though timing varies" (Shrivastava c01: 2–3 months; Liyanage c01: 3–4 months; this matches HLS Module 2).
  2. Whether low-tension styling and density-minded cutting can stand as *AIMT practice guidance*, or need verified claims from the traction packet.

## 2. What the course will do until the sprint lands
- **Lessons 1, 3 and 4** can be drafted now from the library plus the A1 packet claims. Brandon decides (B9).
- **Lesson 2's figures** wait for Q1 and A2. That means label rates, "more often in women" and "tracks weight lost" (all in `GLP1WL-c01`, `c02`, `c20`, which are label-based), plus the "leading explanation" line (`c11`). If Lesson 2 is drafted early, it will carry visible `[NEEDS RICK]` flags.
- **Flagged and not stated, whatever the sprint finds,** unless Rick verifies careful wording:
  - onset week after starting or escalating a dose (c10 `DISCOVERED`);
  - recovery or regrowth after weight stabilizes, a dose change or stopping (c12 `DISCOVERED`, gap 3);
  - a drug-vs-weight-loss split (gap 2);
  - textured-hair dryness (c09, industry survey);
  - survey percentages (c08, SCOP-GLP1);
  - protein targets or supplement protocols.
- **Compounded products** get no content, unless Q4 verifies the FDA statements. Then Lesson 2 gets one sentence: compounded versions aren't the same as the approved, labeled drugs, and questions belong with the prescriber. It will make no claim about a hair-loss difference.

## 3. One item to send over
**The 2 November idea cards:** `production/queue/1-candidate/2026-11-02-AIMT-glp1-clients-shedding.md` and `2026-11-02-AIMT-stop-biotin-for-shedding.md`. They're on the Proofline box, not on this machine. Please send their text, so Lesson 3's chair script and the guide's biotin box build on them instead of diverging. I understand they aren't verified research.

## 4. Corrections to the evidence check
1. **Bariatric timing.** The coverage table says post-bariatric hair loss "usually starts about 3–4 months after surgery" and cites the Zhang 2021 library claims. That timing isn't in Zhang c01–c03. It's only in packet claim `GLP1WL-c15`. That's one more reason for A2.
2. **Exogen.** The table and outline list exogen as a fourth phase in the cycle, following `natarelli--c01`. HLS Module 2 v1.5 deliberately teaches exogen as the release of the old hair, not a fourth phase. The free course follows Module 2.
3. **Course name.** The outline's close says "AIMT's Hair Loss Specialist path". On 29 Nov Brandon named the paid course **Hair Loss & Scalp Certification**, and that name is now on the live /courses page. "Hair Loss Specialist" shouldn't appear in course copy.
4. **Library claims cited in the evidence check but missing from the brief's allowed list:**
   - `kim-scalp-massage-stress-hormone-2016--c01, c03`
   - `bergfeld-ccjm-shedding-guide-2026--c02`
   - `mysore-te-consensus-india-2019--c04`

   I've asked Brandon whether to allow the first two. I'm leaving out Mysore, because it opens the nutrition door.

## 5. Owner decisions (with Brandon; listed for context, no action needed)
- **CTA.** The name is now set. `/hair-loss-certification` isn't live, so the URL and offer stay TBD.
- **Delivery format.** Web pages behind an email opt-in, email only, or both.
- **Scope line wording.**
- **Dose dependence.** Whether to keep Gupta c05 out of student copy. The recommendation is to leave it out.
- **Media.** One real-model detangling video, or illustrations only.
- **Allowing GLP1WL and the extra library claims, and lesson sequencing.**

---

**What I need back, in priority order:**
1. The sprint: evidence check Q1 (labels) and Q2 (onset and recovery wording), plus A2 and A3. This unblocks Lesson 2.
2. The text of the 2 Nov idea cards (§3). This keeps Lesson 3 consistent.
3. The A1 ingest. This is needed before publication.
4. The remaining evidence check questions, and the A4 sign-offs.
