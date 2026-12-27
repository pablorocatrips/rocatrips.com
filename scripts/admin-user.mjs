// Logins for the leads panel (admin.rocatrips.com). See docs/newsletter.md.
//   node scripts/admin-user.mjs add <name> [--profile <wrangler profile>] [--local]
//   node scripts/admin-user.mjs remove <name> [--profile <wrangler profile>] [--local]
// The new password goes to the clipboard and is never printed, so it can't end up in a
// terminal log or a chat. The hash goes straight to Cloudflare (or .dev.vars with --local).
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NAME, passwordHash, secretName } from '../worker/admin-login.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const at = args.indexOf('--profile');
const profile = at >= 0 ? ['--profile', ...args.splice(at, 2).slice(1)] : [];
const local = args.includes('--local');
const [action, name] = args.filter((a) => a !== '--local');
const stop = (text) => { console.error(text); process.exit(1); };
if (!['add', 'remove'].includes(action) || !NAME.test(name ?? '')) stop('Usage: node scripts/admin-user.mjs add|remove <name> [--profile <name>] [--local]\nNames: lowercase letters and numbers, e.g. enrique');

const key = secretName(name);
function save(value) {
  if (local) {
    const file = `${root}.dev.vars`;
    const rest = (existsSync(file) ? readFileSync(file, 'utf8') : '').split('\n').filter((l) => l && !l.startsWith(`${key}=`));
    writeFileSync(file, `${[...rest, ...(value ? [`${key}=${value}`] : [])].join('\n')}\n`);
    return true;
  }
  const command = value ? ['put', key] : ['delete', key];
  return spawnSync('npx', ['wrangler', 'secret', ...command, '--config', 'wrangler.admin.jsonc', ...profile], { cwd: root, input: value ?? undefined, stdio: [value ? 'pipe' : 'inherit', 'inherit', 'inherit'] }).status === 0;
}

if (action === 'remove') {
  if (!save(null)) stop(`\nNot removed: ${name} may still have access.`);
  console.log(`\n${name} can no longer sign in.`);
} else {
  const password = randomBytes(15).toString('hex').match(/.{6}/g).join('-'); // 120 random bits
  const clip = process.platform === 'darwin' ? ['pbcopy'] : process.platform === 'win32' ? ['clip'] : ['xclip', '-selection', 'clipboard'];
  // Clipboard first: a login nobody has the password for would be useless.
  if (spawnSync(clip[0], clip.slice(1), { input: password, stdio: ['pipe', 'ignore', 'ignore'] }).status !== 0) stop('Could not copy to the clipboard, so nothing was changed.');
  if (!save(await passwordHash(name, password))) stop('\nNot saved. Ignore the password in the clipboard; any earlier one still works.');
  console.log(`\nDone. The password for "${name}" is in your clipboard: paste it into a password manager now.`);
}
