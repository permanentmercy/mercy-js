import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---- dark-theme-userscript skill 模板配置 ----
const MODULE = 'fanyi-dark';
const PREFIX = 'fy';
const GITHUB_RAW = 'https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist';
const HEADER = `// ==UserScript==
// @name         百度翻译深色主题 (Baidu Fanyi Dark)
// @namespace    https://fanyi.baidu.com/
// @version      1.2.1
// @description  为百度翻译网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/封面保持原色，可通过油猴菜单一键开关。
// @author       Antigravity
// @updateURL     ${GITHUB_RAW}/${MODULE}.user.js
// @downloadURL   ${GITHUB_RAW}/${MODULE}.user.js
// @match        https://fanyi.baidu.com/*
// @match        https://*.fanyi.baidu.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @connect      *
// ==/UserScript==
`;

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const SRC_DIR = path.join(ROOT, 'src', MODULE);
const DIST_FILE = path.join(ROOT, 'dist', MODULE + '.user.js');
const DARKREADER = await fs.readFile(path.join(ROOT, 'vendor/darkreader.min.js'), 'utf8');

const mainJs = await fs.readFile(path.join(SRC_DIR, 'main.js'), 'utf8');
const body = mainJs.replace('__PREFIX__', () => JSON.stringify(PREFIX));
const LIC = '/* Dark Reader v4.9.135 (MIT) — https://github.com/darkreader/darkreader — see vendor/darkreader.LICENSE.txt */';
const out = [HEADER, '(function () {', "  'use strict';", LIC, DARKREADER, body, '})();', ''].join('\n');

await fs.mkdir(path.dirname(DIST_FILE), { recursive: true });
await fs.writeFile(DIST_FILE, out, 'utf8');
console.log(`Built dist/${MODULE}.user.js successfully.`);
