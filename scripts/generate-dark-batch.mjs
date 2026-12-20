import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 批量生成常用站点的深色主题脚本（遵循 dark-theme-userscript skill）。
// 生成后请按需调整各站点 CSS，再运行 node scripts/publish-userscripts.mjs 发布。
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GITHUB_RAW = 'https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist';

const SITES = [
  { module: 'bili-main-dark', prefix: 'biliweb', route: 'invert',
    name: '哔哩哔哩深色主题 (Bilibili Dark)', namespace: 'https://bilibili.com/',
    desc: '为哔哩哔哩网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/封面保持原色，可通过油猴菜单一键开关。',
    matches: ['https://www.bilibili.com/*', 'https://bilibili.com/*', 'https://*.bilibili.com/*'] },
  { module: 'weibo-dark', prefix: 'wb', route: 'invert',
    name: '微博深色主题 (Weibo Dark)', namespace: 'https://weibo.com/',
    desc: '为微博网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/头像保持原色，可通过油猴菜单一键开关。',
    matches: ['https://weibo.com/*', 'https://*.weibo.com/*'] },
  { module: 'tieba-dark', prefix: 'tb', route: 'invert',
    name: '百度贴吧深色主题 (Tieba Dark)', namespace: 'https://tieba.baidu.com/',
    desc: '为百度贴吧网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/头像保持原色，可通过油猴菜单一键开关。',
    matches: ['https://tieba.baidu.com/*'] },
  { module: 'csdn-dark', prefix: 'cs', route: 'invert',
    name: 'CSDN深色主题 (CSDN Dark)', namespace: 'https://csdn.net/',
    desc: '为CSDN网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/代码保持原色，可通过油猴菜单一键开关。',
    matches: ['https://www.csdn.net/*', 'https://blog.csdn.net/*', 'https://*.csdn.net/*'] },
  { module: 'douyin-dark', prefix: 'dy', route: 'invert',
    name: '抖音深色主题 (Douyin Dark)', namespace: 'https://douyin.com/',
    desc: '为抖音网页版提供柔和深灰暗色主题（避免纯黑刺眼），视频/封面保持原色，可通过油猴菜单一键开关。',
    matches: ['https://www.douyin.com/*', 'https://douyin.com/*'] },
  { module: 'juejin-dark', prefix: 'jj', route: 'juejin',
    name: '掘金深色主题 (Juejin Dark)', namespace: 'https://juejin.cn/',
    desc: '为掘金网页版启用站点原生深色模式并统一为柔和深灰配色，代码/图片保持原色，可通过油猴菜单一键开关。',
    matches: ['https://juejin.cn/*', 'https://*.juejin.cn/*'] },
];

const invertMain = (p) => `const STYLE_DARK = __STYLE_DARK__;
const PREFIX = __PREFIX__;
const KEY = PREFIX + '_dark_enabled';
const CLS = PREFIX + '-dark';
const STYLE_ID = PREFIX + '-dark-style';
const BG_CLASS = PREFIX + '-bgimg';

function getStored(key, fallback) {
  if (typeof GM_getValue === 'function') {
    try { return GM_getValue(key, fallback); } catch (_) {}
  }
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (_) { return fallback; }
}
function setStored(key, value) {
  if (typeof GM_setValue === 'function') {
    try { GM_setValue(key, value); return; } catch (_) {}
  }
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
}
function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const el = document.createElement('style');
  el.id = STYLE_ID;
  el.textContent = STYLE_DARK;
  (document.head || document.documentElement).appendChild(el);
}

// 哈希类名站点的背景图写在样式表里，运行时扫描并打标做二次反色。
let bgTimer = null;
function markBackgroundImages(target) {
  const roots = Array.isArray(target) ? target : [target || document.body || document.documentElement];
  try {
    for (const root of roots) {
      if (!root || !root.querySelectorAll) continue;
      const all = [];
      if (root.nodeType === 1) all.push(root);
      all.push(...root.querySelectorAll('*'));
      for (const el of all) {
        if (el.classList.contains(BG_CLASS)) continue;
        let bg;
        try { bg = getComputedStyle(el).backgroundImage; } catch (_) { continue; }
        if (bg && bg !== 'none' && bg.indexOf('url(') !== -1) el.classList.add(BG_CLASS);
      }
    }
  } catch (_) {}
}
function scheduleBackgroundScan(target) {
  clearTimeout(bgTimer);
  bgTimer = setTimeout(() => markBackgroundImages(target), 200);
}

function apply(enabled) {
  injectStyle();
  document.documentElement.classList.toggle(CLS, enabled);
  if (enabled) scheduleBackgroundScan();
}

let enabled = getStored(KEY, true);
apply(enabled);
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { if (enabled) scheduleBackgroundScan(); });
} else {
  scheduleBackgroundScan();
}
new MutationObserver((records) => {
  if (enabled && !document.documentElement.classList.contains(CLS)) apply(true);
  if (!document.getElementById(STYLE_ID)) injectStyle();
  if (enabled) {
    const added = [];
    for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) added.push(n);
    if (added.length) scheduleBackgroundScan(added);
  }
}).observe(document.documentElement, {
  attributes: true, attributeFilter: ['class', 'style'], childList: true, subtree: true,
});
try {
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('切换深色主题 (开/关)', () => {
      enabled = !enabled;
      setStored(KEY, enabled);
      apply(enabled);
    });
  }
} catch (_) {}
`;

