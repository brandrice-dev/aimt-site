// Real renderer with synthetic status records. No browser dependency and no
// production assessment content; this exercises visible actions, not regexes
// asserting how the implementation happens to be written.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../assets/js/module12-certification.js', import.meta.url), 'utf8');
const context = vm.createContext({
  window: {}, document: { getElementById: () => null },
  sessionStorage: { getItem: () => null },
});
vm.runInContext(source.replace('window.Module12Cert = Module12Cert;',
  'window.testRenderers = { renderStateD, renderRemediationPlan }; window.Module12Cert = Module12Cert;'), context);

function status(ladder, extra = {}) {
  return {
    eligible: true, state: 'D', ladder,
    performanceReview: {
      attemptId: 'synthetic-attempt', attemptNumber: 3, decision: 'not_yet_passed', overallScore: 0.78,
      componentScores: { knowledge: 0.8, appliedCases: 0.6, interview: 0.9 },
      criticalDomainResults: ['D1', 'D2', 'D3', 'D4'].map(domainId => ({ domainId, cleared: true })),
    }, remediation: [], ...extra,
  };
}
function render(value, method = 'renderStateD') {
  const container = { innerHTML: '', querySelectorAll: () => [] };
  context.window.testRenderers[method](container, value);
  return container.innerHTML;
}

test('authorized Attempt 4 renders a working next action while the previous result remains state D', () => {
  const html = render(status({ canStartNewAttempt: true, nextAttemptNumber: 4 }));
  assert.match(html, /data-m12-action="Start Attempt 4"/);
  assert.match(html, /Your educator has authorized Attempt 4/);
  assert.doesNotMatch(html, /data-m12-action="Request Educator Remediation Session"/);
  assert.match(html, /m12RequestReview/);
});

test('pending request is acknowledged without an offered retake or duplicate request button', () => {
  const html = render(status({ canStartNewAttempt: false, nextAttemptNumber: 4, blockedReason: 'educator_authorization_required' }, { educatorRequest: { status: 'requested' } }));
  assert.match(html, /Your educator session request is on file/);
  assert.doesNotMatch(html, /data-m12-action="(?:Start Attempt|Request Educator)/);
});

test('completed session without authorization remains blocked; no request still offers request action', () => {
  const ladder = { canStartNewAttempt: false, nextAttemptNumber: 4, blockedReason: 'educator_authorization_required' };
  assert.match(render(status(ladder, { educatorRequest: { status: 'completed', attempt4_authorized: false } })), /awaiting authorization/);
  assert.match(render(status(ladder)), /data-m12-action="Request Educator Remediation Session"/);
});

test('required critical review overrides an authorization flag and the attempt number', () => {
  const html = render(status({ canStartNewAttempt: false, nextAttemptNumber: 4, blockedReason: 'critical_domain_remediation_required' }, { educatorRequest: { attempt4_authorized: true } }));
  assert.match(html, /data-m12-action="Begin My Remediation Plan"/);
  assert.doesNotMatch(html, /data-m12-action="Start Attempt/);
});

test('Attempt 3 becomes visible once the real remediation gate is cleared', () => {
  assert.match(render(status({ canStartNewAttempt: true, nextAttemptNumber: 3 })), /data-m12-action="Start Attempt 3"/);
});

test('no automatic fifth attempt and no start action when gate data is absent or invalid', () => {
  const fifth = render(status({ canStartNewAttempt: false, nextAttemptNumber: 5, blockedReason: 'individual_aimt_review' }));
  assert.match(fifth, /individual review/);
  for (const ladder of [undefined, {}, { canStartNewAttempt: true, nextAttemptNumber: 5 }, { canStartNewAttempt: true, nextAttemptNumber: '4' }]) {
    assert.doesNotMatch(render(status(ladder)), /data-m12-action="Start Attempt/);
  }
});

test('completed review rows cannot override missing educator authorization', () => {
  const value = status({ canStartNewAttempt: false, nextAttemptNumber: 4, blockedReason: 'educator_authorization_required' }, { remediation: [{ id: 'synthetic-review', competency_area: 'Fixture competency', completed: true }] });
  const html = render(value, 'renderRemediationPlan');
  assert.doesNotMatch(html, /id="m12StartAfterRemediation"/);
  assert.match(html, /Your next step is with an AIMT educator/);
  value.ladder = { canStartNewAttempt: true, nextAttemptNumber: 4 };
  assert.match(render(value, 'renderRemediationPlan'), /id="m12StartAfterRemediation">Start Attempt 4/);
});
