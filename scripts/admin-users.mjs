// Makes the passwords for /admin/. Run it in your own terminal:
//   node scripts/admin-users.mjs enrique pablo
// Save each password in a password manager, then store the last line as a secret:
//   npx wrangler secret put ADMIN_USERS
// The secret replaces the old one, so always list everybody who should have access.
import { randomBytes } from 'node:crypto';
import { passwordHash } from '../worker/admin-login.ts';

const names = process.argv.slice(2).map((n) => n.toLowerCase());
if (!names.length || names.some((n) => !/^[a-z0-9-]{2,30}$/.test(n))) {
  console.error('Usage: node scripts/admin-users.mjs <name> [<name>…]   (letters, numbers and dashes)');
  process.exit(1);
}
const out = [];
for (const name of names) {
  const password = randomBytes(15).toString('hex').match(/.{6}/g).join('-'); // 120 random bits
  console.log(`${name}: ${password}`);
  out.push(`${name}:${await passwordHash(name, password)}`);
}
console.log(`\nADMIN_USERS value (paste it when wrangler asks):\n${out.join(',')}`);
