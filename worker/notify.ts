// "New sign-up" email to the team, sent through Brevo (already used for the newsletter).
// Kept free of Worker APIs so tests/notify.test.mjs can run it in Node.

export interface NotifyEnv {
  BREVO_API_KEY?: string;
  NOTIFY_EMAILS?: string; // secret: comma-separated team addresses. Unset = no emails.
  NOTIFY_FROM?: string; // must be an active sender in Brevo
  DRY_RUN?: string;
}
export interface Notice { kind: 'date' | 'other' | 'news'; email: string; what: string; phone?: string; when?: string; lang: string; source: string }

const TITLE = { date: 'wants to join', other: 'wants other dates for', news: 'wants news about' } as const;

/** The Brevo message, or null when nobody is set to receive it. Plain text only: visitors typed most of it. */
export function noticeEmail(n: Notice, env: NotifyEnv) {
  const to = (env.NOTIFY_EMAILS ?? '').split(',').map((e) => e.trim()).filter(Boolean).map((email) => ({ email }));
  if (!to.length || !env.NOTIFY_FROM) return null;
  const lines = [
    `Email: ${n.email}`,
    n.phone ? `WhatsApp: ${n.phone}` : undefined,
    n.when ? `Would like: ${n.when}` : undefined,
    `Language: ${n.lang}`,
    `Page: ${n.source}`,
    '',
    n.kind === 'news' ? 'Newsletter sign-up: they are subscribed once they click the confirmation email.' : 'All leads: https://rocatrips.com/admin/',
    'Reply to this email to write to them.',
  ];
  return {
    sender: { name: 'Rocatrips website', email: env.NOTIFY_FROM },
    to,
    replyTo: { email: n.email },
    subject: `Someone ${TITLE[n.kind]} ${n.what}`.slice(0, 150),
    textContent: lines.filter((l) => l !== undefined).join('\n'),
  };
}

/** Never throws: the sign-up is already saved, so a failed notice is only logged. */
export async function notifyTeam(env: NotifyEnv, n: Notice, send: typeof fetch = fetch): Promise<void> {
  try {
    const mail = noticeEmail(n, env);
    if (!mail) return;
    if (env.DRY_RUN === '1') { console.log('DRY_RUN notice', mail.subject, `to ${mail.to.length}`); return; }
    if (!env.BREVO_API_KEY) throw new Error('no BREVO_API_KEY');
    const res = await send('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(mail),
    });
    if (!res.ok) throw new Error(`brevo ${res.status}: ${(await res.text()).slice(0, 200)}`);
  } catch (e) {
    console.error('team notice failed', String(e));
  }
}
