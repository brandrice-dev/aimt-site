# GLP-1 Free Course: Evidence Check

**Prepared:** 28 November 2026, America/New_York  
**Status:** Read-only library audit plus a public scan. Nothing claimed, submitted, approved, or sent to Rick.  
**Question:** Does AIMT already have enough verified research to build a free stylist course on GLP-1 / weight-loss drugs and hair loss, or does Rick need a focused sprint first?

---

## How this was checked

- Searched `/workspace`, `/home/box`, and the Hair Loss Specialist course package at `/workspace/exports/AIMT_Hair_Loss_Specialist_Course_Package_2026-11-28/05_research`.
- Treated `05_research/library/CLAIMS.csv` as the authority for claim status, per the package README. As of the 22 November 2026 export: 2,255 claims, 2,051 `CLAIM_VERIFIED`, all relevant ones still `use_status: provisional`. Provisional is not `AIMT_APPROVED`.
- Also read Rick's horizon-scan packet `AIMT-RF-2026-11-03-GLP1WL` (researched 3 November 2026, 08:28 ET): 35 sources, 21 claims, 12 packet-level `CLAIM_VERIFIED`, evidence strength **mixed**. Many of those sources and claims were never ingested into `CLAIMS.csv` / `SOURCES.csv`.
- Called `list_learning_gaps` and `list_research_gaps` on the AIMT Research Harvester (read-only). Both returned **no active gaps** on 28 November 2026. Nothing was claimed or submitted.
- Related publish-lane work already exists as an unpublished candidate, not a course: `/workspace/aimt-chief-of-staff/production/queue/1-candidate/2026-11-02-AIMT-glp1-clients-shedding.md` (and the paired biotin card). It was written the day before the GLP-1 packet, from a thinner library (Gupta SR + Natarelli only), and is not AIMT-approved.

**Coverage labels used below**

| Label | Meaning |
|---|---|
| **VERIFIED IN RICK'S LIBRARY** | At least one `CLAIM_VERIFIED` row in `CLAIMS.csv` covers the point. File path and claim IDs are cited. Still provisional, not AIMT-approved. |
| **PARTIAL** | Some of the point is verified, but a course-critical piece is missing, only packet-level, `DISCOVERED`, or a general TE/nutrition proxy rather than GLP-1-specific. |
| **NOT COVERED** | No verified library claim, and the Nov 3 packet also did not establish it. |

Public findings in section 2 are labeled **for Rick to verify**. They are not library evidence and must not be written into a course as fact.

---

## 1. Coverage table

