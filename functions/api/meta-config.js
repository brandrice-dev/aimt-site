/* Public Meta Pixel ID only; access token stays a Cloudflare server secret.
   Disable branch previews by default to avoid polluting live ad data. */
export function onRequestGet({ request, env }) {
  const host = new URL(request.url).hostname.toLowerCase();
  const permittedHost = host === 'aimtrichology.com' ||
    (env.META_PREVIEW_TRACKING_ENABLED === 'true' && host.endsWith('.aimt-site.pages.dev'));
  const id = String(env.META_PIXEL_ID || '').trim();
  // Explicit release gate: a Pixel ID alone must never activate advertising.
  // Keep Meta disabled through the security-only course release until
  // the owner signs off on consent/privacy and verifies Meta Test Events.
  const enabled = env.META_TRACKING_ENABLED === 'true';
  return Response.json(
    { pixelId: enabled && permittedHost && /^\d{6,25}$/.test(id) ? id : null },
    { headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } }
  );
}
