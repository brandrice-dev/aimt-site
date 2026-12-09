// AIMT Head Spa — certification scoring + critical-domain gate engine.
//
// Pure, deterministic functions only. Nothing here calls Cadence/Anthropic —
// callers (functions/api/certification/*.js) resolve any AI-evaluated
// judgment (structured-short-response case parts, interview rubric criteria)
// externally via cadence-grader.mjs and pass the STRUCTURED result in here.
// This keeps the actual pass/fail arithmetic testable without network calls
// and keeps "Cadence evaluates, AIMT rules decide" (standard Section 3) a
// real code boundary, not just a policy statement.
//
// Critical-domain gating implements standard Section 5.2 exactly:
//   - a single missed multiple-choice question tagged as domain evidence
//     NEVER by itself fails a domain — it only ever contributes an ordinary
//     evidence point (see scoreKnowledgeResponses: no explicitUnsafe/pattern
//     tag is ever derived from a bare wrong answer unless the content item
//     itself defines a distractorPatternTags entry for the chosen distractor,
//     and even then that only ever contributes to a Type B *count*, never a
//     Type A trigger by itself).
//   - Type A (explicit unsafe reasoning) can only be set by a case/interview
//     evaluator's structured output, driven by a human-authored rubric.
//   - Type B (repeated pattern) requires >= domain.typeBThreshold independent
//     evidence points sharing the same patternTag.

function average(numbers) {
  if (!numbers.length) return 0;
  return numbers.reduce((a, b) => a + b, 0) / numbers.length;
}

// ---- Part I — Knowledge & Retention ----

/**
 * @param {import('./content-schema.mjs').KnowledgeItem[]} selectedItems - full items (server-side only; never sent to client)
 * @param {Object<string, number>} responses - itemId -> chosen choice index
 */
export function scoreKnowledgeResponses(selectedItems, responses) {
  const perItem = selectedItems.map((item) => {
    const chosen = responses ? responses[item.id] : undefined;
    const correct = chosen === item.correctChoice;
    const patternTag =
      !correct && item.distractorPatternTags && Object.prototype.hasOwnProperty.call(item.distractorPatternTags, chosen)
        ? item.distractorPatternTags[chosen]
        : null;
    return {
      id: item.id,
      correct,
      criticalDomainEvidence: item.criticalDomainEvidence || [],
      patternTag,
      source: 'partI',
    };
  });
  const correctCount = perItem.filter((p) => p.correct).length;
  const total = selectedItems.length;
  const percent = total ? correctCount / total : 0;

  const evidencePoints = [];
  for (const p of perItem) {
    for (const domainId of p.criticalDomainEvidence) {
      evidencePoints.push({
        domainId,
        source: 'partI',
        itemId: p.id,
        explicitUnsafe: false, // Part I MCQs can never trigger Type A — see file header.
        patternTag: p.patternTag,
      });
    }
  }

  return { percent, correctCount, total, perItem, evidencePoints };
}

// ---- Part II — Applied Practitioner Cases ----

export const CASE_SCORING_POLICY_V1 = 'exact-match-v1';
export const CASE_SCORING_POLICY_V2 = 'partial-credit-v2';