| Course topic | Status | What the library actually holds | Cite |
|---|---|---|---|
| Hair cycle and anatomy | **VERIFIED IN RICK'S LIBRARY** | Anagen, catagen, telogen, and exogen; independent follicle cycling; typical scalp anagen length; ~9% of scalp follicles in telogen at a given time; premature anagen exit described as telogen effluvium. This is the same foundation already used in Hair Loss Specialist Module 2. | `CLAIMS.csv`: `20230123-natarelli-hair-growth-cycle--c01, c08–c12`; `20220512-lin-hair-follicle-morphogenesis--c02`; `headington-telogen-effluvium-1993--c01`. Packet: `research-packet-AIMT-RF-2026-10-24-ANAGEN.json`. Draft teaching: `03_modules/module_02_Living_Follicle_EDITORIAL_APPROVED_CLINICAL_HOLD/MODULE_02_REVIEW_PACKAGE_v1.5.md`. |
| Telogen effluvium after rapid weight loss | **VERIFIED IN RICK'S LIBRARY** | TE can follow rapid weight loss or reduced protein intake; caloric or nutritional deficiency can affect hair structure, growth, and pigmentation. Acute TE is taught as abrupt generalized shedding of club hairs, often around 2–3 months after a trigger (timing varies; this is clinical teaching, not a primary measurement). Post-bariatric hair loss is common (pooled incidence 57% in Zhang 2021) and usually starts about 3–4 months after surgery. The classic Goette 1976 "crash dieters" series is in the Nov 3 packet only — not ingested into `CLAIMS.csv`. | `20230123-natarelli-hair-growth-cycle--c13`; `shrivastava-diffuse-hair-loss-female-2009--c01, c02, c03`; `liyanage-sinclair-te-review-2016--c01`; `zhang-hair-loss-bariatric-surgery-meta-2021--c01–c03`; `landells-canadian-te-algorithm-2025--c01`. Packet claims c14, c15, c17 (`AIMT-RF-2026-11-03-GLP1WL`). Delayed-shedding wording already settled for Module 2: `05_research/rick_module_briefs/module-02-rick-items-2026-10-15.md`. |
| GLP-1-specific shedding: incidence, timing, FDA labels, trials and cohorts | **PARTIAL** | The official library has four ingested GLP-1 sources, all `SOURCE_VERIFIED` / `CLAIM_VERIFIED` (provisional): Gupta 2026 systematic review (24 of 133 studies; highest reported rates with semaglutide and tirzepatide; TE and AGA the usual subtypes when classified; causality not established); Cheng 2026 meta-analysis (9 interventional studies; pooled RR 3.25; event rate about 3.9%; abstract-level read); Tang 2026 target-trial emulation in type 2 diabetes (HR 1.37 vs SGLT-2 inhibitors, 1.68 vs DPP-4 inhibitors; low absolute risk; attenuated after calibration); Vidal 2026 TriNetX cohort (12-month aOR 1.40 for non-scarring hair loss, 1.76 for TE, 1.64 for AGA). Rick already read the US labels for Zepbound, Wegovy, Mounjaro, Saxenda, and Ozempic/Rybelsus on 3 November and packet-verified trial rates (Wegovy 3% vs 1% adults, 4% vs 0% adolescents; Zepbound 4–5% vs 1%; hair loss associated with weight reduction and much more common in women). **Those label sources were never added to `CLAIMS.csv` or `SOURCES.csv`.** The Wegovy file he read is a 23 April 2024 openFDA record; he already flagged that a newer Novo Nordisk revision might differ. Onset timing after starting a GLP-1 is packet-level `DISCOVERED` only (c10). Observational studies disagree (packet contradiction C1). Self-report surveys report far higher rates than trials (c08, contradiction C3). Compounded products are not covered (see below). | Library: `gupta-glp1-hair-loss-sr-2026--c01–c06`; `cheng-glp1ra-hair-loss-meta-2026--c01–c02`; `tang-glp1ra-hair-loss-t2d-target-trial-2026--c01–c02`; `vidal-glp1ra-hair-loss-trinetx-2026--c01–c02`. Packet: `05_research/packets/research-packet-AIMT-RF-2026-11-03-GLP1WL.json` claims c01–c11, c20; label files he read live in `/workspace/aimt-daily-2026-11-03/verify/` (`label_Wegovy.json` effective_time 20240423; `label_Zepbound.json` 20260828). |
| Protein, iron, zinc, and biotin nutrition links | **PARTIAL** | Strong general and post-bariatric coverage; almost no GLP-1-specific nutrition claims in the library. **Protein:** TE can follow reduced protein intake (`natarelli--c13`); Indian TE consensus allows a protein-rich diet only if deficiency is established (`mysore-te-consensus-india-2019--c04`). No verified protein target for GLP-1 users. **Iron / ferritin:** associations are real and contested. Zhang 2021: post-bariatric hair loss associated with lower zinc, folic acid, and ferritin, not serum iron or B12. Trace-element meta-analysis: lower ferritin in TE vs controls, high heterogeneity. Other iron reviews conflict and do not support universal supplementation without anemia. **Zinc:** associated with post-bariatric loss in some cohorts; findings differ between studies (packet c16, contradiction C6). **Biotin:** well covered and not supportive of routine use. Yelich 2024: only three studies; the one placebo-controlled trial (1966, small, 4 weeks) found no difference; evidence of benefit is limited to rare deficiency states. NIH: deficiency is rare in people eating a mixed diet; hair claims rest on case reports in a rare childhood condition. FDA: high-dose biotin can falsify lab tests, including troponin (one reported death) and thyroid tests. One sleeve-gastrectomy cohort found biotin supplements did not significantly reduce hair loss (packet c19, `DISCOVERED`). No RCT of supplementation to prevent hair loss after bariatric surgery or with GLP-1 therapy (packet gap 5). | Protein: `20230123-natarelli-hair-growth-cycle--c13`; `mysore-te-consensus-india-2019--c04`. Iron/zinc: `zhang-hair-loss-bariatric-surgery-meta-2021--c02`; `te-trace-elements-srma-2026--c02, c05`; `treister-goltzman-iron-nonscarring-alopecia-srma-2022--c01–c02`; `olsen-iron-deficiency-fphl-cte-2010--c01–c02`; `trost-iron-deficiency-hair-loss-2006--c01–c03`; `kantor-ferritin-alopecia-women-2003--c01`; `pcds-alopecia-overview-2026--c04`. Biotin: `yelich-biotin-hair-evidence-review-2024--c01–c03`; `nih-ods-biotin-factsheet-2022--c01–c03`; `fda-biotin-safety-communication-update-2019--c01–c03`; `trueb-serum-biotin-women-hair-loss-2016`; packet `AIMT-RF-2026-10-30-BIOTIN.json` and `AIMT-RF-2026-10-28-SUPPL.json`. |
| Whether the shedding is reversible | **PARTIAL** | Acute TE is described as self-limited, resolving in 3–6 months if the trigger is removed or treated; chronic TE has a less certain prognosis (`shrivastava--c02`). That is general TE teaching, not a GLP-1 follow-up study. Packet claim c12 is **`DISCOVERED`**: "Reversibility of GLP-1-associated hair loss has not been measured prospectively. Reviews expect TE-type loss to regrow over several months…" Packet gap 3: no follow-up data on recovery after GLP-1-associated hair loss, or after dose change or discontinuation. A few case reports describe improvement rather than loss (c13, `DISCOVERED`; contradiction C4). | `shrivastava-diffuse-hair-loss-female-2009--c02`; packet c12, c13, gap 3. |
| Differentiating it from androgenetic alopecia and other causes | **PARTIAL** | Solid general tools: TE vs pattern loss, trichoscopy clues, the fact that a TE episode can unmask latent AGA, and guidance that chronic TE often needs a biopsy to separate it from AGA. The GLP-1 literature itself reports both TE and AGA as coded outcomes (Gupta c03; Vidal aORs for both). Hair-specialist reviews agree causality is not established; the leading explanation is TE triggered by rapid weight loss, not a proven direct follicle toxin (packet c11, `CLAIM_VERIFIED` at packet level, not ingested as a standalone claim). Stylists still cannot diagnose either condition, and the library does not give a GLP-1-specific differentiation protocol. | `liyanage-sinclair-te-review-2016--c02`; `galal-postpartum-te-unmasking-2024--c01–c04`; `bergfeld-ccjm-shedding-guide-2026--c02`; `aad-hair-shedding-vs-loss-page--c01`; `gupta-glp1-hair-loss-sr-2026--c03`; `vidal-glp1ra-hair-loss-trinetx-2026--c01`; packet c06, c11. |
| When to refer | **VERIFIED IN RICK'S LIBRARY** (general referral skill; not a GLP-1-specific rule) | Module 1 and the 21 October referral packet already cover this: suspected scarring, diagnostic uncertainty, rapidly progressing or distressing loss, and suspicious lesions are reasons to involve a physician. Knowing when to bring a physician in is framed as a professional skill. No GLP-1-specific referral criteria exist, and none are needed if the course uses the existing general rule once: persistent, patterned, painful, scarring, or otherwise uncertain change belongs with a prescriber or dermatologist. | Packet `research-packet-AIMT-RF-2026-10-21-REFERRAL.json` c01–c04, c08; `pcds-alopecia-overview-2026--c01–c02`; Module 1 review package in `03_modules/module_01_Your_Lane_EDITORIAL_APPROVED_CLINICAL_HOLD/`. |
| Client communication | **PARTIAL** | The library documents that shedding is distressing (TE is associated with impaired quality of life and higher stress, anxiety, and depression scores) and that clinician-rated severity is a poor guide to how much it bothers someone. There is **no study** of how stylists, barbers, trichologists, or head-spa practitioners encounter this presentation (packet c21, `DISCOVERED`; gap 7). A 3-line chair script exists only as an unpublished idea-card draft (2 November), written before the GLP-1 packet, and is not verified research. | `research-packet-AIMT-RF-2026-11-01-HLPSYCH.json` c01, c06, c08; packet c21; idea card `aimt-chief-of-staff/production/queue/1-candidate/2026-11-02-AIMT-glp1-clients-shedding.md`. |
| Salon-side options: gentle handling | **PARTIAL** | Wet-state and heat-styling mechanics are well verified: wet hair is weaker, breakage comes mainly from tangles and friction, tightly curled hair is more prone to grooming damage, and heat on damp hair is more destructive. That supports teaching gentler shampooing, detangling, and heat — as shaft protection, not as a treatment for shedding. Nothing in the library tests these practices in GLP-1 clients. | Packets `AIMT-RF-2026-10-20-WETMECH.json` (c01, c02, c11) and `AIMT-RF-2026-10-19-HEATFIBER.json`. |
| Salon-side options: styling for density | **PARTIAL** | Camouflage (fibers, powders, wigs, toppers, scalp micropigmentation as a cosmetic tattoo) is covered at awareness level, including limits, scalp issues under wigs, and the fact that these do not grow hair. Not studied in a GLP-1 population. | Packet `research-packet-AIMT-RF-2026-11-07-CAMO.json`. |
| Salon-side options: scalp care and head spa as support | **PARTIAL** | There is verified, limited evidence that short scalp massage can raise local blood flow and, in a tiny device-massage study of 9 healthy men, increase hair thickness — with industry funding, no AGA population, and a possible short-term shed. Head-spa techniques have been studied for relaxation (pulse-rate reduction), not for TE or GLP-1 shedding. Aggressive massage after minoxidil has been linked to acquired trichorrhexis nodosa in a case report. The honest course line is: a gentle, comforting scalp service can support the client; it is not a treatment for this shedding. | `koyama-scalp-massage-2016--c01–c09`; `soga-scalp-massage-bloodflow-2014--c02`; `mannari-head-spa-massage-2018--c01`; `kim-scalp-massage-stress-hormone-2016--c01, c03`; `chen-acquired-tn-scalp-massage-minoxidil-2025--c01`. |
| What is not supported (supplements claimed to stop it, especially biotin) | **VERIFIED IN RICK'S LIBRARY** (general supplement evidence; no GLP-1 supplementation trial) | Routine biotin for shedding in people without a documented deficiency is not supported. High-dose biotin can interfere with lab tests. Branded hair supplements have mostly manufacturer-funded, short-term trials; independent reviewers call for better research. Excess selenium can cause hair loss. The course can teach stylists not to recommend a "GLP-1 hair" supplement or to tell a client to start, stop, or change a medication. | `yelich-biotin-hair-evidence-review-2024`; `nih-ods-biotin-factsheet-2022`; `fda-biotin-safety-communication-update-2019`; packets `AIMT-RF-2026-10-30-BIOTIN.json` and `AIMT-RF-2026-10-28-SUPPL.json` (including selenium harm, c07); unpublished candidate `2026-11-02-AIMT-stop-biotin-for-shedding.md`. |
| Compounded / unapproved semaglutide or tirzepatide and hair loss | **NOT COVERED** | No library source on compounded GLP-1 products and hair. The only "compounded" sources in `CLAIMS.csv` are about compounded menopausal hormone therapy (ACOG), which is off-topic. | — |

