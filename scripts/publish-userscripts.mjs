import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 一键发布：构建全部脚本 → 语法校验 → git add/commit → push 到 GitHub。
// 油猴靠 raw.githubusercontent.com 上的 dist/*.user.js 与 @version 检测更新，
// 所以每次改动前记得先在对应 build 脚本里递增 @version。
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILDS = [
  'build-fanqie-dark.mjs', 'build-zhihu-dark.mjs', 'build-fanyi-dark.mjs', 'build-bili-dark.mjs',
  'build-douyu-cleaner.mjs', 'build-bili-main-dark.mjs', 'build-weibo-dark.mjs', 'build-tieba-dark.mjs',
  'build-csdn-dark.mjs', 'build-douyin-dark.mjs', 'build-juejin-dark.mjs', 'build-douyin-cleaner.mjs',
];
const DISTS = BUILDS.map((b) => b.replace(/^build-/, '').replace(/\.mjs$/, '.user.js'));

function run(file, args) {
  execFileSync(file, args, { cwd: ROOT, stdio: 'inherit' });
}

for (const b of BUILDS) run(process.execPath, [path.join('scripts', b)]);
for (const d of DISTS) run(process.execPath, ['--check', path.join('dist', d)]);

run('git', ['add', '-A']);
let hasStaged = true;
try {
  execFileSync('git', ['diff', '--cached', '--quiet'], { cwd: ROOT });
  hasStaged = false;
} catch {
  hasStaged = true;
}

if (hasStaged) {
  const msg = process.argv[2] || `chore: publish userscripts ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;
  run('git', ['commit', '-m', msg]);
  console.log('Committed:', msg);
} else {
  console.log('No changes to commit.');
}

run('git', ['push', '-u', 'origin', 'main']);
console.log('Pushed. GitHub raw URLs will serve the new versions shortly.');
