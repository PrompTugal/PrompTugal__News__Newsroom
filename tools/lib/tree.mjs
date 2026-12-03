// List the paths in a repository at one commit, without reading any file: a blobless, depth-1 git fetch,
// cached per commit under .cache/ (not committed, never published).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function treePaths(root, repo, commit) {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) || !/^[0-9a-f]{40}$/.test(commit)) throw new Error('bad repo or commit');
  const cache = join(root, '.cache', 'trees', `${repo.replace('/', '__')}__${commit}.txt`);
  if (existsSync(cache)) return new Set(readFileSync(cache, 'utf8').split('\n').filter(Boolean));
  const git = join(root, '.cache', 'git', repo.replace('/', '__') + '.git');
  mkdirSync(git, { recursive: true });
  const run = (...a) => execFileSync('git', ['--git-dir', git, ...a], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!existsSync(join(git, 'HEAD'))) execFileSync('git', ['init', '-q', '--bare', git]);
  run('fetch', '-q', '--depth', '1', '--filter=blob:none', `https://github.com/${repo}`, commit);
  const list = run('ls-tree', '-r', '--name-only', commit);
  mkdirSync(join(root, '.cache', 'trees'), { recursive: true });
  writeFileSync(cache, list);
  return new Set(list.split('\n').filter(Boolean));
}
