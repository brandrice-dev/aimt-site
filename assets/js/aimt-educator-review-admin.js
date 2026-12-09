/* Educator workspace UI. Exact answers, rubrics, examples and private notes
   are fetched only after the owner/admin endpoint authorizes each request.
   This public script contains no assessment keys or student records. */
(function () {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const percent = value => value == null ? '—' : (Number(value) * 100).toFixed(1) + '%';
  const scoreLabels = { knowledge: 'Knowledge', applied: 'Applied cases', appliedCases: 'Applied cases', interview: 'Interview', overall: 'Overall' };
  const correctionScores = ['knowledge', 'applied', 'interview', 'overall'];
  const correctionGateIds = ['knowledge', 'appliedCases', 'interview', 'overall', 'criticalDomains'];
  const correctionMinimums = { knowledge: .75, applied: .75, interview: .8, overall: .8 };
  function reviewedPercent(value, minimum) {
    if (value == null || !Number.isFinite(Number(value))) return '—';
    const number = Number(value);
    const rounded = (number * 100).toFixed(2);
    const shown = minimum != null && number < minimum && Number(rounded) >= minimum * 100
      ? '< ' + (minimum * 100).toFixed(2) + '%' : rounded + '%';
    return '<span title="Unrounded: ' + esc(String(number * 100) + '%') + '">' + esc(shown) + '</span>';
  }
  const decisionLabel = value => ({ not_yet_passed: 'Not yet passed', pass: 'Passed', scored: 'Scored' }[value] || value || 'Pending');
  const date = value => value ? new Date(value).toLocaleString() : 'Not recorded';
  const text = value => '<div class="er-text">' + esc(typeof value === 'string' ? value : JSON.stringify(value, null, 2)) + '</div>';
  const label = (name, value) => '<div class="er-label">' + esc(name) + '</div>' + text(value ?? 'Not recorded');
  const emptyReview = () => ({ sessionCompleted: false, sessionAt: null, independentDemonstration: '', gaps: '', teaching: '', reviewPlan: '', decision: 'review_in_progress' });

  function style() {
    if (document.getElementById('educator-review-style')) return;
    const element = document.createElement('style');
    element.id = 'educator-review-style';
    element.textContent = '.educator-review{font-size:.8rem;line-height:1.6;min-width:0}.educator-review details{border:1px solid var(--line,#514843);border-radius:10px;padding:12px;margin:12px 0;min-width:0}.educator-review summary{cursor:pointer;font-weight:600;overflow-wrap:anywhere}.educator-review .er-text{white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0 12px}.educator-review .er-label{color:var(--muted,#b0a49b);font-size:.69rem;margin-top:12px}.educator-review .er-score{display:flex;flex-wrap:wrap;gap:8px 18px;margin:12px 0}.educator-review .er-muted{color:var(--muted,#b0a49b)}.educator-review .er-warning{border-left:3px solid #b69a6f;padding:8px 12px;margin:12px 0}.educator-review form{display:grid;gap:14px}.educator-review label{display:block}.educator-review input:not([type=checkbox]),.educator-review textarea,.educator-review select{box-sizing:border-box;width:100%;background:var(--panel,#251f1b);color:var(--text,#f5eee7);border:1px solid var(--line,#514843);border-radius:7px;padding:9px;font:inherit}.educator-review textarea{min-height:95px;resize:vertical}.educator-review input[type=checkbox]{margin-right:8px}.educator-review .er-actions{display:flex;gap:8px;flex-wrap:wrap}.educator-review .er-status{white-space:pre-wrap;margin:10px 0}.educator-review .er-status.error{color:#f0bdb4}.educator-review button:focus-visible,.educator-review summary:focus-visible{outline:2px solid var(--text,#f5eee7);outline-offset:3px}.educator-review [disabled]{opacity:.6;cursor:not-allowed}.educator-review hr{border:0;border-top:1px solid var(--line,#514843);margin:18px 0}.educator-review .er-reference{border-left:2px solid var(--line,#514843);padding-left:12px;margin:12px 0}';
    element.textContent += '.educator-review .er-comparison{width:100%;table-layout:fixed;border-collapse:collapse;margin:12px 0}.educator-review .er-comparison th,.educator-review .er-comparison td{text-align:left;vertical-align:top;white-space:normal;overflow-wrap:anywhere;padding:9px 6px;border-bottom:1px solid var(--line,#514843)}.educator-review .er-comparison th:first-child{width:36%}.educator-review .er-gates{padding-left:22px}.educator-review .er-gates li{margin:8px 0;overflow-wrap:anywhere}.educator-review .er-correction{border:1px solid var(--line,#514843);border-radius:10px;padding:14px;margin:18px 0;min-width:0}.educator-review .er-correction [hidden]{display:none}.educator-review .er-correction .btn{white-space:normal;max-width:100%}';
    document.head.appendChild(element);
  }

  function referenceBlock(reference) {
    if (!reference) return '<p class="er-muted">No educator example installed for this item and assessment version.</p>';
    return '<details class="er-reference"><summary>Educator reference example</summary>' +
      text(reference.exampleAnswer) + '<p class="er-muted">Equivalent correct reasoning is acceptable. This example adds no grading requirements.</p>' +
      label('Reference version', reference.referenceVersion) + label('Source', reference.sourceRef) +
      '<div class="er-muted">Reviewed and installed ' + esc(date(reference.reviewedAt)) + '</div></details>';
  }

  function rubricBlock(rubric) {
    if (!rubric) return '';
    return '<details><summary>Approved rubric</summary>' +
      (rubric.criteria || []).map((criterion, index) => label('Criterion ' + (index + 1) + ' · ' + criterion.points + ' points', criterion.description)).join('') +
      (rubric.explicitUnsafeRule ? label('Explicit unsafe decision rule', rubric.explicitUnsafeRule.description) : '') + '</details>';
  }

  function caseBlock(item, corrected) {
    let html = '<details><summary>' + esc(item.id) + ' · ' + (corrected ? 'Original case score ' : '') + percent(item.score) + '</summary>';
    if (item.evidenceWarning) html += '<p class="er-warning">' + esc(item.evidenceWarning) + '</p>';
    if (!item.scenario) return html + label('Original recorded answers', item.rawResponses) + '</details>';
    html += label('Scenario', item.scenario);
    item.parts.forEach(part => {
      html += '<hr>' + label(part.id, part.prompt) + label('Student answer', part.responseText);
      if (part.expectedAnswer !== null) html += label('Approved expected response', part.expectedAnswer);
      html += rubricBlock(part.rubric);
      if (part.type === 'structured-short-response') html += referenceBlock(part.reference);
      const evidence = item.gradingEvidence?.partResults?.find(row => row.partId === part.id);
      if (evidence?.explicitUnsafe === true) {
        html += '<p class="er-warning">The recorded evaluation identified an explicitly unsafe decision.</p>' +
          label('Recorded unsafe evidence', evidence.unsafeEvidenceQuote || 'No exact quotation was recorded for this deterministic response.');
      }
      if (evidence?.criterionResults?.length) {
        html += '<details><summary>Recorded criterion grading</summary>';
        evidence.criterionResults.forEach(criterion => {
          html += label(criterion.criterionId + ' · ' + criterion.points + '/' + criterion.maxPoints, criterion.description) +
            label('Recorded reason', criterion.reason) + label('Evidence from the response', criterion.evidenceQuote || 'No supporting response text recorded');
        });
        html += '</details>';
      }
    });
    if (!item.evidenceAvailable && !item.evidenceWarning) html += '<p class="er-muted">No detailed grading record was saved for this historical case. A missing explanation is not reconstructed as a grader finding.</p>';
    return html + '</details>';
  }

  function attemptBlock(attempt, index, correction) {
    const corrected = correction?.attemptId === attempt.id;
    let html = '<details' + (index === 0 ? ' open' : '') + '><summary>Attempt ' + attempt.attemptNumber + ' · ' + esc(decisionLabel(attempt.decision || attempt.status)) + '</summary>';
    html += '<div class="er-score">' + Object.entries(attempt.scores).map(([name, value]) => '<span>' + esc(scoreLabels[name] || name) + ' <strong>' + percent(value) + '</strong></span>').join('') + '</div>';
    if (corrected) html += '<p class="er-muted">These component scores include the approved correction. The original submitted answers and case scores remain preserved below.</p>';
    html += '<p class="er-muted">Result recorded ' + esc(date(attempt.decisionAt)) + ' · ' + esc(attempt.bankVersion) + '</p>';
    if (attempt.criticalDomains?.length) {
      html += '<details><summary>Critical safety domains · ' + (attempt.criticalDomains.every(domain => domain.cleared === true) ? 'All cleared' : 'Review required') + '</summary>';
      attempt.criticalDomains.forEach(domain => {
        html += label(String(domain.domainId || 'Domain').replaceAll('_', ' '), domain.cleared === true ? 'Cleared' :
          domain.failureType === 'explicit_unsafe_reasoning' ? 'Not cleared: explicit unsafe reasoning recorded' :
          domain.failureType === 'repeated_pattern' ? 'Not cleared: repeated pattern recorded' : 'Not cleared');
        if (!domain.cleared && domain.triggeringEvidence?.length) html += label('Recorded triggering evidence', domain.triggeringEvidence);
      });
      html += '</details>';
    } else html += '<p class="er-muted">Critical safety domain results were not recorded for this attempt.</p>';
    if (attempt.bankWarning) html += '<p class="er-warning">' + esc(attempt.bankWarning) + '</p>';
    html += '<details><summary>Knowledge answers (' + attempt.knowledge.filter(item => item.correct === false).length + ' recorded misses)</summary>';
    attempt.knowledge.forEach(item => {
      html += '<details><summary>' + esc(item.id) + ' · ' + (item.correct === null ? 'Version unavailable' : item.correct ? 'Correct' : 'Incorrect') + '</summary>' +
        (item.prompt ? label('Question', item.prompt) : '') + label('Student answer', item.selectedAnswer ?? item.response) +
        (item.expectedAnswer ? label('Approved answer', item.expectedAnswer) + label('Rationale', item.rationale) : '') + '</details>';
    });
    html += '</details><h4>Applied cases</h4>' + attempt.cases.map(item => caseBlock(item, corrected)).join('') + '<h4>Practitioner conversations</h4>';
    attempt.interviews.forEach(item => {
      html += '<details><summary>' + esc(item.id) + '</summary>' + (item.primaryPrompt ? label('Opening prompt', item.primaryPrompt) : '');
      item.transcript.forEach(turn => { html += label(turn.role === 'user' ? 'Student' : 'Cadence', turn.content); });
      if (item.rubricCriteria) html += '<details><summary>Approved criteria and saved scores</summary>' + item.rubricCriteria.map(criterion =>
        label(criterion.label + ' · ' + (item.criterionScores?.[criterion.id] ?? '—') + '/2', criterion.guidance)).join('') + '</details>';
      html += referenceBlock(item.reference) + '</details>';
    });
    return html + '</details>';
  }

  function localDate(value) {
    if (!value) return '';
    const d = new Date(value);
    if (!Number.isFinite(d.getTime())) return '';
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  function scoreComparison(result) {
    return '<table class="er-comparison" data-er-score-comparison><caption>Assessment scores</caption><thead><tr><th scope="col">Component</th><th scope="col">Original</th><th scope="col">Corrected</th></tr></thead><tbody>' +
      correctionScores.map(name => '<tr data-er-score="' + name + '"><th scope="row">' + scoreLabels[name] + '</th><td>' +
        reviewedPercent(result.originalScores?.[name], correctionMinimums[name]) + '</td><td>' +
        reviewedPercent(result.correctedScores?.[name], correctionMinimums[name]) + '</td></tr>').join('') + '</tbody></table>' +
      '<p class="er-muted">Scores display to two decimal places; requirement decisions use unrounded values. A value just below a minimum is shown as below that minimum.</p>';
  }

  function caseComparison(cases) {
    if (!cases?.length) return '';
    return '<table class="er-comparison" data-er-case-comparison><caption>Applied case comparison</caption><thead><tr><th scope="col">Case</th><th scope="col">Original</th><th scope="col">Corrected</th></tr></thead><tbody>' +
      cases.map(item => '<tr><th scope="row">' + esc(item.id) + '</th><td>' + reviewedPercent(item.originalScore) + '</td><td>' + reviewedPercent(item.correctedScore) + '</td></tr>').join('') +
      '</tbody></table>' + (cases.every(item => item.writtenScorePreserved === true) ? '<p class="er-muted">Written-answer scores are unchanged.</p>' : '');
  }

  function allCorrectionGatesPass(preview) {
    return preview?.eligible === true && Array.isArray(preview.gates) && preview.gates.length === 5 &&
      correctionGateIds.every(id => preview.gates.filter(gate => gate.id === id).length === 1 && preview.gates.find(gate => gate.id === id).passed === true);
  }

  function gateComparison(preview) {
    return '<h5>Certification requirements</h5><ul class="er-gates">' + correctionGateIds.map(id => {
      const gate = preview.gates?.find(item => item.id === id);
      return '<li data-er-gate="' + id + '"><strong>' + esc(gate?.label || (id === 'criticalDomains' ? 'Critical safety domains' : scoreLabels[id] || id)) + '</strong> — ' +
        (gate?.passed === true ? 'Met' : 'Not met') + (gate?.minimum != null ? ' · ' + reviewedPercent(gate.score, gate.minimum) + ' / ' + reviewedPercent(gate.minimum) + ' required' : '') + '</li>';
    }).join('') + '</ul>';
  }

  function correctionSection(data) {
    const result = data.resultCorrection;
    if (result) return '<section class="er-correction" data-er-correction-record><h4>Reviewed result approved</h4>' +
      '<p>Attempt ' + esc(result.attemptNumber) + ' has an approved scoring correction. Original assessment evidence is preserved.</p>' +
      label('Approved by', result.approvedBy) + label('Approved on', date(result.approvedAt)) + label('Approval reason', result.reason) +
      label('Correction policy', result.policy) + scoreComparison(result) + caseComparison(result.cases) +
      '<p class="er-muted">The reviewed result is recorded. Certificate issuance is a separate action in the student record.</p></section>';
    return '<section class="er-correction" data-er-correction><h4>Review a scoring correction</h4>' +
      '<p>Complete and save the educator check-in, then preview the result before making an approval decision. The check-in confirms the reviewed result; new practice answers do not add exam points.</p>' +
      '<p class="er-muted" data-er-correction-note>' + esc(data.correctionIssue || 'Preview the preserved attempt under the approved correction policy.') + '</p>' +
      '<div class="er-actions"><button type="button" class="btn" data-er-preview-correction' + (data.canPreviewCorrection ? '' : ' disabled') + '>Preview reviewed result</button>' +
      '<button type="button" class="btn" data-er-reload>Reload saved review</button></div>' +
      '<div data-er-correction-preview></div><form data-er-correction-approval hidden>' +
      '<label>Reason for approving the correction<textarea name="correctionReason" maxlength="4000" required></textarea></label>' +
      '<p class="er-muted">Approval records a passing reviewed result. Issue the certificate separately from the student record.</p>' +
      '<button type="submit" class="btn primary" data-er-approve-correction disabled>Approve reviewed result</button></form></section>';
  }

  function notesForm(data) {
    const review = data.review?.review || emptyReview();
    const canEdit = data.canEdit && !data.resultCorrection;
    const disabled = canEdit ? '' : ' disabled';
    const fields = [
      ['independentDemonstration', 'What the student demonstrated independently', 'Record the decisions and reasoning shown in fresh practice situations.'],
      ['gaps', 'Remaining gaps or uncertainties', 'Separate an omission from an explicitly incorrect or unsafe decision.'],
      ['teaching', 'Teaching and clarification provided', 'Record the teaching, or state that none was needed.'],
      ['reviewPlan', 'Review completed and next steps', 'Record readiness evidence and any additional practice required.'],
    ];
    return '<h4>Private educator notes</h4><p class="er-muted">These notes stay in the educator workspace. Save the completed check-in before separately approving a reviewed result or authorizing a retake.</p>' +
      '<form data-er-notes><label><input type="checkbox" name="sessionCompleted"' + (review.sessionCompleted ? ' checked' : '') + disabled + '>Educator check-in completed</label>' +
      '<p class="er-muted">A scoring-review check-in may take place by phone. Authorizing attempt four requires a completed live-video remediation session.</p>' +
      '<label>Session date and time<input type="datetime-local" name="sessionAt" value="' + esc(localDate(review.sessionAt)) + '"' + disabled + '></label>' +
      fields.map(([name, title, hint]) => '<label>' + esc(title) + '<textarea name="' + name + '" maxlength="8000"' + disabled + '>' + esc(review[name]) + '</textarea><span class="er-muted">' + esc(hint) + '</span></label>').join('') +
      '<label>Educator decision<select name="decision"' + disabled + '>' + [
        ['review_in_progress', 'Review in progress'], ['further_review', 'More review or practice needed'], ['ready_for_attempt4', 'Ready for a fourth assessment'], ['ready_for_result_correction', 'Ready to approve a reviewed scoring correction'],
      ].map(([value, title]) => '<option value="' + value + '"' + (review.decision === value ? ' selected' : '') + '>' + title + '</option>').join('') + '</select></label>' +
      '<div class="er-actions">' + (canEdit ? '<button class="btn" type="submit">Save educator notes</button>' : '') +
      (canEdit ? '<button class="btn" type="button" data-er-authorize' + (data.canAuthorize ? '' : ' disabled') + '>Authorize attempt four</button>' : '') + '</div></form>' +
      '<p class="er-muted" data-er-authorization-note>' + esc(data.resultCorrection ? 'The approved review is preserved and locked.' : data.authorizationIssue || 'The saved review is ready for your separate authorization decision.') + '</p>';
  }

  function referenceImporter() {
    return '<details data-er-import><summary>Install private educator reference examples</summary>' +
      '<p>Choose the private JSON reference file, review its examples, and confirm before installation. No examples are added to public website files.</p>' +
      '<label>Reference JSON file<input type="file" accept=".json,application/json" data-er-reference-file></label>' +
      '<div data-er-reference-preview></div><label><input type="checkbox" data-er-reference-reviewed disabled>I have reviewed these examples against the approved rubrics and approve them for educator use.</label>' +
      '<button type="button" class="btn" data-er-import-submit disabled>Install reviewed examples</button><div class="er-status" role="status" aria-live="polite" data-er-import-status></div></details>';
  }

  function mount(options) {
    const { root, student, requests, actor, api, onUpdated } = options;
    if (!root || !['owner', 'admin'].includes(actor?.role) || !student?.userId || !requests?.length) return;
    style();
    root.classList.add('educator-review');
    root.dataset.erDirty = 'false';
    root.innerHTML = '<h3>Educator workspace</h3><p class="er-muted">Review submitted assessment evidence and record the educator session.</p>' +
      requests.map(request => '<div class="list-item">Requested ' + esc(date(request.requested_at)) + '<div class="list-actions"><button class="btn" data-er-open="' + esc(request.id) + '">Open educator review</button></div></div>').join('') +
      '<div data-er-workspace></div>';
    const workspace = root.querySelector('[data-er-workspace]');
    let requestId = null;
    let data = null;
    let dirty = false;
    let generation = 0;
    let busy = false;
    let preview = null;
    let correctionNeedsReload = false;
    const disabledBefore = new Map();
    const scope = () => ({ userId: student.userId, requestId, courseSlug: 'headspa-mastery' });
    function notice(message, error = false) {
      const node = workspace.querySelector('[data-er-status]');
      if (node) { node.textContent = message; node.classList.toggle('error', error); }
    }
    function correctionActions() {
      const previewButton = workspace.querySelector('[data-er-preview-correction]');
      const approveButton = workspace.querySelector('[data-er-approve-correction]');
      const reason = workspace.querySelector('[name="correctionReason"]');
      if (previewButton) previewButton.disabled = busy || dirty || correctionNeedsReload || !data?.canPreviewCorrection;
      if (approveButton) approveButton.disabled = busy || dirty || correctionNeedsReload || !data?.canPreviewCorrection || !allCorrectionGatesPass(preview) || !reason?.value.trim();
    }
    function setBusy(value) {
      busy = value;
      root.dataset.erBusy = String(value);
      if (value) root.querySelectorAll('button, input, select, textarea').forEach(control => {
        if (!disabledBefore.has(control)) disabledBefore.set(control, control.disabled);
        control.disabled = true;
      });
      else {
        disabledBefore.forEach((disabled, control) => { if (control.isConnected) control.disabled = disabled; });
        disabledBefore.clear();
        correctionActions();
      }
    }
    function invalidateCorrection(message, reload = false) {
      preview = null;
      correctionNeedsReload = reload;
      workspace.querySelector('[data-er-correction-preview]')?.replaceChildren();
      const form = workspace.querySelector('[data-er-correction-approval]');
      if (form) { form.hidden = true; form.reset(); }
      const note = workspace.querySelector('[data-er-correction-note]');
      if (note && message) note.textContent = message;
      correctionActions();
    }
    async function load(message = '') {
      const current = ++generation;
      const result = await api('/educator-review?' + new URLSearchParams(scope()));
      if (current !== generation || !root.isConnected) return;
      data = result; dirty = false; root.dataset.erDirty = 'false';
      preview = null; correctionNeedsReload = false;
      workspace.innerHTML = '<hr><h3>Private educator review</h3>' +
        '<p class="er-muted">Use fresh practice situations when teaching. Keep exact exam answers and educator examples private.</p>' +
        (data.request.attempt4_authorized ? '<p class="er-warning">Attempt four authorized ' + esc(date(data.request.authorized_at)) + '. Previous scores remain unchanged.</p>' : '') +
        '<div class="er-status" role="status" aria-live="polite" data-er-status></div>' +
        (data.resultCorrection ? correctionSection(data) : '') +
        data.attempts.map((attempt, index) => attemptBlock(attempt, index, data.resultCorrection)).join('') + notesForm(data) +
        (data.resultCorrection ? '' : correctionSection(data)) + referenceImporter();
      wireNotes(); wireCorrection(); wireImport(); notice(message);
      if (busy) setBusy(true);
    }
    root.querySelectorAll('[data-er-open]').forEach(button => button.addEventListener('click', async () => {
      if (busy) return;
      if (dirty && !window.confirm('Discard unsaved educator notes and open another review?')) return;
      requestId = button.dataset.erOpen;
      workspace.innerHTML = '<p role="status">Loading private educator review…</p>';
      setBusy(true);
      try { await load(); } catch (error) { if (root.isConnected) workspace.innerHTML = '<p class="er-status error" role="alert">' + esc(error.message) + '</p>'; }
      finally { setBusy(false); }
    }));
    function wireNotes() {
      const form = workspace.querySelector('[data-er-notes]');
      const authorize = workspace.querySelector('[data-er-authorize]');
      form.addEventListener('input', () => {
        if (busy || !data.canEdit || data.resultCorrection) return;
        dirty = true; root.dataset.erDirty = 'true';
        if (authorize) authorize.disabled = true;
        invalidateCorrection('Save the changed notes, then preview the reviewed result again.');
        notice('Unsaved notes. Save the completed review before previewing a correction or authorizing a retake.');
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (busy || !data.canEdit || data.resultCorrection) return;
        const values = new FormData(form);
        const review = {
          sessionCompleted: values.get('sessionCompleted') === 'on',
          sessionAt: values.get('sessionAt') ? new Date(values.get('sessionAt')).toISOString() : null,
          independentDemonstration: values.get('independentDemonstration'), gaps: values.get('gaps'),
          teaching: values.get('teaching'), reviewPlan: values.get('reviewPlan'), decision: values.get('decision'),
        };
        invalidateCorrection('Save the changed notes, then preview the reviewed result again.');
        setBusy(true);
        try {
          await api('/educator-review', { method: 'POST', body: JSON.stringify({ action: 'save_review', ...scope(), expectedRevision: data.review?.revision || 0, review }) });
          if (!root.isConnected) return;
          await load('Educator notes saved. Result approval and attempt-four authorization remain separate actions.');
          if (root.isConnected && onUpdated) await onUpdated();
        } catch (error) { notice(error.message + ' Your unsaved form is still here.', true); }
        finally { setBusy(false); }
      });
      if (authorize) authorize.addEventListener('click', async () => {
        if (busy || dirty || !data.canAuthorize || data.resultCorrection) return;
        if (!window.confirm('Authorize this student’s fourth full assessment after the completed live-video remediation session? A phone scoring-review check-in does not meet this retake requirement. This does not change any score or award certification.')) return;
        invalidateCorrection('Reload the saved review before previewing a correction.', true);
        setBusy(true);
        try {
          await api('/educator-review', { method: 'POST', body: JSON.stringify({ action: 'authorize_attempt4', ...scope(), expectedRevision: data.review.revision, confirm: true }) });
          if (!root.isConnected) return;
          await load('Attempt four is authorized. No email was sent. Tell the student to reopen the final assessment when ready.');
          if (root.isConnected && onUpdated) await onUpdated();
        } catch (error) { notice(error.message, true); }
        finally { setBusy(false); }
      });
    }
    function wireCorrection() {
      const panel = workspace.querySelector('[data-er-correction]');
      if (!panel) return;
      const form = panel.querySelector('[data-er-correction-approval]');
      const reason = form.querySelector('[name="correctionReason"]');
      const previewButton = panel.querySelector('[data-er-preview-correction]');
      panel.querySelector('[data-er-reload]').addEventListener('click', async () => {
        if (busy || (dirty && !window.confirm('Discard unsaved educator notes and reload the saved review?'))) return;
        setBusy(true);
        try { await load('Saved review reloaded. Preview the reviewed result before approval.'); }
        catch (error) { invalidateCorrection('Reload the saved review before continuing.', true); notice(error.message, true); }
        finally { setBusy(false); }
      });
      previewButton.addEventListener('click', async () => {
        if (busy || dirty || correctionNeedsReload || !data.canPreviewCorrection) return;
        invalidateCorrection('Calculating the reviewed result…');
        const current = generation;
        const revision = data.review?.revision;
        setBusy(true);
        try {
          const result = await api('/educator-review', { method: 'POST', body: JSON.stringify({ action: 'preview_result_correction', ...scope(), expectedRevision: revision }) });
          if (!root.isConnected || current !== generation || dirty) return;
          const proposed = result.preview;
          if (!proposed || typeof proposed.fingerprint !== 'string' || !proposed.fingerprint || proposed.reviewRevision !== revision ||
            proposed.attemptId !== data.request.attempt_id || proposed.attemptNumber !== 3) throw new Error('The preview no longer matches this saved review.');
          preview = proposed;
          panel.querySelector('[data-er-correction-preview]').innerHTML = '<h5>Attempt ' + esc(preview.attemptNumber) + ' · proposed correction</h5>' +
            label('Correction policy', preview.policy) + scoreComparison(preview) + caseComparison(preview.cases) + gateComparison(preview) +
            (allCorrectionGatesPass(preview) ? '<p>All five certification requirements are met.</p>' : '<p class="er-warning">' + esc(preview.issue || 'This comparison cannot be approved. Review the unmet requirements.') + '</p>');
          panel.querySelector('[data-er-correction-note]').textContent = allCorrectionGatesPass(preview) ? 'Review the comparison and enter your reason before approving.' : 'Approval is unavailable for this comparison.';
          form.hidden = !allCorrectionGatesPass(preview);
        } catch (error) {
          invalidateCorrection('Preview unavailable. Reload the saved review before trying again.', true);
          notice(error.message, true);
        } finally { setBusy(false); }
      });
      reason.addEventListener('input', correctionActions);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (busy || dirty || correctionNeedsReload || !data.canPreviewCorrection || !allCorrectionGatesPass(preview) || !reason.value.trim()) return;
        const candidate = preview;
        const approvalReason = reason.value.trim();
        const exact = value => String(Number(value) * 100) + '%';
        const comparison = correctionScores.map(name => scoreLabels[name] + ': ' + exact(candidate.originalScores[name]) + ' → ' + exact(candidate.correctedScores[name])).join('\n');
        if (!window.confirm('Approve this reviewed result for ' + (student.name || student.email || 'this student') + '?\nAttempt ' + candidate.attemptNumber + '\n' + comparison +
          '\nAll five certification requirements are met.\n\nReason: ' + approvalReason + '\n\nThis records a passing result and preserves the original evidence. Certificate issuance is a separate action.')) return;
        const current = generation;
        setBusy(true);
        try {
          await api('/educator-review', { method: 'POST', body: JSON.stringify({ action: 'approve_reviewed_result', ...scope(), expectedRevision: data.review.revision, previewFingerprint: candidate.fingerprint, reason: approvalReason, confirm: true }) });
          if (!root.isConnected || current !== generation) return;
          await load('Reviewed result approved. Use Issue Certificate in the student record when ready. No email was sent.');
          if (root.isConnected && onUpdated) await onUpdated({ reloadStudent: true, requestId });
        } catch (error) {
          invalidateCorrection('The approval was not confirmed. Reload the saved review to check its current result before continuing.', true);
          notice(error.message, true);
        } finally { setBusy(false); }
      });
    }
    function wireImport() {
      const panel = workspace.querySelector('[data-er-import]');
      const file = panel.querySelector('[data-er-reference-file]');
      const preview = panel.querySelector('[data-er-reference-preview]');
      const reviewed = panel.querySelector('[data-er-reference-reviewed]');
      const submit = panel.querySelector('[data-er-import-submit]');
      const status = panel.querySelector('[data-er-import-status]');
      let entries = null;
      file.addEventListener('change', async () => {
        if (busy) return;
        entries = null; reviewed.checked = false; reviewed.disabled = true; submit.disabled = true; preview.textContent = ''; status.textContent = '';
        const selected = file.files?.[0]; if (!selected) return;
        try {
          if (selected.size > 500000) throw new Error('Reference file must be smaller than 500 KB.');
          const parsed = JSON.parse(await selected.text());
          const candidate = Array.isArray(parsed) ? parsed : parsed.entries;
          if (!Array.isArray(candidate) || candidate.length < 1 || candidate.length > 20) throw new Error('The file must contain between 1 and 20 entries.');
          entries = candidate;
          preview.innerHTML = '<p>' + candidate.length + ' examples to review.</p>' + candidate.map(entry => '<details><summary>' + esc(entry.item_id) + ' ' + esc(entry.part_id || '') + '</summary>' +
            label('Assessment / bank / reference version', [entry.assessment_version, entry.bank_version, entry.reference_version].join(' / ')) +
            label('Source', entry.source_ref) + label('Proposed example', entry.example_answer) + '</details>').join('');
          reviewed.disabled = false;
        } catch (error) { status.textContent = error.message; status.classList.add('error'); }
      });
      reviewed.addEventListener('change', () => { submit.disabled = !entries || !reviewed.checked; });
      submit.addEventListener('click', async () => {
        if (busy || !entries || !reviewed.checked) return;
        if (!window.confirm('Install these reviewed examples privately for educators? Existing reference versions cannot be overwritten.')) return;
        setBusy(true);
        try {
          const result = await api('/educator-review', { method: 'POST', body: JSON.stringify({ action: 'import_references', confirm: true, entries }) });
          if (!root.isConnected) return;
          status.textContent = result.inserted + ' examples installed; ' + result.unchanged + ' already present.'; status.classList.remove('error');
          if (!dirty) await load(status.textContent);
        } catch (error) { status.textContent = error.message; status.classList.add('error'); }
        finally { setBusy(false); }
      });
    }
  }
  window.AIMTEducatorReviewAdmin = { mount };
})();