const invertCss = (p) => `/* ${p} 深色主题 · 整站反色路线（skill 路线 A）
   滤镜成对（逆运算顺序相反）：
     invert → contrast(0.7647) → brightness(1.0667)
     brightness(0.9375) → contrast(1.3077) → hue-rotate → invert
   页面底色 ≈ #202020，正文 ≈ #f0f0f0，不是刺眼纯黑。 */
html.${p}-dark {
  background: #fff !important;
  filter: invert(1) hue-rotate(180deg) contrast(0.7647) brightness(1.0667) !important;
  color-scheme: dark;
  -webkit-text-stroke: 0.3px currentColor;
}
html.${p}-dark body,
html.${p}-dark #root {
  background-color: #fff !important;
}
html.${p}-dark img,
html.${p}-dark video,
html.${p}-dark canvas,
html.${p}-dark picture,
html.${p}-dark iframe,
html.${p}-dark [style*="background-image"],
html.${p}-dark .${p}-bgimg {
  filter: brightness(0.9375) contrast(1.3077) hue-rotate(180deg) invert(1) !important;
}
html.${p}-dark [style*="background-image"] img,
html.${p}-dark [style*="background-image"] video,
html.${p}-dark .${p}-bgimg img,
html.${p}-dark .${p}-bgimg video,
html.${p}-dark .${p}-bgimg .${p}-bgimg {
  filter: none !important;
}
html.${p}-dark ::-webkit-scrollbar { background: #fff; }
html.${p}-dark ::-webkit-scrollbar-thumb { background: #bbb; border-radius: 4px; }
html.${p}-dark ::selection { background: #3b6fd4; color: #fff; }
`;

const juejinMain = `const STYLE_DARK = __STYLE_DARK__;
const PREFIX = __PREFIX__;
const KEY = PREFIX + '_dark_enabled';
const CLS = PREFIX + '-dark';
const STYLE_ID = PREFIX + '-dark-style';
const THEME_KEY = 'juejin_2608_theme';

function getStored(key, fallback) {
  if (typeof GM_getValue === 'function') {
    try { return GM_getValue(key, fallback); } catch (_) {}
  }
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (_) { return fallback; }
}
function setStored(key, value) {
  if (typeof GM_setValue === 'function') {
    try { GM_setValue(key, value); return; } catch (_) {}
  }
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
}
function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const el = document.createElement('style');
  el.id = STYLE_ID;
  el.textContent = STYLE_DARK;
  (document.head || document.documentElement).appendChild(el);
}

// 掘金在 SSR 后读 localStorage.juejin_2608_theme 决定 body[data-theme]；
// 必须同步写存储 + DOM 属性，否则原生暗色不会生效。
const ORIG_KEY = PREFIX + '_theme_original';
const UNSET = '__unset__';
if (getStored(ORIG_KEY, UNSET) === UNSET) {
  try { setStored(ORIG_KEY, localStorage.getItem(THEME_KEY) || '__none__'); } catch (_) { setStored(ORIG_KEY, '__none__'); }
}
function apply(enabled) {
  injectStyle();
  document.documentElement.classList.toggle(CLS, enabled);
  const body = document.body || document.documentElement;
  if (enabled) {
    body.setAttribute('data-theme', 'dark');
    try { localStorage.setItem(THEME_KEY, JSON.stringify({ theme: 'dark', isFollowSystem: false })); } catch (_) {}
  } else {
    body.setAttribute('data-theme', 'light');
    const orig = getStored(ORIG_KEY, '__none__');
    try {
      if (orig === '__none__') localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, orig);
    } catch (_) {}
  }
}
let enabled = getStored(KEY, true);
apply(enabled);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => apply(enabled));
new MutationObserver(() => {
  if (!enabled) return;
  const body = document.body || document.documentElement;
  if (body.getAttribute('data-theme') !== 'dark') apply(true);
  if (!document.getElementById(STYLE_ID)) injectStyle();
}).observe(document.documentElement, {
  attributes: true, attributeFilter: ['class', 'data-theme'], childList: true, subtree: true,
});
try {
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('切换深色主题 (开/关)', () => {
      enabled = !enabled;
      setStored(KEY, enabled);
      apply(enabled);
    });
  }
} catch (_) {}
`;

