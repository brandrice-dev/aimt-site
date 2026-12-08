/* Educator workspace UI. Exact answers, rubrics, examples and private notes
   are fetched only after the owner/admin endpoint authorizes each request.
   This public script contains no assessment keys or student records. */
(function () {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const percent = value => value == null ? '—' : (Number(value) * 100).toFixed(1) + '%';
  const scoreLabels = { knowledge: 'Knowledge', appliedCases: 'Applied cases', interview: 'Interview', overall: 'Overall' };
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

  function caseBlock(item) {
    let html = '<details><summary>' + esc(item.id) + ' · ' + percent(item.score) + '</summary>';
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

  function attemptBlock(attempt, index) {
    let html = '<details' + (index === 0 ? ' open' : '') + '><summary>Attempt ' + attempt.attemptNumber + ' · ' + esc(decisionLabel(attempt.decision || attempt.status)) + '</summary>';
    html += '<div class="er-score">' + Object.entries(attempt.scores).map(([name, value]) => '<span>' + esc(scoreLabels[name] || name) + ' <strong>' + percent(value) + '</strong></span>').join('') + '</div>';
    html += '<p class="er-muted">Submitted ' + esc(date(attempt.decisionAt)) + ' · ' + esc(attempt.bankVersion) + '</p>';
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
    html += '</details><h4>Applied cases</h4>' + attempt.cases.map(caseBlock).join('') + '<h4>Practitioner conversations</h4>';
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

  function notesForm(data) {
    const review = data.review?.review || emptyReview();
    const disabled = data.canEdit ? '' : ' disabled';
    const fields = [
      ['independentDemonstration', 'What the student demonstrated independently', 'Record the decisions and reasoning shown in fresh practice situations.'],
      ['gaps', 'Remaining gaps or uncertainties', 'Separate an omission from an explicitly incorrect or unsafe decision.'],
      ['teaching', 'Teaching and clarification provided', 'Record the teaching, or state that none was needed.'],
      ['reviewPlan', 'Review completed and next steps', 'Record readiness evidence and any additional practice required.'],
    ];
    return '<h4>Private educator notes</h4><p class="er-muted">These notes stay in the educator workspace. Saving a readiness decision does not authorize a retake.</p>' +
      '<form data-er-notes><label><input type="checkbox" name="sessionCompleted"' + (review.sessionCompleted ? ' checked' : '') + disabled + '>Educator session completed</label>' +
      '<label>Session date and time<input type="datetime-local" name="sessionAt" value="' + esc(localDate(review.sessionAt)) + '"' + disabled + '></label>' +
      fields.map(([name, title, hint]) => '<label>' + esc(title) + '<textarea name="' + name + '" maxlength="8000"' + disabled + '>' + esc(review[name]) + '</textarea><span class="er-muted">' + esc(hint) + '</span></label>').join('') +
      '<label>Educator decision<select name="decision"' + disabled + '>' + [
        ['review_in_progress', 'Review in progress'], ['further_review', 'More review or practice needed'], ['ready_for_attempt4', 'Ready for a fourth assessment'],
      ].map(([value, title]) => '<option value="' + value + '"' + (review.decision === value ? ' selected' : '') + '>' + title + '</option>').join('') + '</select></label>' +
      '<div class="er-actions">' + (data.canEdit ? '<button class="btn" type="submit">Save educator notes</button>' : '') +
      (data.canEdit ? '<button class="btn primary" type="button" data-er-authorize' + (data.canAuthorize ? '' : ' disabled') + '>Authorize attempt four</button>' : '') + '</div></form>' +
      '<p class="er-muted" data-er-authorization-note>' + esc(data.authorizationIssue || 'The saved review is ready for your separate authorization decision.') + '</p>';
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
    const scope = () => ({ userId: student.userId, requestId, courseSlug: 'headspa-mastery' });
    function notice(message, error = false) {
      const node = workspace.querySelector('[data-er-status]');
      if (node) { node.textContent = message; node.classList.toggle('error', error); }
    }
    async function load(message = '') {
      const current = ++generation;
      const result = await api('/educator-review?' + new URLSearchParams(scope()));
      if (current !== generation || !root.isConnected) return;
      data = result; dirty = false; root.dataset.erDirty = 'false';
      workspace.innerHTML = '<hr><h3>Private educator review</h3>' +
        '<p class="er-muted">Use fresh practice situations when teaching. Keep exact exam answers and educator examples private.</p>' +
        (data.request.attempt4_authorized ? '<p class="er-warning">Attempt four authorized ' + esc(date(data.request.authorized_at)) + '. Previous scores remain unchanged.</p>' : '') +
        '<div class="er-status" role="status" aria-live="polite" data-er-status></div>' +
        data.attempts.map(attemptBlock).join('') + notesForm(data) + referenceImporter();
      wireNotes(); wireImport(); notice(message);
    }
    root.querySelectorAll('[data-er-open]').forEach(button => button.addEventListener('click', async () => {
      if (dirty && !window.confirm('Discard unsaved educator notes and open another review?')) return;
      requestId = button.dataset.erOpen;
      workspace.innerHTML = '<p role="status">Loading private educator review…</p>';
      try { await load(); } catch (error) { workspace.innerHTML = '<p class="er-status error" role="alert">' + esc(error.message) + '</p>'; }
    }));
    function wireNotes() {
      const form = workspace.querySelector('[data-er-notes]');
      const authorize = workspace.querySelector('[data-er-authorize]');
      form.addEventListener('input', () => {
        dirty = true; root.dataset.erDirty = 'true';
        if (authorize) authorize.disabled = true;
        notice('Unsaved notes. Save the completed review before authorizing a retake.');
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!data.canEdit) return;
        const values = new FormData(form);
        const review = {
          sessionCompleted: values.get('sessionCompleted') === 'on',
          sessionAt: values.get('sessionAt') ? new Date(values.get('sessionAt')).toISOString() : null,
          independentDemonstration: values.get('independentDemonstration'), gaps: values.get('gaps'),
          teaching: values.get('teaching'), reviewPlan: values.get('reviewPlan'), decision: values.get('decision'),
        };
        const submit = form.querySelector('[type=submit]'); submit.disabled = true;
        try {
          await api('/educator-review', { method: 'POST', body: JSON.stringify({ action: 'save_review', ...scope(), expectedRevision: data.review?.revision || 0, review }) });
          await load('Educator notes saved. Attempt four remains locked until separately authorized.');
          if (onUpdated) onUpdated();
        } catch (error) { notice(error.message + ' Your unsaved form is still here.', true); submit.disabled = false; }
      });
      if (authorize) authorize.addEventListener('click', async () => {
        if (dirty || !data.canAuthorize) return;
        if (!window.confirm('Authorize this student’s fourth full assessment after the completed educator session? This does not change any score or award certification.')) return;
        authorize.disabled = true;
        try {
          await api('/educator-review', { method: 'POST', body: JSON.stringify({ action: 'authorize_attempt4', ...scope(), expectedRevision: data.review.revision, confirm: true }) });
          await load('Attempt four is authorized. No email was sent. Tell the student to reopen the final assessment when ready.');
          if (onUpdated) onUpdated();
        } catch (error) { notice(error.message, true); authorize.disabled = false; }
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
        if (!entries || !reviewed.checked) return;
        if (!window.confirm('Install these reviewed examples privately for educators? Existing reference versions cannot be overwritten.')) return;
        submit.disabled = true;
        try {
          const result = await api('/educator-review', { method: 'POST', body: JSON.stringify({ action: 'import_references', confirm: true, entries }) });
          status.textContent = result.inserted + ' examples installed; ' + result.unchanged + ' already present.'; status.classList.remove('error');
          if (!dirty) await load(status.textContent);
        } catch (error) { status.textContent = error.message; status.classList.add('error'); submit.disabled = false; }
      });
    }
  }
  window.AIMTEducatorReviewAdmin = { mount };
})();
