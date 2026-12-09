// Resolve the recorded assessment, standard, and bank as one identity.
// Never substitute today's questions or rubric into an older attempt.
import { resolveAssessmentConfig } from '../courses/registry.mjs';
import { getProductionBanks } from './content-bank.mjs';

export function resolveAttemptContent(attempt) {
  const resolved = resolveAssessmentConfig(attempt?.course_slug, attempt?.assessment_version);
  if (!resolved.ok) return resolved;
  const config = resolved.config;
  let banks;
  try { banks = getProductionBanks(config.assessmentVersion); }
  catch { return { ok: false, reason: 'assessment_bank_unavailable' }; }
  if (attempt.standard_version !== config.standardVersion ||
      attempt.bank_version !== config.bankVersion || attempt.bank_version !== banks.bankVersion) {
    return { ok: false, reason: 'assessment_content_version_mismatch' };
  }
  return { ...resolved, banks };
}