const juejinCss = `/* 掘金深色主题 · 语义配色路线（路线 C）
   站点原生支持 body[data-theme=dark]，这里把原生纯黑覆盖为统一深灰。 */
html.jj-dark body {
  color-scheme: dark;
  background: #202020;
  --juejin-background: #202020;
  --juejin-layer-1: #2b2b2b;
  --juejin-layer-4-dropdown: #333333;
  --juejin-mask-2: #333333;
  --juejin-gray-1-3: #3a3a3a;
  --juejin-font-1: #dfdfdf;
  --juejin-font-2: #b8b8b8;
  --juejin-font-3: #989898;
  --juejin-font-4: #8f8f8f;
}
html.jj-dark ::selection { background: #3b6fd4; color: #fff; }
`;

const buildScript = (site) => `import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MODULE = '${site.module}';
const PREFIX = '${site.prefix}';
const GITHUB_RAW = '${GITHUB_RAW}';
const HEADER = \`// ==UserScript==
// @name         ${site.name}
// @namespace    ${site.namespace}
// @version      1.0.0
// @description  ${site.desc}
// @author       Antigravity
// @updateURL     \${GITHUB_RAW}/\${MODULE}.user.js
// @downloadURL   \${GITHUB_RAW}/\${MODULE}.user.js
${site.matches.map((m) => '// @match        ' + m).join('\n')}
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==
\`;

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const SRC_DIR = path.join(ROOT, 'src', MODULE);
const DIST_FILE = path.join(ROOT, 'dist', MODULE + '.user.js');

const [mainJs, cssRaw] = await Promise.all([
  fs.readFile(path.join(SRC_DIR, 'main.js'), 'utf8'),
  fs.readFile(path.join(SRC_DIR, 'styles/dark.css'), 'utf8'),
]);
const css = cssRaw.replace(/__CLS__/g, PREFIX + '-dark');
const body = mainJs
  .replace('__STYLE_DARK__', () => JSON.stringify(css))
  .replace('__PREFIX__', () => JSON.stringify(PREFIX));
const out = [HEADER, '(function () {', "  'use strict';", body, '})();', ''].join('\\n');
await fs.mkdir(path.dirname(DIST_FILE), { recursive: true });
await fs.writeFile(DIST_FILE, out, 'utf8');
console.log(\`Built dist/\${MODULE}.user.js successfully.\`);
`;

for (const site of SITES) {
  const srcDir = path.join(ROOT, 'src', site.module, 'styles');
  await fs.mkdir(srcDir, { recursive: true });
  const main = site.route === 'invert' ? invertMain(site.prefix) : juejinMain;
  const css = site.route === 'invert' ? invertCss(site.prefix) : juejinCss;
  await fs.writeFile(path.join(ROOT, 'src', site.module, 'main.js'), main.replace(/const PREFIX = __PREFIX__;/, `const PREFIX = '${site.prefix}';`), 'utf8');
  await fs.writeFile(path.join(srcDir, 'dark.css'), css, 'utf8');
  await fs.writeFile(path.join(ROOT, 'scripts', `build-${site.module}.mjs`), buildScript(site), 'utf8');
  console.log('generated', site.module, '(' + site.route + ')');
}
