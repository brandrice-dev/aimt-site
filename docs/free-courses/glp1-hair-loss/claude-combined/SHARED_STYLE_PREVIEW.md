# Accepted AIMT free-course classroom direction

Brandon accepted the textured GLP-1 preview and explicitly locked this direction. The approved visual reference is `fa88ee35694ca5e3000a28c64ed8d69dfe70bd3e`. [Issue #189](https://github.com/brandrice-dev/aimt-site/issues/189) records the owner decision, subsequent implementation and exact validation receipts. Visual acceptance does not change content-review or production-release authority.

## Component contract

- Use AIMT's existing graphite/burgundy catalog texture for course introductions, lesson/module openings and selected completion panels. Reuse `assets/css/aimt-learning-surfaces.css` and its existing asset; do not introduce a competing texture or palette.
- Keep the warm-dark institutional frame and canonical AIMT mark and type families. Bold uppercase headings establish the course and module hierarchy; supporting copy remains readable and restrained.
- Use warm cream reading and practice surfaces. Texture belongs behind short orienting content, where it does not interfere with sustained reading, forms or feedback.
- Keep navigation predictable across courses. GLP-1 uses one persistent desktop outline and the same outline in a native contents disclosure on phones/tablets. The Accelerator keeps its existing lesson navigation and plan workflow.
- Retain current, complete and open labels, voluntary completion and truthful browser-local storage messages. An account does not imply synchronized free-course answers or progress.
- Distinguish practice and teaching feedback with spacing, surfaces, text labels and semantic colors; never rely on color alone.
- Preserve each subject's lesson structure, question/feedback data, sources, images, guides and existing routing/state semantics.
- Make controls readable and operable at 320px and above, with visible keyboard focus and targets at least 44px where applicable. Form text remains at least 16px.
- Keep scientific figures uncropped. Preserve printable output and reduced-motion behavior. No new decorative animation is part of this direction.

## Implementation boundaries

The generated `glp1-hair-shift.html` shell is the current learner design reference. The accepted authoring prototype remains the source for lesson content, but its older visual treatment is not the approved classroom reference. Regenerate the public shell with `scripts/build-glp1-release-candidate.py` after authorized content changes.

The shared learning home, account entry and both free-course entrance panels already use the accepted surface. The bounded Accelerator consistency pass applies the same direction to its intro/lesson headers and reading surfaces while preserving its runtime and activities.

Paid classrooms, account/payment/entitlement behavior and scientific approval are separate scopes. Future courses may reuse this visual contract within their authorized work; it does not authorize a broad rewrite.

## Review entry

Use the current [GLP-1 learner preview](https://feat-unified-free-learning-a.aimt-site.pages.dev/glp1-hair-shift#module-1) and select **Preview the course**. The older `/glp1-design-preview` route on the authoring branch serves the raw prototype and is retained for provenance; it does not show the current shared classroom design.

The preview is unlisted and public by link. Account forms cannot create accounts or send email there. Current build, checks, limitations and release authority remain in issue #189 and its linked PRs.

