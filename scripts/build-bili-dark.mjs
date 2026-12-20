import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---- dark-theme-userscript skill 模板配置 ----
const MODULE = 'bili-dark';
const PREFIX = 'bili';
const GITHUB_RAW = 'https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist';
const HEADER = `// ==UserScript==
// @name        哔哩哔哩直播深色主题 (Bilibili Live Dark)
// @namespace    https://live.bilibili.com/
// @version      1.0.0
// @description  为哔哩哔哩直播页启用原生深色模式并统一为柔和深灰配色，弹幕/礼物/播放器保持正常，可通过油猴菜单一键开关。
// @author       Antigravity
// @updateURL     ${GITHUB_RAW}/${MODULE}.user.js
// @downloadURL   ${GITHUB_RAW}/${MODULE}.user.js
// @match        https://live.bilibili.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==
`;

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
const out = [HEADER, '(function () {', "  'use strict';", body, '})();', ''].join('\n');

await fs.mkdir(path.dirname(DIST_FILE), { recursive: true });
await fs.writeFile(DIST_FILE, out, 'utf8');
console.log(`Built dist/${MODULE}.user.js successfully.`);
