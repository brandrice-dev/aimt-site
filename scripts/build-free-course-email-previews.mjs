// Synthetic, local-only email previews. This script never sends email.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderCourseReturnEmail } from '../functions/_lib/free-courses/return-email.mjs';

const output = new URL('../docs/email-templates/', import.meta.url);
mkdirSync(output, { recursive: true });
for (const [course, filename] of [
  ['glp1-hair-shift', 'free-course-glp1-return.html'],
  ['head-spa-launch-accelerator', 'free-course-accelerator-return.html'],
]) {
  const email = renderCourseReturnEmail({ course, token: 'A'.repeat(43), firstName: 'Alex' });
  const target = new URL(filename, output);
  writeFileSync(target, email.html);
  console.log(fileURLToPath(target));
}
