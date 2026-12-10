/* Progressive shell enhancement. The course runtime owns routing and saved state. */
(function () {
  'use strict';
  var menu = document.getElementById('course-menu');
  var progress = document.getElementById('classroom-progress');
  if (!document.body.classList.contains('aimt-classroom') || !menu || !progress) return;
  var summary = menu.querySelector('summary');
  var desktop = window.matchMedia('(min-width: 1024px)');

  function syncProgress() {
    var count = Array.from(menu.querySelectorAll('[data-module-link] .outline-state')).filter(function (marker) {
      return marker.textContent === 'Complete';
    }).length;
    progress.style.width = (Math.min(count, 4) / 4 * 100) + '%';
  }

  function syncLayout() {
    var active = document.activeElement;
    var summaryFocused = active === summary || summary.contains(active);
    var childFocused = menu.contains(active) && !summaryFocused;
    menu.open = desktop.matches;
    if (desktop.matches && summaryFocused) {
      var current = menu.querySelector('[data-module-link][aria-current]') || menu.querySelector('[data-module-link]');
      if (current) current.focus({ preventScroll: true });
    } else if (!desktop.matches && childFocused) {
      summary.focus({ preventScroll: true });
    }
  }

  // The existing route handler closes the contents on selection. Reopen only the
  // desktop rail, after that handler has routed and focused the lesson title.
  document.addEventListener('click', function (event) {
    if (desktop.matches && event.target.closest('#course-menu')) menu.open = true;
  });
  menu.addEventListener('toggle', function () {
    if (desktop.matches && !menu.open) menu.open = true;
  });
  menu.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !desktop.matches && menu.open) {
      event.preventDefault();
      menu.open = false;
      summary.focus({ preventScroll: true });
    }
  });
  if (desktop.addEventListener) desktop.addEventListener('change', syncLayout);
  else desktop.addListener(syncLayout);

  // Observe the existing runtime's labels, never localStorage or quiz responses.
  // Only child/text changes are observed; the visual bar writes a style attribute.
  new MutationObserver(syncProgress).observe(menu, { childList: true, subtree: true, characterData: true });
  syncProgress();
  syncLayout();
})();
