#!/usr/bin/env python3
"""Build the AIMT guide PDF from the existing standalone HTML, without network calls.

Requires ReportLab. The source HTML remains the wording authority. The build
uses locally installed Montserrat/Outfit/Playfair Display when all required
faces are available; otherwise it embeds Liberation Sans/Serif (the HTML's
Arial/Georgia-style fallbacks). Pass --font-dir to supply local brand fonts.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
from dataclasses import dataclass, field
from html.parser import HTMLParser
from pathlib import Path
from typing import Union

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    HRFlowable, KeepTogether, PageBreak, Paragraph, SimpleDocTemplate,
    Spacer, Table, TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'docs/free-courses/glp1-hair-loss/claude-combined/prototype/glp1-client-conversation-guide.html'
OUTPUT = ROOT / 'assets/downloads/free-courses/glp1-client-conversation-guide.pdf'
COURSE_REFERENCE = 'https://aimtrichology.com/glp1-hair-shift'
CHARCOAL = colors.HexColor('#262626')
MUTED = colors.HexColor('#5a4b3f')
IVORY = colors.HexColor('#faf8f5')
RULE = colors.HexColor('#ded9d1')


@dataclass
class Node:
    tag: str
    attrs: dict[str, str] = field(default_factory=dict)
    children: list[Union['Node', str]] = field(default_factory=list)

    def all(self, tag: str | None = None, css_class: str | None = None):
        for child in self.children:
            if isinstance(child, Node):
                if (tag is None or child.tag == tag) and (
                    css_class is None or css_class in child.attrs.get('class', '').split()
                ):
                    yield child
                yield from child.all(tag, css_class)

    def text(self) -> str:
        return ''.join(
            child if isinstance(child, str) else ('\n' if child.tag == 'br' else child.text())
            for child in self.children
        )


class DocumentParser(HTMLParser):
    VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'}

    def __init__(self, source: str):
        super().__init__(convert_charrefs=True)
        self.root = Node('document')
        self.stack = [self.root]
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        node = Node(tag, dict(attrs))
        self.stack[-1].children.append(node)
        if tag not in self.VOID:
            self.stack.append(node)

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, 0, -1):
            if self.stack[index].tag == tag:
                self.stack = self.stack[:index]
                break

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def inline(node: Node) -> str:
    result = []
    for child in node.children:
        if isinstance(child, str):
            result.append(html.escape(child))
        elif child.tag == 'br':
            result.append('<br/>')
        elif child.tag in {'strong', 'b', 'em', 'i'}:
            tag = 'b' if child.tag in {'strong', 'b'} else 'i'
            result.append(f'<{tag}>{inline(child)}</{tag}>')
        elif child.tag == 'a':
            url = html.escape(child.attrs['href'], quote=True)
            result.append(f'<a href="{url}" color="#5a4b3f"><u>{inline(child)}</u></a>')
        else:
            result.append(inline(child))
    return ''.join(result)


def register_fonts(extra_dir: Path | None):
    search_roots = [extra_dir] if extra_dir else []
    search_roots += [Path('/usr/share/fonts'), Path('/usr/local/share/fonts'), Path.home() / '.fonts', Path('/Library/Fonts')]
    files = sorted({p for root in search_roots if root and root.exists() for p in root.rglob('*.ttf')})
    by_name = {p.name.lower(): p for p in files}
    families = [
        ('AIMT brand fonts', {
            'Heading': 'Montserrat-SemiBold.ttf', 'Title': 'Montserrat-Bold.ttf',
            'Body': 'Outfit-Regular.ttf', 'BodyBold': 'Outfit-Medium.ttf',
            'Italic': 'PlayfairDisplay-Italic.ttf',
        }),
        ('Embedded Liberation fallback', {
            'Heading': 'LiberationSans-Bold.ttf', 'Title': 'LiberationSans-Bold.ttf',
            'Body': 'LiberationSans-Regular.ttf', 'BodyBold': 'LiberationSans-Bold.ttf',
            'Italic': 'LiberationSerif-Italic.ttf',
        }),
    ]
    for label, names in families:
        if not all(name.lower() in by_name for name in names.values()):
            continue
        selected = {}
        for role, filename in names.items():
            path = by_name[filename.lower()]
            pdfmetrics.registerFont(TTFont('AIMT-' + role, str(path)))
            selected[role] = {'filename': filename, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
        pdfmetrics.registerFontFamily('AIMT-Body', normal='AIMT-Body', bold='AIMT-BodyBold', italic='AIMT-Italic', boldItalic='AIMT-Italic')
        return label, selected
    raise SystemExit('Local brand fonts or Liberation Sans/Serif TTF files are required. Supply them with --font-dir; no fonts are fetched from the network.')


class StableCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        kwargs['invariant'] = 1
        super().__init__(*args, **kwargs)


def build(source: Path, output: Path, font_dir: Path | None):
    source_bytes = source.read_bytes()
    root = DocumentParser(source_bytes.decode('utf-8')).root
    main = next(root.all('main'))
    opener = next(main.all('header'))
    sections = list(main.all('section', 'guide-section'))
    if len(sections) != 12:
        raise ValueError(f'Expected all 12 guide sections, found {len(sections)}')
    for number, section in enumerate(sections, 1):
        heading = next(section.all('h2')).text()
        if not heading.startswith(f'{number} · '):
            raise ValueError(f'Unexpected guide order: {heading}')

    font_label, font_files = register_fonts(font_dir)
    styles = {
        'body': ParagraphStyle('Body', fontName='AIMT-Body', fontSize=11.2, leading=16.2, textColor=CHARCOAL, spaceAfter=0, alignment=TA_LEFT),
        'heading': ParagraphStyle('Heading', fontName='AIMT-Heading', fontSize=12.2, leading=16.5, textColor=CHARCOAL, spaceAfter=6),
        'eyebrow': ParagraphStyle('Eyebrow', fontName='AIMT-Heading', fontSize=8.6, leading=12, textColor=MUTED, spaceAfter=7),
        'title': ParagraphStyle('Title', fontName='AIMT-Title', fontSize=29, leading=33, textColor=CHARCOAL, spaceAfter=4),
        'tagline': ParagraphStyle('Tagline', fontName='AIMT-Italic', fontSize=19, leading=24, textColor=CHARCOAL),
        'intro': ParagraphStyle('Intro', fontName='AIMT-Italic', fontSize=11.4, leading=15.7, textColor=MUTED),
        'cell': ParagraphStyle('Cell', fontName='AIMT-Body', fontSize=10.4, leading=14.3, textColor=CHARCOAL),
        'cellhead': ParagraphStyle('CellHead', fontName='AIMT-Heading', fontSize=10.3, leading=14, textColor=CHARCOAL),
        'note': ParagraphStyle('Note', fontName='AIMT-Body', fontSize=9.5, leading=13.4, textColor=MUTED),
    }
    width, height = A4
    margin = 47
    # SimpleDocTemplate frames have 6 pt left/right padding. Match tables to
    # the actual paragraph measure so their right edges remain aligned.
    inner_width = width - margin * 2 - 12
    output.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(str(output), pagesize=A4, rightMargin=margin, leftMargin=margin,
        topMargin=38, bottomMargin=45, title='GLP-1 & Hair — Your Client Conversation Guide',
        author='American Institute of Modern Trichology', subject='AIMT practitioner reference', pageCompression=1)

    def footer(pdf, document):
        pdf.saveState()
        pdf.setStrokeColor(RULE)
        pdf.setLineWidth(.55)
        pdf.line(margin, 32, width - margin, 32)
        pdf.setFillColor(MUTED)
        pdf.setFont('AIMT-Body', 8)
        pdf.drawString(margin, 20, 'AIMT · Practitioner reference')
        pdf.drawRightString(width - margin, 20, str(document.page))
        pdf.restoreState()

    header_stack = [
        Paragraph(inline(next(opener.all(css_class='mo-eyebrow'))), styles['eyebrow']),
        Paragraph(inline(next(opener.all('h1'))).upper(), styles['title']),
        Paragraph(inline(next(opener.all(css_class='mo-tagline'))), styles['tagline']),
    ]
    header = Table([[header_stack]], colWidths=[inner_width])
    header.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), IVORY),
        ('LEFTPADDING', (0, 0), (-1, -1), 17), ('RIGHTPADDING', (0, 0), (-1, -1), 17),
        ('TOPPADDING', (0, 0), (-1, -1), 15), ('BOTTOMPADDING', (0, 0), (-1, -1), 15),
    ]))
    direct_paragraphs = [x for x in main.children if isinstance(x, Node) and x.tag == 'p']
    intro, footnote, source_note = direct_paragraphs
    # Change only the generated guide's return destination, never its source text.
    next(source_note.all('a')).attrs['href'] = COURSE_REFERENCE
    story = [header, Spacer(1, 11), Paragraph(inline(intro), styles['intro']), Spacer(1, 13)]
    for number, section in enumerate(sections, 1):
        if number == 7:
            story += [PageBreak(), Paragraph('GLP-1 &amp; Hair', styles['heading']),
                Paragraph('Your Client Conversation Guide', styles['tagline']), Spacer(1, 16)]
        block = [HRFlowable(width='100%', thickness=.55, color=RULE, spaceBefore=0, spaceAfter=8),
                 Paragraph(inline(next(section.all('h2'))), styles['heading'])]
        for child in section.children:
            if not isinstance(child, Node):
                continue
            if child.tag == 'p':
                block.append(Paragraph(inline(child), styles['body']))
            elif child.tag == 'table':
                rows = []
                for row in child.all('tr'):
                    rows.append([Paragraph(inline(cell), styles['cellhead' if cell.tag == 'th' else 'cell'])
                                 for cell in row.children if isinstance(cell, Node) and cell.tag in {'th', 'td'}])
                table = Table(rows, colWidths=[inner_width / 3] * 3, hAlign='LEFT')
                table.setStyle(TableStyle([
                    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                    ('BACKGROUND', (0, 0), (-1, 0), IVORY),
                    ('GRID', (0, 0), (-1, -1), .5, RULE),
                    ('LEFTPADDING', (0, 0), (-1, -1), 9), ('RIGHTPADDING', (0, 0), (-1, -1), 9),
                    ('TOPPADDING', (0, 0), (-1, -1), 8), ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
                ]))
                block.append(table)
        block.append(Spacer(1, 12))
        story.append(KeepTogether(block))
    story += [Spacer(1, 3), Paragraph(inline(footnote), styles['note']), Spacer(1, 7),
              Paragraph(inline(source_note), styles['note'])]
    doc.build(story, onFirstPage=footer, onLaterPages=footer, canvasmaker=StableCanvas)
    return {
        'source_sha256': hashlib.sha256(source_bytes).hexdigest(), 'sections': len(sections),
        'pdf_sha256': hashlib.sha256(output.read_bytes()).hexdigest(),
        'font_selection': font_label, 'font_files': font_files,
        'course_reference': next(source_note.all('a')).attrs['href'],
        'wording_policy': 'Source HTML text preserved; title casing follows its existing uppercase CSS. Repeated running title and page footer added.',
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=SOURCE)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    parser.add_argument('--font-dir', type=Path)
    parser.add_argument('--manifest', type=Path, help='Optional build receipt JSON (not needed by learners).')
    args = parser.parse_args()
    manifest = build(args.source, args.output, args.font_dir)
    if args.manifest:
        args.manifest.parent.mkdir(parents=True, exist_ok=True)
        args.manifest.write_text(json.dumps(manifest, indent=2) + '\n')
    print(json.dumps(manifest, indent=2))


if __name__ == '__main__':
    main()
