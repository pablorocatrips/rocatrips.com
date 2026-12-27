// Login check for /admin/: Cloudflare Access puts a signed token on every request
// it lets through. It is verified here too, so the panel stays closed on hosts
// Access doesn't cover (workers.dev) or if Access is ever switched off.
export interface AccessEnv {
  ACCESS_TEAM_DOMAIN?: string; // e.g. "rocatrips.cloudflareaccess.com"
  ACCESS_AUD?: string; // the Access application's audience tag
  ADMIN_EMAILS?: string; // comma-separated allow list
}
interface Jwk extends JsonWebKey { kid: string }

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const part = (s: string) => JSON.parse(new TextDecoder().decode(bytes(s))) as Record<string, unknown>;

async function teamKeys(domain: string): Promise<Jwk[]> {
  const res = await fetch(`https://${domain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`access certs ${res.status}`);
  return ((await res.json()) as { keys: Jwk[] }).keys;
}

/** The signed-in admin's email, or null. Anything missing or wrong means null. */
export async function adminEmail(token: string | null, env: AccessEnv, now = Date.now(), getKeys = teamKeys): Promise<string | null> {
  const domain = env.ACCESS_TEAM_DOMAIN;
  const allowed = (env.ADMIN_EMAILS ?? '').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean);
  if (!token || !domain || !env.ACCESS_AUD || !allowed.length) return null;
  try {
    const [h, p, s] = token.split('.');
    const head = part(h);
    const claims = part(p);
    if (head.alg !== 'RS256') return null;
    const jwk = (await getKeys(domain)).find((k) => k.kid === head.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, bytes(s), new TextEncoder().encode(`${h}.${p}`)))) return null;
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!aud.includes(env.ACCESS_AUD) || claims.iss !== `https://${domain}`) return null;
    if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now) return null;
    const email = String(claims.email ?? '').toLowerCase();
    return allowed.includes(email) ? email : null;
  } catch (e) {
    console.error('access check failed', String(e));
    return null;
  }
}
