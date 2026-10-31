// Set or change the PIN for the Login details page.
//   npm run set-pin -w server -- <pin>
// Writes a scrypt hash of the PIN (never the PIN itself) to server/.env.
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

const line = `VAULT_PIN_HASH=${hashPassword(pin)}`;
env = /^VAULT_PIN_HASH=.*$/m.test(env) ? env.replace(/^VAULT_PIN_HASH=.*$/m, line) : `${env.replace(/\s*$/, '')}\n${line}\n`;
fs.writeFileSync(envPath, env);
console.log('PIN set. Copy VAULT_PIN_HASH to Vercel too, then redeploy.');
