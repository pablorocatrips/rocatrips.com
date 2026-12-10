// Browser-side spam check for the sign-up forms (Cloudflare Turnstile), built
// so signing up feels instant:
//
// 1. warmUp(): as soon as a sign-up form comes near the screen, Turnstile runs
//    invisibly in the background, and its one-time token is swapped at
//    /api/verify for a signed "verified" pass (valid 2 hours).
// 2. The pass is kept in sessionStorage, so every later sign-up in the session,
//    on any page, skips Turnstile entirely (it isn't even loaded again).
// 3. humanPass() at submit time returns the pass; only if Cloudflare wants an
//    interaction does it open the "Quick check" popup (VerifyDialog.astro), and
//    the sign-up continues by itself once it's solved.

type TS = {
  render: (el: Element, o: Record<string, unknown>) => string;
  remove: (id: string) => void;
  reset: (id: string) => void;
};
const w = window as unknown as { turnstile?: TS };

const PASS_KEY = 'rt-human';
const PASS_MAX_AGE = 110 * 60 * 1000; // a little under the Worker's 2 h

const siteKey = () => document.querySelector<HTMLElement>('[data-turnstile]')?.dataset.turnstile ?? '';
const endpoint = () => document.querySelector<HTMLElement>('[data-endpoint]')?.dataset.endpoint?.replace(/subscribe$/, 'verify') ?? '/api/verify';

export function storedPass(): string | null {
  try {
    const p = sessionStorage.getItem(PASS_KEY);
    if (p && Date.now() - Number(p.split('.')[0]) < PASS_MAX_AGE) return p;
  } catch {}
  return null;
}

let scriptLoading: Promise<void> | null = null;
const loadScript = () =>
  (scriptLoading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { scriptLoading = null; reject(new Error('turnstile-load')); };
    document.head.append(s);
  }));

// One exchange at a time: Turnstile token → signed pass from the Worker.
let exchanging: Promise<string> | null = null;
function exchange(token: string): Promise<string> {
  return (exchanging ??= fetch(endpoint(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ turnstile: token }),
  })
    .then(async (res) => {
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; pass?: string };
      if (!res.ok || !out.pass) throw new Error('verify');
      try { sessionStorage.setItem(PASS_KEY, out.pass); } catch {}
      return out.pass;
    })
    .catch((e) => { exchanging = null; throw e; }));
}

// Background (invisible) widget state for the current page.
interface Bg { id?: string; box?: HTMLElement; interactive?: boolean; error?: boolean }
let bg: Bg | null = null;
let waiters: (() => void)[] = [];
const wake = () => waiters.splice(0).forEach((f) => f());

/** Start the invisible check early (idempotent). Safe to call often. */
export async function warmUp(): Promise<void> {
  const key = siteKey();
  if (!key || storedPass() || bg) return;
  const state: Bg = (bg = {});
  try {
    await loadScript();
  } catch {
    state.error = true;
    wake();
    return;
  }
  if (bg !== state) return; // page changed meanwhile
  // Off-screen but rendered (Turnstile needs a laid-out box to run).
  const box = document.createElement('div');
  box.className = 'ts-bg';
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:fixed;left:-10000px;top:0;width:300px;height:70px;';
  document.body.append(box);
  state.box = box;
  state.id = w.turnstile!.render(box, {
    sitekey: key,
    appearance: 'interaction-only',
    'refresh-expired': 'auto',
    language: document.documentElement.lang,
    callback: (token: string) => { exchange(token).catch(() => {}).finally(wake); },
    'before-interactive-callback': () => { state.interactive = true; wake(); },
    'error-callback': () => { state.error = true; wake(); return true; },
  });
}

/** Drop the background widget (ClientRouter swaps the page body). */
export function resetBackground(): void {
  if (bg?.id) try { w.turnstile?.remove(bg.id); } catch {}
  bg?.box?.remove();
  bg = null;
  wake();
}

const waitFor = (ms: number) => new Promise<void>((r) => { waiters.push(r); setTimeout(r, ms); });

/**
 * The pass to send with a sign-up, or '' when the spam check is off (no site
 * key: local dev). Rejects if the visitor closes the check or it keeps failing.
 */
export async function humanPass(): Promise<string> {
  if (!siteKey()) return '';
  const stored = storedPass();
  if (stored) return stored;
  await warmUp();
  const settled = () => storedPass() || bg?.interactive || bg?.error;
  if (exchanging) try { return await exchanging; } catch {}
  for (let i = 0; i < 2 && !settled(); i++) await waitFor(3000);
  if (exchanging) try { return await exchanging; } catch {}
  const again = storedPass();
  if (again) return again;
  return interactiveCheck();
}

/** The "Quick check" popup with a visible Turnstile box. */
async function interactiveCheck(): Promise<string> {
  const dlg = document.querySelector<HTMLDialogElement>('[data-verify]');
  if (!dlg) throw new Error('verify');
  const box = dlg.querySelector<HTMLElement>('[data-verify-box]')!;
  const fail = dlg.querySelector<HTMLElement>('[data-verify-fail]')!;
  const retry = dlg.querySelector<HTMLButtonElement>('[data-verify-retry]')!;
  await loadScript();
  return new Promise<string>((resolve, reject) => {
    let id = '';
    let done = false;
    const finish = (ok: boolean, value?: string) => {
      if (done) return;
      done = true;
      dlg.removeEventListener('close', onClose);
      retry.removeEventListener('click', onRetry);
      if (id) try { w.turnstile!.remove(id); } catch {}
      box.replaceChildren();
      if (dlg.open) dlg.close();
      ok ? resolve(value!) : reject(new Error('verify-cancelled'));
    };
    const onClose = () => finish(false);
    const onRetry = () => { fail.hidden = true; retry.hidden = true; if (id) w.turnstile!.reset(id); };
    dlg.addEventListener('close', onClose);
    retry.addEventListener('click', onRetry);
    fail.hidden = true;
    retry.hidden = true;
    box.replaceChildren();
    dlg.showModal();
    id = w.turnstile!.render(box, {
      sitekey: siteKey(),
      appearance: 'always',
      language: document.documentElement.lang,
      callback: (token: string) => {
        exchange(token).then((p) => finish(true, p)).catch(() => { fail.hidden = false; retry.hidden = false; });
      },
      'error-callback': () => { fail.hidden = false; retry.hidden = false; return true; },
    });
  });
}
