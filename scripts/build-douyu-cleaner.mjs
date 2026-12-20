import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.resolve(SCRIPT_DIR, '../src/douyu-cleaner');
const DIST_FILE = path.resolve(SCRIPT_DIR, '../dist/douyu-cleaner.user.js');

const USERSCRIPT_HEADER = `// ==UserScript==
// @name         斗鱼直播极致净化 (Douyu Cleaner)
// @namespace    https://douyu.com/
// @version      1.2.3
// @description  屏蔽斗鱼直播间所有广告、活动横幅、皮肤、进场/礼物特效、充值推广；等比扩展宽屏画面并消除底部灰条；精简视频弹幕；保留右侧聊天栏及emoji表情；极简首页仅保留居中搜索栏。
// @author       Antigravity
// @updateURL     https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/douyu-cleaner.user.js
// @downloadURL   https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/douyu-cleaner.user.js
// @match        https://www.douyu.com/*
// @match        https://douyu.com/*
// @run-at       document-start
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==
`;

function stripModuleSyntax(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^\s*export\s+(?=(?:const|let|var|function|async\s+function|class)\b)/gm, '')
    .trim();
}

async function main() {
  const [configJs, observerJs, mainJs, layoutCss, expandCss, homeCss, effectsCss, danmakuCss, chatCss] =
    await Promise.all([
      fs.readFile(path.join(SRC_DIR, 'config.js'), 'utf8'),
      fs.readFile(path.join(SRC_DIR, 'observer.js'), 'utf8'),
      fs.readFile(path.join(SRC_DIR, 'main.js'), 'utf8'),
      fs.readFile(path.join(SRC_DIR, 'styles/layout.css'), 'utf8'),
      fs.readFile(path.join(SRC_DIR, 'styles/expand.css'), 'utf8'),
      fs.readFile(path.join(SRC_DIR, 'styles/home.css'), 'utf8'),
      fs.readFile(path.join(SRC_DIR, 'styles/effects.css'), 'utf8'),
      fs.readFile(path.join(SRC_DIR, 'styles/danmaku.css'), 'utf8'),
      fs.readFile(path.join(SRC_DIR, 'styles/chat.css'), 'utf8'),
    ]);

  const inlinedMain = stripModuleSyntax(mainJs)
    .replace('__STYLE_LAYOUT__', JSON.stringify(layoutCss))
    .replace('__STYLE_EXPAND__', JSON.stringify(expandCss))
    .replace('__STYLE_HOME__', JSON.stringify(homeCss))
    .replace('__STYLE_EFFECTS__', JSON.stringify(effectsCss))
    .replace('__STYLE_DANMAKU__', JSON.stringify(danmakuCss))
    .replace('__STYLE_CHAT__', JSON.stringify(chatCss));

  const bundled = [
    USERSCRIPT_HEADER,
    '(function () {',
    "  'use strict';",
    '',
    '  // --- config.js ---',
    stripModuleSyntax(configJs),
    '',
    '  // --- observer.js ---',
    stripModuleSyntax(observerJs),
    '',
    '  // --- main.js ---',
    inlinedMain,
    '})();',
    '',
  ].join('\n');

  await fs.mkdir(path.dirname(DIST_FILE), { recursive: true });
  await fs.writeFile(DIST_FILE, bundled, 'utf8');
  console.log('Built dist/douyu-cleaner.user.js successfully.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
