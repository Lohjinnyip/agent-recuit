// Set or change the PIN for the Login details page.
//   npm run set-pin -w server -- <pin>
// Writes a scrypt hash of the PIN (never the PIN itself) to server/.env, and creates the
// encryption key VAULT_KEY the first time. The key is never replaced: changing it would make
// saved entries unreadable.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../src/services/auth.js';

const [pin] = process.argv.slice(2);
if (!/^\d{4,8}$/.test(pin || '')) {
  console.error('Usage: npm run set-pin -w server -- <4 to 8 digits>');
  process.exit(1);
}

const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');
let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';

function setVar(name, value) {
  const line = `${name}=${value}`;
  const re = new RegExp(`^${name}=.*$`, 'm');
  env = re.test(env) ? env.replace(re, line) : `${env.replace(/\s*$/, '')}\n${line}\n`;
}

if (!/^# Login details/m.test(env)) env = `${env.replace(/\s*$/, '')}\n\n# Login details page (PIN stored as a scrypt hash; key encrypts saved entries)\n`;
setVar('VAULT_PIN_HASH', hashPassword(pin));
const hasKey = /^VAULT_KEY=.+$/m.test(env);
if (!hasKey) setVar('VAULT_KEY', crypto.randomBytes(32).toString('base64'));
fs.writeFileSync(envPath, env);
console.log(`PIN set.${hasKey ? '' : ' New VAULT_KEY created.'} Copy VAULT_PIN_HASH${hasKey ? '' : ' and VAULT_KEY'} to Vercel too.`);
