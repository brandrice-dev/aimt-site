// The existing public Supabase project and browser storage used by Student Access.
// This public anon key is not a service credential. Paid access remains server checked.
const SUPABASE_URL = 'https://epcnkncyxqgscrejinwr.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVwY25rbmN5eHFnc2NyZWppbndyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY2NTc5MDcsImV4cCI6MjA5MjIzMzkwN30.jB6JIr9sYwOAYQz7k1nJj2XVGp3q1kQU-jbfy4Z3mH0';
const SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
let sdkReady;

export async function createFreeLearningClient(root = document, host = window) {
  if (!(host.location.protocol === 'https:' && !host.location.port &&
      ['aimtrichology.com', 'www.aimtrichology.com'].includes(host.location.hostname))) {
    throw new Error('Account authentication is unavailable in a preview.');
  }
  if (!host.supabase?.createClient) {
    if (!sdkReady) sdkReady = new Promise((resolve, reject) => {
      const script = root.createElement('script');
      script.src = SDK_URL; script.async = true;
      const timeout = host.setTimeout(() => { script.remove(); sdkReady = null; reject(new Error('Sign-in could not load.')); }, 12000);
      script.onload = () => { host.clearTimeout(timeout); resolve(); };
      script.onerror = () => { host.clearTimeout(timeout); sdkReady = null; reject(new Error('Sign-in could not load.')); };
      root.head.appendChild(script);
    });
    await sdkReady;
  }
  if (!host.supabase?.createClient) throw new Error('Sign-in could not load.');
  return host.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
}

async function readConfirmedUser(client) {
  const session = await client.auth.getSession();
  if (session.error) throw new Error('Your account could not be checked.');
  if (!session.data?.session) return null;
  // getSession alone reads a browser cache; getUser verifies with Supabase.
  const result = await client.auth.getUser();
  if (result.error) {
    if ([400, 401, 403].includes(result.error.status) || result.error.name === 'AuthSessionMissingError') return null;
    throw new Error('Your account could not be checked.');
  }
  const user = result.data?.user;
  return user && typeof user.id === 'string' && user.id && typeof user.email === 'string' &&
    user.email && user.is_anonymous !== true && typeof user.email_confirmed_at === 'string' &&
    Number.isFinite(Date.parse(user.email_confirmed_at)) ? user : null;
}

// A stalled identity service must leave a retry path and allow an original
// course receipt to be checked. The caller also rejects obsolete results.
export async function confirmedFreeLearningUser(client, timeoutMs = 15000) {
  let timer;
  try {
    return await Promise.race([
      readConfirmedUser(client),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Your account could not be checked.')), timeoutMs); }),
    ]);
  } finally { clearTimeout(timer); }
}
