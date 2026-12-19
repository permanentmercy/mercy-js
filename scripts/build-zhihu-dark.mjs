import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---- dark-theme-userscript skill 模板配置 ----
const MODULE = 'zhihu-dark';     // src/<MODULE> / dist/<MODULE>.user.js
const PREFIX = 'zh';             // 根类名 zh-dark、样式 id、存储键前缀
const GITHUB_RAW = 'https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist';
const HEADER = `// ==UserScript==
// @name         知乎深色主题 (Zhihu Dark)
// @namespace    https://zhihu.com/
// @version      1.1.1
// @description  为知乎网页版启用站点原生深色模式并统一为柔和深灰配色，图片与输入框保持正常，可通过油猴菜单一键开关。
// @author       Antigravity
// @updateURL     ${GITHUB_RAW}/${MODULE}.user.js
// @downloadURL   ${GITHUB_RAW}/${MODULE}.user.js
// @match        https://www.zhihu.com/*
// @match        https://zhihu.com/*
// @match        https://*.zhihu.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==
`;
// ----------------------------------

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const SRC_DIR = path.join(ROOT, 'src', MODULE);
const DIST_FILE = path.join(ROOT, 'dist', MODULE + '.user.js');
const CLS = PREFIX + '-dark';

const [mainJs, cssRaw] = await Promise.all([
  fs.readFile(path.join(SRC_DIR, 'main.js'), 'utf8'),
  fs.readFile(path.join(SRC_DIR, 'styles/dark.css'), 'utf8'),
]);

const css = cssRaw.replace(/__CLS__/g, CLS);
const body = mainJs
  .replace('__STYLE_DARK__', () => JSON.stringify(css))
  .replace('__PREFIX__', () => JSON.stringify(PREFIX));
const out = [HEADER, '(function () {', "  'use strict';", body, '})();', ''].join('\n');

await fs.mkdir(path.dirname(DIST_FILE), { recursive: true });
await fs.writeFile(DIST_FILE, out, 'utf8');
console.log(`Built dist/${MODULE}.user.js successfully.`);
