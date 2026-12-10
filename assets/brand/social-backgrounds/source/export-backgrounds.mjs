#!/usr/bin/env node
/** Export AIMT social backgrounds. Requires Node.js, ImageMagick 7 and Sharp. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, copyFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const sourceDir = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
// Use an existing local/runtime Sharp installation; never install or modify dependencies.
const sharp = require(require.resolve('sharp', { paths: [sourceDir, process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES].filter(Boolean) }));
const packDir = resolve(sourceDir, '..');
const config = JSON.parse(readFileSync(join(sourceDir, 'formats.json'), 'utf8'));
const styles = [
  { id: 'oxblood-matte', folder: '01-oxblood-matte', label: '01  OXBLOOD MATTE', master: 'aimt-oxblood-matte-master.png' },
  { id: 'oxblood-orbital', folder: '02-oxblood-orbital', label: '02  OXBLOOD ORBITAL', master: 'aimt-oxblood-matte-master.png', orbital: true },
  { id: 'graphite-oxblood', folder: '03-graphite-oxblood', label: '03  GRAPHITE / OXBLOOD', master: 'aimt-graphite-oxblood-master.png' },
];
const portableMark = join(sourceDir, 'aimt-orbital-mark.svg');
const repoMark = resolve(packDir, '..', 'aimt-orbital-mark.svg');
const markPath = existsSync(repoMark) ? repoMark : portableMark;
const required = [...new Set(styles.map(s => join(packDir, 'masters', s.master))), markPath];
const missing = required.filter(path => !existsSync(path));
if (missing.length) {
  console.error(`Missing source files; no outputs were written:\n${missing.join('\n')}`);
  process.exit(1);
}
const magick = args => execFileSync('magick', args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
magick(['-version']);
const originalMark = readFileSync(markPath, 'utf8');
const markGroup = originalMark.match(/<g id="aimtOrbitalMark">[\s\S]*?<\/g>/)?.[0];
if (!markGroup) throw new Error('Canonical orbital group was not found; refusing to substitute geometry.');
if (markPath !== portableMark) copyFileSync(markPath, portableMark);
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const output = path => relative(packDir, path).split('\\').join('/');
const escape = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const jpeg = ['-colorspace', 'sRGB', '-depth', '8', '-strip', '-sampling-factor', '4:4:4', '-quality', '94'];
const tmp = mkdtempSync(join(tmpdir(), 'aimt-social-export-'));
const records = [];

function record(path, data) {
  const [width, height, colorspace] = magick(['identify', '-format', '%w %h %[colorspace]', path]).trim().split(' ');
  if (Number(width) !== data.width || Number(height) !== data.height) throw new Error(`Wrong dimensions: ${path}`);
  const bytes = statSync(path).size;
  if (data.maxBytes && bytes > data.maxBytes) throw new Error(`Platform file limit exceeded: ${path}`);
  const item = { ...data, path: output(path), bytes, sha256: hash(path), colorspace };
  records.push(item);
  return item;
}

function orbitalSvg(width, height) {
  const ratio = width / height;
  const size = ratio > 2.4 ? height * 2.2 : ratio > 1.2 ? height * 1.25 : width * 1.2;
  const cx = width * 1.02;
  const cy = ratio > 1.2 ? height * 0.72 : height * 0.96;
  // Copy canonical coordinates/radii unchanged. Only placement, scale and paint differ.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none"><g opacity="0.18" transform="translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 44})">${markGroup.replaceAll('currentColor', '#a3968d')}</g></svg>`;
}

function guideSvg(g) {
  const banner = g.id === 'youtube-banner-safe-area';
  const title = banner ? 'YOUTUBE BANNER / GUIDE ONLY' : 'META VERTICAL AD / GUIDE ONLY';
  const subtitle = banner ? '2560 × 1440 canvas · centered 1540 × 420 conservative text area' : 'Conservative ad placement guide; not a universal organic safe zone.';
  const footer = banner ? 'Derived from YouTube guidance. Keep this overlay out of the final upload.' : 'UI varies by placement. Review the final platform preview.';
  const titleSize = banner ? 42 : 32;
  const subtitleSize = banner ? 29 : 23;
  const inset = banner ? 80 : 54;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${g.width}" height="${g.height}" viewBox="0 0 ${g.width} ${g.height}">
<path d="M0 0H${g.width}V${g.height}H0Z M${g.x} ${g.y}V${g.y + g.safeHeight}H${g.x + g.safeWidth}V${g.y}Z" fill="#1a1814" fill-opacity="0.62" fill-rule="evenodd"/>
<rect x="${g.x}" y="${g.y}" width="${g.safeWidth}" height="${g.safeHeight}" fill="none" stroke="#faf8f5" stroke-width="3" stroke-dasharray="16 12"/>
<g font-family="DejaVu Sans, Arial, sans-serif" fill="#faf8f5">
<text x="${inset}" y="${inset + titleSize}" font-size="${titleSize}" font-weight="bold">${escape(title)}</text>
<text x="${inset}" y="${inset + titleSize + 48}" font-size="${subtitleSize}">${escape(subtitle)}</text>
<text x="${g.width / 2}" y="${g.y + g.safeHeight / 2}" text-anchor="middle" font-size="${banner ? 36 : 30}" letter-spacing="2">ESSENTIAL TEXT + LOGOS</text>
<text x="${g.width / 2}" y="${g.y + g.safeHeight / 2 + 48}" text-anchor="middle" font-size="${banner ? 26 : 24}">${g.safeWidth} × ${g.safeHeight} PX</text>
<text x="${inset}" y="${g.height - inset}" font-size="${subtitleSize}">${escape(footer)}</text>
</g></svg>`;
}

try {
  for (const style of styles) {
    const destination = join(packDir, style.folder);
    mkdirSync(destination, { recursive: true });
    for (const format of config.formats) {
      const { width, height } = format;
      const file = join(destination, `aimt-${style.id}-${format.id}-${width}x${height}.jpg`);
      const args = [join(packDir, 'masters', style.master), '-auto-orient', '-colorspace', 'sRGB', '-filter', 'Lanczos', '-resize', `${width}x${height}^`, '-gravity', 'center', '-extent', `${width}x${height}`, '+repage'];
      if (style.orbital) {
        const overlay = join(tmp, `orbital-${width}x${height}.svg`);
        const svg = orbitalSvg(width, height);
        writeFileSync(overlay, svg);
        const raster = overlay.replace(/\.svg$/, '.png');
        await sharp(Buffer.from(svg)).png().toFile(raster);
        args.push(raster, '-compose', 'Over', '-composite');
      }
      magick([...args, ...jpeg, file]);
      record(file, { kind: 'background', style: style.id, format: format.id, width, height, sourceMaster: `masters/${style.master}`, ...(style.orbital ? { nativeOverlay: 'source/aimt-orbital-mark.svg' } : {}), ...(format.maxBytes ? { maxBytes: format.maxBytes } : {}) });
    }
  }

  const guideDir = join(packDir, 'guides');
  mkdirSync(guideDir, { recursive: true });
  for (const guide of config.guides) {
    const svg = join(guideDir, `aimt-${guide.id}-${guide.width}x${guide.height}.svg`);
    const png = svg.replace(/\.svg$/, '.png');
    writeFileSync(svg, guideSvg(guide));
    await sharp(Buffer.from(readFileSync(svg))).png().toFile(png);
    record(png, { kind: 'guide-overlay', guide: guide.id, width: guide.width, height: guide.height, svg: output(svg), safeRectangle: { x: guide.x, y: guide.y, width: guide.safeWidth, height: guide.safeHeight }, note: guide.note });
  }

  // One contiguous block per style; all twelve formats without preview distortion.
  const previewDir = join(packDir, 'previews');
  mkdirSync(previewDir, { recursive: true });
  const tiles = [];
  for (const style of styles) {
    for (const format of config.formats) {
      const imageRecord = records.find(r => r.style === style.id && r.format === format.id);
      const tile = join(tmp, `tile-${style.id}-${format.id}.jpg`);
      const caption = `${style.label}\n${format.label}\n${format.width} × ${format.height}`;
      magick([join(packDir, imageRecord.path), '-resize', '390x260', '-background', '#1a1814', '-gravity', 'center', '-extent', '420x290', '(', '-background', '#faf8f5', '-fill', '#262626', '-font', 'DejaVu-Sans', '-pointsize', '17', '-gravity', 'center', '-size', '420x90', `caption:${caption}`, ')', '-append', ...jpeg, tile]);
      tiles.push(tile);
    }
  }
  const contact = join(previewDir, 'aimt-all-36-backgrounds-contact-sheet.jpg');
  magick(['montage', ...tiles, '-tile', '4x9', '-geometry', '+14+14', '-background', '#e5e0da', '-colorspace', 'sRGB', '-quality', '92', contact]);
  const [contactWidth, contactHeight] = magick(['identify', '-format', '%w %h', contact]).trim().split(' ').map(Number);
  record(contact, { kind: 'contact-sheet', width: contactWidth, height: contactHeight });

  // Compact first-look board: landscape, square and vertical for each family.
  const featuredFormats = ['youtube-thumbnail-small', 'square-post-youtube-community', 'stories-reels-shorts'];
  const featured = styles.flatMap(style => featuredFormats.map(format => join(tmp, `tile-${style.id}-${format}.jpg`)));
  const overview = join(previewDir, 'aimt-three-styles-overview.jpg');
  magick(['montage', ...featured, '-tile', '3x3', '-geometry', '+14+14', '-background', '#e5e0da', '-colorspace', 'sRGB', '-quality', '94', overview]);
  const [overviewWidth, overviewHeight] = magick(['identify', '-format', '%w %h', overview]).trim().split(' ').map(Number);
  record(overview, { kind: 'overview', width: overviewWidth, height: overviewHeight });

  const masters = [...new Set(styles.map(s => s.master))].map(name => {
    const path = join(packDir, 'masters', name);
    const [width, height] = magick(['identify', '-format', '%w %h', path]).trim().split(' ').map(Number);
    return { path: output(path), width, height, bytes: statSync(path).size, sha256: hash(path) };
  });
  const manifest = { version: 1, checkedOn: config.checkedOn, backgroundCount: records.filter(r => r.kind === 'background').length, dimensions: config.formats, masters, nativeMark: { path: 'source/aimt-orbital-mark.svg', sha256: hash(portableMark), canonicalRepositoryPath: 'assets/brand/aimt-orbital-mark.svg' }, export: { format: 'JPEG', quality: 94, chromaSubsampling: '4:4:4', colorspace: 'sRGB', resize: 'Lanczos cover crop, centered; exports larger than the source are resampled, not native-resolution generations', motif: 'Canonical geometry placed per output canvas after crop', palette: 'Oxblood #38141C is the creative palette anchor; textured pixels vary naturally' }, files: records };
  writeFileSync(join(packDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Exported ${manifest.backgroundCount} backgrounds, 2 PNG/SVG guides and 2 preview sheets to ${packDir}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
