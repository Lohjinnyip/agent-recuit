// Set or change the sign-in username and password.
//   npm run set-password -w server -- <username> <password>
// Writes AUTH_USERNAME and a scrypt hash (never the password itself) to server/.env.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../src/services/auth.js';

const [username, password] = process.argv.slice(2);
if (!username || !password) {
  console.error('Usage: npm run set-password -w server -- <username> <password>');
  process.exit(1);
}
if (password.length < 8) {
  console.error('Use a password of at least 8 characters.');
  process.exit(1);
}

const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');
let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';

function setVar(name, value) {
  const line = `${name}=${value}`;
  const re = new RegExp(`^${name}=.*$`, 'm');
  env = re.test(env) ? env.replace(re, line) : `${env.replace(/\s*$/, '')}\n${line}\n`;
}

if (!/^# Sign-in/m.test(env)) env = `${env.replace(/\s*$/, '')}\n\n# Sign-in (password stored as a scrypt hash only)\n`;
setVar('AUTH_USERNAME', username);
setVar('AUTH_PASSWORD_HASH', hashPassword(password));
fs.writeFileSync(envPath, env);
console.log(`Sign-in set for "${username}". Existing sessions stay valid until they expire; restart to apply.`);