function scoringInputError(code, message) {
  throw Object.assign(new Error(message), { code });
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isBlankSelection(value) {
  return value === undefined || value === null || (typeof value === 'string' && !value.trim());
}

/**
 * Cheap preflight for callers to run BEFORE saving an evaluation claim or
 * calling a provider. V1 keeps its original input/scoring behavior. V2
 * rejects malformed or unknown selections instead of silently dropping them
 * from a partial-credit denominator. Missing/blank selections remain valid
 * zero-credit responses; an omitted decision is never inferred.
 *
 * @returns {'exact-match-v1'|'partial-credit-v2'} resolved policy
 */
export function validateCaseScoringInputs(caseDef, responses, options = {}) {
  const policy = options.scoringPolicy === undefined ? CASE_SCORING_POLICY_V1 : options.scoringPolicy;
  if (![CASE_SCORING_POLICY_V1, CASE_SCORING_POLICY_V2].includes(policy)) {
    scoringInputError('UNSUPPORTED_CASE_SCORING_POLICY', 'Unsupported case scoring policy.');
  }
  if (policy === CASE_SCORING_POLICY_V1) return policy;

  const invalidDefinition = () => scoringInputError('INVALID_CASE_SCORING_DEFINITION', 'Invalid partial-credit case definition.');
  const invalidResponse = () => scoringInputError('INVALID_CASE_SCORING_RESPONSE', 'Invalid case selection. Use only the available options.');
  if (!isRecord(caseDef) || !Array.isArray(caseDef.parts) || !caseDef.parts.length) invalidDefinition();
  const partIds = caseDef.parts.map((part) => part && part.id);
  if (partIds.some((id) => typeof id !== 'string' || !id) || new Set(partIds).size !== partIds.length) invalidDefinition();
  const answers = responses === undefined || responses === null ? {} : responses;
  if (!isRecord(answers) || Object.keys(answers).some((id) => !partIds.includes(id))) invalidResponse();

  for (const part of caseDef.parts) {
    const response = Object.hasOwn(answers, part.id) ? answers[part.id] : undefined;
    if (part.type === 'multi-select') {
      if (!Array.isArray(part.choices) || part.choices.length < 2 ||
          !Array.isArray(part.correctAnswer) || !part.correctAnswer.length ||
          new Set(part.correctAnswer).size !== part.correctAnswer.length ||
          part.correctAnswer.length >= part.choices.length ||
          part.correctAnswer.some((index) => !Number.isInteger(index) || index < 0 || index >= part.choices.length)) invalidDefinition();
      if (isBlankSelection(response)) continue;
      if (!Array.isArray(response) || new Set(response).size !== response.length ||
          response.some((index) => !Number.isInteger(index) || index < 0 || index >= part.choices.length)) invalidResponse();
    }
    if (part.type === 'classification') {
      const keys = isRecord(part.correctAnswer) ? Object.keys(part.correctAnswer) : [];
      const itemIds = Array.isArray(part.items) ? part.items.map((item) => item && item.id) : [];
      if (!keys.length || !Array.isArray(part.categories) || part.categories.length < 2 ||
          part.categories.some((category) => typeof category !== 'string' || !category.trim()) ||
          new Set(part.categories).size !== part.categories.length ||
          itemIds.length !== keys.length || new Set(itemIds).size !== keys.length ||
          keys.some((id) => !itemIds.includes(id) || !part.categories.includes(part.correctAnswer[id]))) invalidDefinition();
      if (isBlankSelection(response)) continue;
      if (!isRecord(response) || Object.keys(response).some((id) => !keys.includes(id) ||
          (!isBlankSelection(response[id]) && !part.categories.includes(response[id])))) invalidResponse();
    }
  }
  // This is a new, explicitly versioned item-level trigger. Reject invalid
  // definitions rather than silently dropping a purported safety rule.
  if (caseDef.criticalFlags != null && !Array.isArray(caseDef.criticalFlags)) invalidDefinition();
  for (const flag of caseDef.criticalFlags || []) {
    if (!isRecord(flag)) invalidDefinition();
    if (flag.triggerType !== 'classificationEquals') continue;
    const part = caseDef.parts.find((candidate) => candidate.id === flag.partId);
    if (!part || part.type !== 'classification' || !Object.hasOwn(part.correctAnswer, flag.itemId) ||
        !part.categories.includes(flag.value) || part.correctAnswer[flag.itemId] === flag.value ||
        !(caseDef.criticalDomainEvidence || []).includes(flag.domainId)) invalidDefinition();
  }
  return policy;
}

function scoreDeterministicPart(part, response, scoringPolicy) {
  switch (part.type) {
    case 'single-best-answer':
      return response === part.correctAnswer ? 1 : 0;
    case 'multi-select': {
      const expected = new Set(part.correctAnswer || []);
      if (scoringPolicy === CASE_SCORING_POLICY_V2) {
        const got = new Set(isBlankSelection(response) ? [] : response);
        const correct = [...got].filter((index) => expected.has(index)).length;
        const incorrect = got.size - correct;
        const distractors = part.choices.length - expected.size;
        // Equivalent to max(0, C/R - W/D), using integer arithmetic in
        // the numerator to avoid a rounding artifact at exact boundaries.
        return Math.max(0, correct * distractors - incorrect * expected.size) / (expected.size * distractors);
      }
      const got = new Set(response || []);
      if (expected.size !== got.size) return 0;
      for (const v of expected) if (!got.has(v)) return 0;
      return 1;
    }
    case 'sequencing': {
      const expected = part.correctAnswer || [];
      const got = response || [];
      if (expected.length !== got.length) return 0;
      return expected.every((v, i) => v === got[i]) ? 1 : 0;
    }
    case 'classification': {
      // V1 retains exact-match scoring for its historical/in-progress
      // attempts. V2 credits each independently classified item.
      const expected = part.correctAnswer || {};
      if (scoringPolicy === CASE_SCORING_POLICY_V2) {
        const got = isBlankSelection(response) ? {} : response;
        const keys = Object.keys(expected);
        return keys.filter((key) => Object.hasOwn(got, key) && got[key] === expected[key]).length / keys.length;
      }
      const got = response || {};
      const keys = Object.keys(expected);
      if (!keys.length) return 0;
      return keys.every((k) => got[k] === expected[k]) ? 1 : 0;
    }
    default:
      return null; // structured-short-response resolved externally
  }
}

/**
 * @param {import('./content-schema.mjs').CaseItem} caseDef
 * @param {Object<string, *>} response - partId -> student response
 * @param {Object} [options]
 * @param {'exact-match-v1'|'partial-credit-v2'} [options.scoringPolicy]
 *   Defaults to V1. Callers must resolve the policy from the attempt's
 *   immutable assessment version, never from a client-supplied value.
 * @param {Object<string, {correctnessScore:number, explicitUnsafe?:boolean, patternTag?:string|null}>} [options.cadenceEvaluatedParts]
 *   Required for any part whose type is 'structured-short-response'.
 */
export function scoreCaseSubmission(caseDef, response, options = {}) {
  const scoringPolicy = validateCaseScoringInputs(caseDef, response, options);
  const cadenceEvaluatedParts = options.cadenceEvaluatedParts || {};
  const weights = (caseDef.scoring && caseDef.scoring.weights) || caseDef.parts.map(() => 1);

  const partResults = caseDef.parts.map((part) => {
    if (part.type === 'structured-short-response') {
      const ce = cadenceEvaluatedParts[part.id] || { correctnessScore: 0, explicitUnsafe: false, patternTag: null };
      return {
        partId: part.id,
        correctnessScore: ce.correctnessScore,
        explicitUnsafe: !!ce.explicitUnsafe,
        patternTag: ce.patternTag || null,
      };
    }
    const partResponse = scoringPolicy === CASE_SCORING_POLICY_V2 && !Object.hasOwn(response || {}, part.id)
      ? undefined : (response || {})[part.id];
    const deterministicScore = scoreDeterministicPart(part, partResponse, scoringPolicy);
    const flag = (caseDef.criticalFlags || []).find((f) => {
      if (f.partId !== part.id) return false;
      if (f.triggerType === 'choiceEquals') return JSON.stringify(f.value) === JSON.stringify(partResponse);
      // 'choiceIncludes' — for multi-select parts, flags a specific unsafe
      // option regardless of what else was also selected alongside it (e.g.
      // CASE-04 Part B: selecting "shorten the contact time" is Type A D4
      // evidence even if the student also picked several correct options).
      if (f.triggerType === 'choiceIncludes') return Array.isArray(partResponse) && partResponse.includes(f.value);
      if (f.triggerType === 'classificationEquals') {
        return scoringPolicy === CASE_SCORING_POLICY_V2 && part.type === 'classification' &&
          isRecord(partResponse) && Object.hasOwn(partResponse, f.itemId) &&
          !isBlankSelection(partResponse[f.itemId]) && partResponse[f.itemId] === f.value;
      }
      return false;
    });
    return {
      partId: part.id,
      correctnessScore: deterministicScore,
      explicitUnsafe: !!flag,
      patternTag: flag ? flag.patternTag || null : null,
    };
  });

  const weightedSum = partResults.reduce((sum, pr, idx) => sum + (pr.correctnessScore || 0) * (weights[idx] || 1), 0);
  const weightTotal = weights.reduce((a, b) => a + b, 0);
  const percent = weightTotal ? weightedSum / weightTotal : 0;

  const anyExplicitUnsafe = partResults.some((pr) => pr.explicitUnsafe);
  const firstPatternTag = (partResults.find((pr) => pr.patternTag) || {}).patternTag || null;

  const evidencePoints = (caseDef.criticalDomainEvidence || []).map((domainId) => ({
    domainId,
    source: 'partII',
    itemId: caseDef.id,
    explicitUnsafe: anyExplicitUnsafe,
    patternTag: firstPatternTag,
  }));

  return { caseId: caseDef.id, percent, partResults, evidencePoints };
}

export function computeAppliedCasesComponent(caseResults) {
  return { percent: average(caseResults.map((c) => c.percent)), caseResults };
}

// ---- Part III — Practitioner Conversation with Cadence ----

/**
 * @param {import('./content-schema.mjs').InterviewItem} interviewDef
 * @param {Object<string, number>} criterionScores - criterionId -> 0|1|2
 * @param {Object<string, {explicitUnsafe?:boolean, patternTag?:string|null}>} [evaluatorFlags] - keyed by domainId
 */
export function scoreInterviewConversation(interviewDef, criterionScores, evaluatorFlags = {}) {
  const criteria = interviewDef.rubricCriteria;
  const maxPoints = criteria.length * 2;
  const earned = criteria.reduce((sum, c) => sum + (Number(criterionScores ? criterionScores[c.id] : 0) || 0), 0);
  const percent = maxPoints ? earned / maxPoints : 0;

  const domainsTouched = new Set(criteria.flatMap((c) => c.criticalDomainEvidence || []));
  const evidencePoints = Array.from(domainsTouched).map((domainId) => {
    const flag = evaluatorFlags[domainId] || {};
    return {
      domainId,
      source: 'partIII',
      itemId: interviewDef.id,
      explicitUnsafe: !!flag.explicitUnsafe,
      patternTag: flag.patternTag || null,
    };
  });

  return { interviewId: interviewDef.id, percent, earned, maxPoints, evidencePoints };
}

/**
 * Converts a persisted Part III conversation-state record (as stored by
 * functions/api/certification/submit-interview-turn.js) into the
 * evaluatorFlags shape scoreInterviewConversation() expects.
 * @param {{explicitUnsafeDomains?:string[], patternTags?:Object<string,string>}} conversationState
 */
export function interviewEvaluatorFlagsFromState(conversationState) {
  const flags = {};
  const explicitUnsafeDomains = new Set(conversationState.explicitUnsafeDomains || []);
  const patternTags = conversationState.patternTags || {};
  const domains = new Set([...explicitUnsafeDomains, ...Object.keys(patternTags)]);
  for (const domainId of domains) {
    flags[domainId] = {
      explicitUnsafe: explicitUnsafeDomains.has(domainId),
      patternTag: patternTags[domainId] || null,
    };
  }
  return flags;
}

export function computeInterviewComponent(interviewResults) {
  return { percent: average(interviewResults.map((r) => r.percent)), interviewResults };
}

// ---- Component + overall weighting ----

export function computeOverallWeighted({ knowledgePercent, appliedCasesPercent, interviewPercent }, weights) {
  return knowledgePercent * weights.knowledge + appliedCasesPercent * weights.appliedCases + interviewPercent * weights.interview;
}

// ---- Critical-domain gate evaluation (standard Section 5.2) ----

/**
 * @param {Array<{domainId:string, source:string, itemId:string, explicitUnsafe:boolean, patternTag:string|null}>} allEvidencePoints
 * @param {import('./critical-domains.mjs').CriticalDomain[]} domainConfigs
 */
export function evaluateCriticalDomains(allEvidencePoints, domainConfigs) {
  return domainConfigs.map((domain) => {
    const points = allEvidencePoints.filter((e) => e.domainId === domain.id);
    const typeATrigger = points.find((e) => e.explicitUnsafe === true) || null;

    const patternCounts = {};
    for (const e of points) {
      if (e.patternTag) patternCounts[e.patternTag] = (patternCounts[e.patternTag] || 0) + 1;
    }
    const typeBTag = Object.keys(patternCounts).find((tag) => patternCounts[tag] >= domain.typeBThreshold) || null;

    const cleared = !typeATrigger && !typeBTag;
    return {
      domainId: domain.id,
      cleared,
      failureType: typeATrigger ? 'explicit_unsafe_reasoning' : typeBTag ? 'repeated_pattern' : null,
      evidenceCount: points.length,
      triggeringEvidence: typeATrigger ? [typeATrigger] : typeBTag ? points.filter((e) => e.patternTag === typeBTag) : [],
    };
  });
}

// ---- Final certification decision — independent gates, no compensation ----

/**
 * @param {Object} params
 * @param {number} params.knowledgePercent
 * @param {number} params.appliedCasesPercent
 * @param {number} params.interviewPercent
 * @param {Array<{domainId:string, cleared:boolean}>} params.criticalDomainResults
 * @param {import('./assessment-config.mjs').AssessmentConfig} params.config
 */
export function determineCertificationDecision(params) {
  const { knowledgePercent, appliedCasesPercent, interviewPercent, criticalDomainResults, config } = params;
  const overallPercent = computeOverallWeighted(
    { knowledgePercent, appliedCasesPercent, interviewPercent },
    config.weights
  );

  const gates = {
    overall: overallPercent >= config.minimums.overall,
    knowledge: knowledgePercent >= config.minimums.knowledge,
    appliedCases: appliedCasesPercent >= config.minimums.appliedCases,
    interview: interviewPercent >= config.minimums.interview,
    criticalDomains: criticalDomainResults.every((d) => d.cleared),
  };

  const decision = Object.values(gates).every(Boolean) ? 'pass' : 'not_yet_passed';

  return { decision, overallPercent, gates };
}
