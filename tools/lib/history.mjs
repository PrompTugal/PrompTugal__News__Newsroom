// Git history checks for signer keys (cl-6.security, 12 Dec 2026): a blobless, full-history fetch of a repository at a
// pinned commit, cached under .cache/ (never published), and questions about it that need no file contents.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SHA = /^[0-9a-f]{40}$/;
export function history(root, repo, commit) {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) || !SHA.test(commit)) throw new Error('bad repo or commit');
  const git = join(root, '.cache', 'git', repo.replace('/', '__') + '.git');
  const run = (...a) => execFileSync('git', ['--git-dir', git, ...a], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  const marker = join(root, '.cache', 'history', `${repo.replace('/', '__')}__${commit}`);
  if (!existsSync(marker)) {
    mkdirSync(git, { recursive: true });
    if (!existsSync(join(git, 'HEAD'))) execFileSync('git', ['init', '-q', '--bare', git]);
    const shallow = existsSync(join(git, 'shallow'));
    run('fetch', '-q', ...(shallow ? ['--unshallow'] : []), '--filter=blob:none', `https://github.com/${repo}`, commit);
    mkdirSync(join(root, '.cache', 'history'), { recursive: true });
    writeFileSync(marker, '');
  }
  const tryRun = (...a) => { try { return run(...a); } catch { return null; } };
  return {
    // true when `a` is `b` or one of its ancestors
    isAncestor: (a, b) => SHA.test(a) && SHA.test(b) && tryRun('merge-base', '--is-ancestor', a, b) !== null,
    // the blob id of path at a revision ("<sha>", "<sha>^"), or null when it is not there
    blobAt: (rev, path) => (/^[0-9a-f]{40}\^?$/.test(rev) ? tryRun('rev-parse', '--verify', '-q', `${rev}:${path}`) : null),
    // the full sha of a revision ("<sha>" or "<sha>^"), or null
    commitOf: (rev) => (/^[0-9a-f]{40}\^?$/.test(rev) ? tryRun('rev-parse', '--verify', '-q', `${rev}^{commit}`) : null),
    // the first commit, in the history of `commit`, that added path
    firstAdd: (path) => (tryRun('log', '--full-history', '--diff-filter=A', '--format=%H', commit, '--', path) || '').split('\n').filter(Boolean).pop() || null,
  };
}

// The git blob id of some bytes, without a repository.
export const blobId = (bytes) => execFileSync('git', ['hash-object', '--stdin'], { input: bytes, encoding: 'utf8' }).trim();