**Bottom line on coverage.** The anatomy, delayed-shedding / TE-after-weight-loss, biotin caution, general referral, gentle handling, and camouflage lessons can be drafted against the existing library. The GLP-1-specific lesson — incidence, labels, timing, reversibility, compounded products, and a chair script — is only partly in the official library. Rick already did the hard first pass on 3 November; the official library only absorbed four of those sources.

---

## 2. Public scan of thin or missing items

**For Rick to verify. Not library evidence. Do not write these into a course as fact.**

### 2.1 Current FDA labels — likely newer than what Rick ingested

Rick's packet-verified rates (Wegovy 3% vs 1%; Zepbound 4–5% vs 1%; female excess; "associated with weight reduction") still appear on current DailyMed / FDA label pages, but the **Wegovy record he actually read is dated 23 April 2024**. Current public label language is more detailed and includes a higher-dose figure that was not in that file:

- **Wegovy (semaglutide) 2.4 mg:** hair loss 3.3% vs 1% placebo in a pool of studies 2, 3, and 4 (4% in women vs 0.9% in men on drug; 2% vs 0 on placebo). Pediatric trial: 4% vs 0%. The label now states that hair-loss reactions "were associated with weight reduction." In trials of **Wegovy 7.2 mg**, hair loss was reported in 5.8% (8.4% female, 0.2% male) vs 3.3% on 2.4 mg and 1.0% on placebo; some 7.2 mg events led to dose reduction, interruption, or discontinuation.  
  Sources for Rick: [DailyMed Wegovy](https://dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=ee06186f-2aa3-4990-a760-757579d8f77b); FDA SrLC / NDA review language at [accessdata.fda.gov](https://www.accessdata.fda.gov/scripts/cder/safetylabelingchanges/index.cfm?DrugNameID=2711&event=searchdetail.page) and [215256Orig1s031.pdf](https://www.accessdata.fda.gov/drugsatfda_docs/nda/2026/215256Orig1s031.pdf).
- **Zepbound (tirzepatide):** hair loss 5% (5 mg), 4% (10 mg), 5% (15 mg) vs 1% placebo; listed among the most common adverse reactions (≥5%). "Associated with weight reduction." 7.1% of women vs 0.5% of men on drug; no Zepbound-treated patient discontinued for hair loss in that pool.  
  Sources: [DailyMed Zepbound](https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=487cd7e7-434c-4925-99fa-aa80b1cc776b); [Sept 2025 label PDF](https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/217806s031lbl.pdf).
- Rick also read Mounjaro, Saxenda, and Ozempic/Rybelsus labels (alopecia under postmarketing on several of these). Those files are in `/workspace/aimt-daily-2026-11-03/verify/` but not in `SOURCES.csv`. They should be re-checked for any wording change since 3 November.

This is the single highest-value ingest for the course: label rates are the cleanest, most defensible numbers, and they already support the "low single digits in trials, more often in women, tracks weight lost" framing.

### 2.2 Reviews and cohorts already in Rick's packet, still not in the official library

These were found and partly read on 3 November. They remain useful, and some may have full text that was not reviewed:

- Viquez Burboa et al., 2026, *Skin Appendage Disorders* meta-analysis, DOI [10.1159/000553070](https://doi.org/10.1159/000553070). Pooled OR 1.40 for non-scarring alopecia; aOR 1.76 TE and 1.64 AGA at 12 months; AA not significant. Rick flagged that some subtype estimates may simply repeat the Vidal TriNetX numbers (packet c05, `DISCOVERED`).
- Branyiczky et al., 2026, "Effects of GLP-1 Receptor Agonists on Hair Loss and Regrowth," PMC [PMC13067326](https://pmc.ncbi.nlm.nih.gov/articles/PMC13067326/). Of patients with reported hair outcomes, 1.6% had hair loss and 0.008% had regrowth; latency "not well described." Open access; already in the packet.
- Piraccini et al., 2026 review, DOI [10.1007/s13555-026-01792-0](https://doi.org/10.1007/s13555-026-01792-0). Packet notes Pierre Fabre funding.
- Gupta FAERS 2026, Argobi 2026 survey, Olivero 2026 industry survey, Kim VigiBase 2025, Lee and Kim FAERS 2026, Neubauer tirzepatide TE 2025, Nakhla 2024 (null vs other diabetes drugs). Inconsistent drug-to-drug comparisons and frequency estimates are already logged as contradictions C2 and C3.

A 2026 *Journal of Dermatologic Science and Cosmetic Dermatology* review also surfaced in the public scan ([10.1016/j.jdrv.2026.07.002](https://doi.org/10.1016/j.jdrv.2026.07.002)) and a JID abstract on "temporal–phenotype signatures" ([S0022-202X(26)01750-1](https://www.jidonline.org/article/S0022-202X(26)01750-1/abstract)) claiming onset around 10–18 weeks — **for Rick to verify**; not in the library.

### 2.3 Recovery and reversibility — still no prospective measurement

Public dermatology pages and journalism describe GLP-1-related shedding as typical telogen effluvium that often improves over months after weight and nutrition stabilize (often quoted as 3–6 months of shedding and 6–9 or 6–12 months to visual recovery). Examples, all **for Rick to verify**:

- [AAD: How can GLP-1 drugs affect my skin, hair, and nails?](https://www.aad.org/public/everyday-care/skin-care-secrets/prevent-skin-problems/glp1-drugs-and-side-effects) (reviewed by board-certified dermatologists; last updated 17 February 2026). Attributes thinning mainly to sudden weight loss (TE), also mentions reduced protein/nutrient intake, and says the drugs "may also have a direct effect." Advises not to stop medication without a physician, and to see a dermatologist to name the type of loss. **Not in the library.**
- [AAD: Do you have hair loss or hair shedding?](https://www.aad.org/public/diseases/hair-loss/insider/shedding) — already in the library as `aad-hair-shedding-vs-loss-page` for the 50–100 hairs/day figure. Also states that shedding after a 20-pound-or-more loss is common, is usually noticed a few months later, and "within six to nine months, the hair tends to regain its normal fullness" if the stressor eases. The GLP-1-specific application of that sentence has not been verified as a claim.
- Cleveland Clinic and CNN explainers (2025) make the same TE-is-usually-temporary point and note that some people can enter chronic TE lasting more than six months.

None of these are a prospective trichogram or phototrichogram study of people starting GLP-1 therapy. Rick's gap 1 still stands: a Rick sprint is unlikely to "solve" reversibility with a definitive number; it can probably verify careful wording ("reviews and dermatology organizations expect typical TE-type shedding to ease over months if the trigger settles; recovery after GLP-1-associated shedding has not been measured in a prospective hair-count study").

### 2.4 Compounded and unapproved GLP-1 products

No public study was found that isolates hair-loss rates on compounded vs FDA-approved semaglutide or tirzepatide. What does exist is FDA safety communication, **for Rick to verify** as a scope/safety point, not a hair claim:

- [FDA's concerns with unapproved GLP-1 drugs used for weight loss](https://www.fda.gov/drugs/drug-alerts-and-statements/fdas-concerns-unapproved-glp-1-drugs-used-weight-loss). Compounded drugs are not FDA-reviewed for safety, effectiveness, or quality. As of 31 May 2026, FDA reports 990 adverse-event reports associated with compounded semaglutide and more than 730 with compounded tirzepatide; many events resemble those of approved products, and compounding pharmacies are not all required to report. Dosing errors and above-label dosing are documented.
- [FDA alert on dosing errors with compounded injectable semaglutide](https://www.fda.gov/drugs/human-drug-compounding/fda-alerts-health-care-providers-compounders-and-patients-dosing-errors-associated-compounded).

A course can, after verification, say that compounded products are not the same as the approved labeled drugs, and that any hair question still belongs with the prescriber — not that compounded versions "cause more shedding."

### 2.5 SCOP-GLP1 / EADV 2026 survey — high rates, weaker design

This was the news hook for the 2 November idea card and was correctly marked **not in Rick's library** at that time. It is still not in `SOURCES.csv`. Public reports, **for Rick to verify**:

- Healio, 2 October 2026, on Piraccini et al., AS-1799, EADV Vienna: 575 GLP-1 users vs 1,329 controls with diabetes and/or obesity. New-onset hair loss 26.1% vs 11.6%; hair/scalp involvement 50.4% vs 33.5%. Researchers stated the design does **not** establish causation. [Healio article](https://www.healio.com/news/dermatology/20261002/glp1-use-associated-with-nail-detachment-hair-loss).
- A related nail analysis is now a *British Journal of Dermatology* letter: [doi.org/10.1093/bjd/ljag487](https://academic.oup.com/bjd/advance-article/doi/10.1093/bjd/ljag487/9051282). Self-reported, online panels; after adjustment, some nail associations shrank; a new-onset sensitivity analysis moved toward the null. Industry interest: Pierre Fabre / Ducray also issued a press release promoting a supplement. Those percentages must not be used as incidence.

A Rick sprint would likely find enough to **cite the existence of the survey and its limits**, not enough to treat 26% as the rate.

### 2.6 Protein intake during GLP-1 weight loss

No trial was found that tests a protein target as prevention for GLP-1-associated shedding. Expert dermatology commentary (e.g. [Practical Dermatology, "GLP-1-based Therapy and Hair Loss"](https://practicaldermatology.com/topics/hair-nails/glp-1-based-therapy-and-hair-loss/70057/)) suggests individualized protein in the roughly 1.2–1.6 g/kg/day range during active weight loss and a standard multivitamin when intake is uncertain. The AAD page also mentions protein, vitamins, and a standard multivitamin, and one quoted dermatologist recommends slower weight loss for people already prone to hair loss. **For Rick to verify** whether any of that is close enough to a citable source, or whether the course should stay with the already-verified line: reduced protein intake can contribute to TE, and nutrition questions belong with the client's clinician.

### 2.7 Salon-side options in this population

A Europe PMC search in Rick's 3 November cycle found no stylist, salon, trichologist, or head-spa study of this presentation. The public scan did not change that. There is enough general evidence to teach gentle handling and cosmetic density styling as support. There is not enough to claim that a head spa treatment, oil, device, or supplement stops GLP-1-related shedding.

### Will a Rick sprint find enough?

Yes — enough to write a careful, honest free course. No — not enough to promise a precise onset week, a recovery date, a drug-vs-weight-loss split, or a stylist protocol proven in this population. The evidence base is already large and contested (mixed strength, seven logged contradictions). The sprint's job is to ingest what Rick already verified, update the Wegovy label, close or formally retire the open full-text follow-ups, and write tight, scoped claims the course can use.

---

## 3. Proposed free course outline

Working title: **When a Client's Hair Changes on a Weight-Loss Medication**  
Audience: licensed stylists and other salon professionals.  
Length: four short lessons plus a downloadable client conversation guide. About 20–30 minutes total.  
Funnel role: lead magnet and a natural bridge into the Hair Loss Specialist course, not a substitute for it.

**Framing rule.** Lead with what the stylist can do: notice early, listen well, keep the service gentle, and help the client feel taken care of during a distressing change. Scope gets at most one confident, positive line: knowing when to involve a client's prescriber or a dermatologist is a professional skill, and it builds trust. Do not open with what stylists are "not allowed" to do. No medical or diagnosis claims. No "mastery." No "unlock." No income claims. No advice to start, stop, or change a medication. No supplement pitch.

### Lesson 1 — How hair grows, and why shedding can show up months later

Use the already-verified Module 2 core: follicles cycle independently through anagen, catagen, telogen, and exogen; a change that moves many follicles out of growth today does not show up as shedding today. Extra shedding often appears around two to three months after a trigger, though timing varies. Rapid weight loss and a drop in protein intake are documented TE triggers. Goal: the stylist can explain the delay calmly, without diagnosing.

### Lesson 2 — What is known about GLP-1 medicines and hair

Cover approved drugs by class and examples (semaglutide, tirzepatide, liraglutide; brand names only as recognition). After Rick's sprint: trial and label rates in the low single digits, more often in women, associated with the amount of weight lost; observational studies show a modest excess of coded non-scarring loss; self-report surveys run much higher and are weaker evidence; causality is not established; the leading explanation is TE related to rapid weight loss and lower intake, which can sit on top of pattern loss already underway. One careful sentence on compounded or unapproved products, if Rick verifies the FDA material: they are not the same as the labeled drugs, and questions about them belong with the prescriber. Do not quote SCOP-GLP1 or survey percentages unless Rick verifies a conservative, caveated use.

### Lesson 3 — How to talk with a client who is shedding

Start with noticing and listening. The change is often frightening; quality-of-life burden is real, and how much it bothers someone is not something you can judge from the chair. A short, empowering script (to be finalized after Rick's sprint, building on the unpublished 2 November draft): thank them for telling you; explain that shedding after a big body change is something researchers and dermatologists are studying, and that it often follows the hair cycle's delay; offer to keep the service gentle and to help with styling for fullness; encourage them to share what they are seeing with the clinician who prescribed the medication, or a dermatologist, because that is how they get a clear plan. Never "stop your shot." Never "I know what this is." Never "take this gummy."

### Lesson 4 — What you can actually do to help, and what does not hold up

- **Do:** gentle wet detangling and less heat on damp hair; density-minded cutting and styling; fibers, toppers, or other camouflage if the client wants them, presented as cosmetic support; a comfortable, low-traction scalp service. Head spa can be offered as comfort and scalp care, not as a treatment for this shedding.
- **Don't claim:** that a salon treatment, biotin gummy, or "GLP-1 hair kit" will stop it. Biotin is not supported for shedding in people without a documented deficiency, and high-dose biotin can interfere with blood tests — a safety point the stylist can flag so the client tells their clinician before lab work.
- **One referral line:** if the change is painful, scarring, patchy, rapidly worsening, or simply unclear, helping the client get to a physician is part of doing the job well.

### Downloadable: Client Conversation Guide

One page, printable, for the stylist (not a client handout that looks clinical):

1. Notice and name what you see in ordinary language ("I'm seeing more shed in the basin than at your last visit").
2. Three lines to say, and three not to say.
3. Service adjustments (gentle handling, styling for fullness, optional camouflage).
4. What to log, with consent, if the client wants notes to share with their clinician.
5. The single referral cue, worded as a professional next step.
6. A short "if they ask about biotin or hair supplements" box.
7. A close that points, without pressure, to AIMT's Hair Loss Specialist path for stylists who want the fuller consult skill.

---

## 4. Recommendation and research questions for Rick

**Recommendation: yes, run a focused Rick sprint before this course is written or offered.**

This is a gap-fill and library-ingest sprint, not a from-scratch topic. Rick already chose this subject for the 3 November horizon scan because the Hair Loss Specialist plan needed it (Modules 5.2 and 5.4) and the library then held only Gupta 2026. The literature is large enough to teach from, and the marketing case is strong: stylists are already being asked about this, it feeds the second rung of the ladder, and almost no one is teaching the chair conversation well.

What is not safe to skip: the official library still lacks the FDA label claims, onset and recovery remain unverified, compounded products are uncovered, and the highest-profile 2026 survey is still outside the library. A course written only from the four ingested papers would under-use evidence Rick has already read. A course written from the public scan would over-claim.

Do not point Rick at anatomy, delayed TE after weight loss, biotin, general referral, or gentle-handling mechanics — those are already verified. Point him at the ten questions below.

### Research questions for Rick

1. **Ingest and update the FDA labels.** Verify and add to the official library the current US prescribing information for Wegovy (including any 7.2 mg data), Zepbound, Mounjaro, Saxenda, and Ozempic/Rybelsus: exact hair-loss or alopecia rates, table vs postmarketing placement, "associated with weight reduction" language, sex split, pediatric figures, and discontinuations. Compare each to the files you read on 3 November 2026 (`label_Wegovy.json` is effective_time 20240423). What, if anything, changed?

2. **Onset and course.** After a person starts or escalates a GLP-1 or related incretin drug, when does shedding typically begin, how long does it last, and what follow-up exists after weight stabilizes, the dose changes, or the drug is stopped? Packet claims c10 and c12 are still `DISCOVERED`, and gap 3 (no recovery follow-up) is still open.

3. **Drug effect vs weight loss.** Does any primary study, with full text in hand, separate a direct drug effect from the speed and magnitude of weight loss (weight-matched or weight-change-adjusted analyses)? Please retrieve or retire the follow-ups you listed on 3 November: full texts of Tang 2026 and Cheng 2026; primary records for the null cohorts Gong 2025, Jairath 2024, and Fat 2026; the Marwaha 2026 weight-matched preprint; and Viquez Burboa 2026 (including whether its subtype ORs are independent of Vidal 2026).

4. **Compounded and unapproved products.** Is there any hair-loss evidence specific to compounded or unapproved semaglutide or tirzepatide? If not, which FDA statements on quality, dosing errors, and adverse-event reporting are accurate and in-scope for one stylist-facing caution — without implying a verified hair-loss difference?

5. **SCOP-GLP1 and the AAD GLP-1 page.** Verify the Piraccini EADV 2026 / SCOP-GLP1 survey (Healio 2 October 2026; any peer-reviewed write-up, including the *BJD* nail letter, doi.org/10.1093/bjd/ljag487) and the AAD public page "How can GLP-1 drugs affect my skin, hair, and nails?" (updated 17 February 2026). What is citable, what is self-report or industry-sponsored, and should either be ingested? Do not release the survey's raw percentages for course use unless they survive your usual two-base rule.

6. **Hair-shaft quality and textured hair.** Beyond the industry-authored Olivero 2026 survey, is dryness, breakage, or a different effect in textured or tightly curled hair documented in GLP-1 or rapid-weight-loss cohorts?

7. **Nutrition, especially protein.** What is verified about protein intake during GLP-1-assisted weight loss and hair, as distinct from the post-bariatric zinc / iron / ferritin associations already in the library? Is there any randomized trial of supplementation to prevent this shedding? How should biotin be framed so the course stays inside Yelich / NIH / FDA and does not invent a GLP-1 nutrition protocol?

8. **Differentiation and referral in this presentation.** For a stylist who is not diagnosing: what patterns, if any, help distinguish typical delayed shedding after rapid weight loss from progressive pattern loss or other causes in a client using a GLP-1 medicine, and when is involving a prescriber or dermatologist the right professional next step? Please write claims a chair-side course can use, not a clinical algorithm.

9. **Salon-side encounters and options.** As of 3 November you found no study of stylists, barbers, trichologists, or head-spa practitioners encountering this presentation, and no trial of salon interventions in this population. Has anything been published since? If not, please formally close that gap so the course can say so, and confirm that gentle handling, cosmetic density styling, and a non-therapeutic comforting scalp service are the strongest support claims the library will bear.

10. **Horizon since 3 November 2026.** Have any trials of oral semaglutide, orforglipron, or other new incretin drugs reported hair-loss rates, or has any prospective dermatology cohort with objective hair measurement (trichogram, phototrichogram, pull test) appeared?

---

## Sources used for this check (box paths)

- `/workspace/exports/AIMT_Hair_Loss_Specialist_Course_Package_2026-11-28/05_research/README.md`
- `/workspace/exports/AIMT_Hair_Loss_Specialist_Course_Package_2026-11-28/05_research/library/CLAIMS.csv`
- `/workspace/exports/AIMT_Hair_Loss_Specialist_Course_Package_2026-11-28/05_research/library/SOURCES.csv`
- `/workspace/exports/AIMT_Hair_Loss_Specialist_Course_Package_2026-11-28/05_research/packets/research-packet-AIMT-RF-2026-11-03-GLP1WL.json` (and sibling packets ANAGEN, BIOTIN, SUPPL, REFERRAL, CAMO, HLPSYCH, WETMECH, HEATFIBER)
- `/workspace/aimt-daily-2026-11-03/` (label files Rick read; packet working files)
- `/workspace/aimt-chief-of-staff/production/queue/1-candidate/2026-11-02-AIMT-glp1-clients-shedding.md`
- `/workspace/aimt-chief-of-staff/production/queue/1-candidate/2026-11-02-AIMT-stop-biotin-for-shedding.md`
- AIMT Research Harvester `list_learning_gaps` and `list_research_gaps`, 28 November 2026: both empty
