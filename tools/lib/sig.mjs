// Check an SSH signature (ssh-keygen -Y verify) over exact bytes, against one or more allowed public keys.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const SSH = /^(ssh-ed25519|ecdsa-sha2-nistp256) [A-Za-z0-9+/=]+$/;
export function verify(data, sig, sshKey, namespace) {
  if (!SSH.test(sshKey || '')) throw new Error('bad ssh public key');
  if (!/^[a-z0-9-]+$/.test(namespace || '')) throw new Error('bad namespace');
  const dir = mkdtempSync(join(tmpdir(), 'sig-'));
  try {
    writeFileSync(join(dir, 'allowed'), `signer ${sshKey}\n`);
    writeFileSync(join(dir, 'data.sig'), sig);
    execFileSync('ssh-keygen', ['-Y', 'verify', '-f', join(dir, 'allowed'), '-I', 'signer', '-n', namespace, '-s', join(dir, 'data.sig')], { input: data, stdio: ['pipe', 'ignore', 'ignore'] });
    return true;
  } catch { return false; } finally { rmSync(dir, { recursive: true, force: true }); }
}
