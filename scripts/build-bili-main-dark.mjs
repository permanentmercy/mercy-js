import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MODULE = 'bili-main-dark';
const PREFIX = 'biliweb';
const GITHUB_RAW = 'https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist';
const HEADER = `// ==UserScript==
// @name         哔哩哔哩深色主题 (Bilibili Dark)
// @namespace    https://bilibili.com/
// @version      1.0.0
// @description  为哔哩哔哩网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/封面保持原色，可通过油猴菜单一键开关。
// @author       Antigravity
// @updateURL     ${GITHUB_RAW}/${MODULE}.user.js
// @downloadURL   ${GITHUB_RAW}/${MODULE}.user.js
// @match        https://www.bilibili.com/*
// @match        https://bilibili.com/*
// @match        https://*.bilibili.com/*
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
