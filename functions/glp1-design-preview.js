// Temporary Module 1 design preview on the existing GLP-1 authoring branch.
// Keep this route out of _routes.json: the exact Function takes precedence
// over the default-deny catchall without exposing the surrounding docs/ tree.
const PREVIEW_ORIGIN = 'https://docs-glp1-course-authoring.aimt-site.pages.dev';
const PREVIEW_PATH = '/glp1-design-preview';
const ASSET_PATH = '/docs/free-courses/glp1-hair-loss/claude-combined/prototype/glp1-module-1-prototype';

function reply(request, body, status, contentType = 'text/plain; charset=utf-8', extraHeaders = {}) {
  return new Response(request.method === 'HEAD' ? null : body, {
    status,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

function isPreviewDocument(html) {
  // Reject a successful-but-unrelated fallback page as well as non-HTML data.
  // The title is the current prototype's identity, not a published course claim.
  return /^\s*<!doctype\s+html\s*>/i.test(html)
    && /<html(?:\s|>)/i.test(html)
    && /<title\b[^>]*>\s*The GLP-1 Hair Shift · Module 1 Design Preview \| AIMT\s*<\/title\s*>/i.test(html)
    && /<\/html\s*>/i.test(html);
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  if (url.origin !== PREVIEW_ORIGIN
    || (url.pathname !== PREVIEW_PATH && url.pathname !== `${PREVIEW_PATH}/`)) {
    return reply(request, 'Not found.', 404);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return reply(request, 'GET or HEAD required.', 405, 'text/plain; charset=utf-8', {
      Allow: 'GET, HEAD',
    });
  }

  try {
    // A fresh request forwards no query, cookies, authorization or user input.
    // Pages' ASSETS binding needs the pretty path; .html can redirect to docs/.
    // GET is deliberate for HEAD too, so both methods validate the same document.
    const assetRequest = new Request(new URL(ASSET_PATH, PREVIEW_ORIGIN), {
      method: 'GET',
      redirect: 'manual',
    });
    const asset = await env.ASSETS.fetch(assetRequest);
    const contentType = (asset.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
    if (asset.status !== 200 || asset.redirected || contentType !== 'text/html') {
      return reply(request, 'Design preview is temporarily unavailable.', 503);
    }
    const html = await asset.text();
    if (!isPreviewDocument(html)) {
      return reply(request, 'Design preview is temporarily unavailable.', 503);
    }
    // Do not forward upstream redirects, cookies, cache rules or error details.
    return reply(request, html, 200, 'text/html; charset=utf-8');
  } catch {
    return reply(request, 'Design preview is temporarily unavailable.', 503);
  }
}
