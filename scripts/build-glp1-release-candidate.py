#!/usr/bin/env python3
"""Build the public course shell from the reviewed prototype; preserve its lessons.

Run from any directory. This creates only glp1-hair-shift.html. The authoring
prototype and its scientific review status remain unchanged.
"""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'docs/free-courses/glp1-hair-loss/claude-combined/prototype/glp1-course-prototype.html'
ENTRY = ROOT / 'docs/free-courses/shared/free-course-entry.html'
FRAME = ROOT / 'docs/free-courses/shared/glp1-classroom-frame.html'


def classroom_preview(html):
    """Replace only the surrounding frame; keep the reviewed lessons/runtime intact."""
    start = html.index('<a class="skip-link"')
    end = html.index('<noscript>', start)
    menu = re.search(r'<details class="info-card course-menu".*?</details>', html[start:end], flags=re.S)
    if not menu:
        raise ValueError('Expected one existing course contents disclosure')
    progress = ('<div class="ac-progress"><p class="ac-progress-label" data-progress-count>'
                '0 of 4 modules marked complete</p><div class="ac-progress-track" aria-hidden="true">'
                '<span id="classroom-progress"></span></div></div>')
    contents = menu.group().replace('</summary>', '</summary>' + progress, 1)
    frame = FRAME.read_text().replace('COURSE_MENU', contents)
    html = html[:start] + frame + html[end:]
    html = html.replace('<body class="fc-course-locked">', '<body class="fc-course-locked aimt-classroom">', 1)
    html = html.replace('</main><div id="tip"', '</main></div><div id="tip"', 1)
    html = html.replace('</head>', '<link rel="stylesheet" href="/assets/css/aimt-course-classroom-preview.css">\n</head>', 1)
    html = html.replace('<script type="module" src="/assets/js/aimt-free-course-access.mjs">',
                        '<script src="/assets/js/aimt-course-classroom-preview.js"></script>\n'
                        '<script type="module" src="/assets/js/aimt-free-course-access.mjs">', 1)
    return html

def build():
    source = SOURCE.read_text()
    gate = ENTRY.read_text()
    values = {
        'COURSE_SLUG': 'glp1-hair-shift',
        'COURSE_PATH': 'glp1-hair-shift',
        'COURSE_LENGTH': 'Four connected modules',
        'COURSE_TITLE': 'The GLP-1 Hair Shift',
        'COURSE_INTRO': 'Understand the hair changes your clients are asking about. Follow one consultation from the first question to a thoughtful, practical plan.',
        'COURSE_OUTCOMES': '<li>Connect the hair cycle, treatment history and the timing of shedding.</li><li>Use evidence and careful observation to ask more useful questions.</li><li>Leave with language you can use and a printable Client Conversation Guide.</li>',
    }
    for key, value in values.items():
        gate = gate.replace(key, value)
    gate = re.sub(r'<!--.*?-->\s*', '', gate, flags=re.S)
    html = source.replace('<title>The GLP-1 Hair Shift · Course Preview | AIMT</title>', '<title>The GLP-1 Hair Shift · Free Course | AIMT</title>', 1)
    html = html.replace('<meta name="robots" content="noindex, nofollow">', '<meta name="description" content="A free AIMT course connecting GLP-1 treatment, shedding and the client consultation. Four modules, practical activities and a printable conversation guide.">\n<link rel="canonical" href="https://aimtrichology.com/glp1-hair-shift">', 1)
    html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<script src="/assets/js/aimt-free-course-boot.js"></script>', 1)
    html = html.replace('</head>', '<link rel="stylesheet" href="/assets/css/aimt-learning-surfaces.css">\n'
                        '<link rel="stylesheet" href="/assets/css/aimt-free-course-access.css">\n</head>', 1)
    html = html.replace('<body>', '<body class="fc-course-locked">\n' + gate, 1)
    html = html.replace('<span class="ln-dash">Course preview</span>', '<span class="ln-dash">Free course</span>', 1)
    html, count = re.subn(r'<details class="review-tools" id="course-review">.*?</details>', '', html, count=1, flags=re.S)
    if count != 1:
        raise ValueError('Expected one author-only image recommendation panel')
    html = html.replace("idBox.addEventListener('change',", "if (idBox) idBox.addEventListener('change',", 1)
    html = html.replace('<div class="guide-actions">', '<div class="guide-actions"><a class="sb-btn" href="/assets/downloads/free-courses/glp1-client-conversation-guide.pdf" download>Download guide (PDF)</a>', 1)
    preview_link = 'href="https://docs-glp1-course-authoring.aimt-site.pages.dev/glp1-design-preview"'
    if html.count(preview_link) != 1:
        raise ValueError('Expected one authoring-preview link in the downloadable guide')
    html = html.replace(preview_link, 'href="https://aimtrichology.com/glp1-hair-shift"', 1)
    html = html.replace('</main><div id="tip" role="tooltip" hidden></div>', '</main><div id="tip" role="tooltip" hidden></div></div>', 1)
    html = html.replace('</script></body></html>', '</script>\n<script type="module" src="/assets/js/aimt-free-course-access.mjs"></script>\n</body></html>', 1)
    if 'COURSE_TITLE' in html or html.count('id="freeCourseContent"') != 1 or html.count('src="/assets/js/aimt-free-course-access.mjs"') != 1:
        raise ValueError('Incomplete course wrapper')
    (ROOT / 'glp1-hair-shift.html').write_text(classroom_preview(html))

if __name__ == '__main__':
    build()

