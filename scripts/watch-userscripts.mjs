import { watch } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 开发用：监听 src/ 下源码，保存即自动重建对应 dist 脚本。
// 配合油猴编辑器「文件 → 从硬盘跟踪更改」可做到 ~2 秒同步到浏览器（油猴每 2s 轮询 dist 文件）。
// 注意：油猴的 @updateURL 自动检查最小周期是 6 小时，服务器/网络再快也快不过它。
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TARGETS = [
  { name: 'fanqie-dark', src: 'src/fanqie-dark', build: 'scripts/build-fanqie-dark.mjs' },
  { name: 'zhihu-dark', src: 'src/zhihu-dark', build: 'scripts/build-zhihu-dark.mjs' },
  { name: 'fanyi-dark', src: 'src/fanyi-dark', build: 'scripts/build-fanyi-dark.mjs' },
  { name: 'bili-dark', src: 'src/bili-dark', build: 'scripts/build-bili-dark.mjs' },
  { name: 'douyu-cleaner', src: 'src/douyu-cleaner', build: 'scripts/build-douyu-cleaner.mjs' },
  { name: 'bili-main-dark', src: 'src/bili-main-dark', build: 'scripts/build-bili-main-dark.mjs' },
  { name: 'weibo-dark', src: 'src/weibo-dark', build: 'scripts/build-weibo-dark.mjs' },
  { name: 'tieba-dark', src: 'src/tieba-dark', build: 'scripts/build-tieba-dark.mjs' },
  { name: 'csdn-dark', src: 'src/csdn-dark', build: 'scripts/build-csdn-dark.mjs' },
  { name: 'douyin-dark', src: 'src/douyin-dark', build: 'scripts/build-douyin-dark.mjs' },
  { name: 'juejin-dark', src: 'src/juejin-dark', build: 'scripts/build-juejin-dark.mjs' },
  { name: 'douyin-cleaner', src: 'src/douyin-cleaner', build: 'scripts/build-douyin-cleaner.mjs' },
];

function stamp() { return new Date().toTimeString().slice(0, 8); }

function rebuild(target, reason) {
  const started = Date.now();
  const r = spawnSync(process.execPath, [path.join(ROOT, target.build)], { cwd: ROOT, stdio: 'inherit' });
  if (r.status === 0) {
    console.log(`[watch ${stamp()}] ${target.name} rebuilt in ${Date.now() - started}ms (${reason})`);
  } else {
    console.error(`[watch ${stamp()}] ${target.name} build FAILED (exit ${r.status})`);
  }
}

const timers = new Map();
function schedule(target, reason) {
  clearTimeout(timers.get(target.name));
  timers.set(target.name, setTimeout(() => {
    timers.delete(target.name);
    rebuild(target, reason);
  }, 120));
}

for (const target of TARGETS) {
  rebuild(target, 'initial');
  const srcDir = path.join(ROOT, target.src);
  const buildFile = path.join(ROOT, target.build);
  try {
    watch(srcDir, { recursive: true }, (_event, file) => schedule(target, file ? `${target.src}/${file}` : target.src));
  } catch (e) {
    console.error(`[watch] cannot watch ${srcDir}: ${e.message}`);
  }
  try {
    watch(buildFile, () => schedule(target, target.build));
  } catch (e) {
    console.error(`[watch] cannot watch ${buildFile}: ${e.message}`);
  }
}

console.log('');
console.log('[watch] 监听中：保存 src/ 下的源文件会自动重建 dist/ 下的脚本。');
console.log('[watch] 配合油猴「文件 → 从硬盘跟踪更改」可 ~2 秒同步；Ctrl+C 退出。');
