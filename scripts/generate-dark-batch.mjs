import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 批量生成「Dark Reader Dynamic 引擎」路线的站点脚本（skill 路线 D）。
// 模板在 .agents/skills/dark-theme-userscript/resources/darkreader-main.template.js，
// 生成后请按需修改后运行 node scripts/publish-userscripts.mjs 发布。
// 掘金（juejin-dark）走原生语义路线，由它自己的源码维护，不由本脚本生成。
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GITHUB_RAW = 'https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist';
const TEMPLATE = path.join(ROOT, '.agents/skills/dark-theme-userscript/resources/darkreader-main.template.js');

const SITES = [
  { module: 'bili-main-dark', prefix: 'biliweb',
    name: '哔哩哔哩深色主题 (Bilibili Dark)', namespace: 'https://bilibili.com/',
    desc: '为哔哩哔哩网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/封面保持原色，可通过油猴菜单一键开关。',
    matches: ['https://www.bilibili.com/*', 'https://bilibili.com/*', 'https://*.bilibili.com/*'] },
  { module: 'weibo-dark', prefix: 'wb',
    name: '微博深色主题 (Weibo Dark)', namespace: 'https://weibo.com/',
    desc: '为微博网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/头像保持原色，可通过油猴菜单一键开关。',
    matches: ['https://weibo.com/*', 'https://*.weibo.com/*'] },
  { module: 'tieba-dark', prefix: 'tb',
    name: '百度贴吧深色主题 (Tieba Dark)', namespace: 'https://tieba.baidu.com/',
    desc: '为百度贴吧网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/头像保持原色，可通过油猴菜单一键开关。',
    matches: ['https://tieba.baidu.com/*'] },
  { module: 'csdn-dark', prefix: 'cs',
    name: 'CSDN深色主题 (CSDN Dark)', namespace: 'https://csdn.net/',
    desc: '为CSDN网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/代码保持原色，可通过油猴菜单一键开关。',
    matches: ['https://www.csdn.net/*', 'https://blog.csdn.net/*', 'https://*.csdn.net/*'] },
  { module: 'douyin-dark', prefix: 'dy',
    name: '抖音深色主题 (Douyin Dark)', namespace: 'https://douyin.com/',
    desc: '为抖音网页版提供柔和深灰暗色主题（避免纯黑刺眼），视频/封面保持原色，可通过油猴菜单一键开关。',
    matches: ['https://www.douyin.com/*', 'https://douyin.com/*'] },
];

const template = await fs.readFile(TEMPLATE, 'utf8');

for (const site of SITES) {
  const srcDir = path.join(ROOT, 'src', site.module);
  const buildFile = path.join(ROOT, 'scripts', `build-${site.module}.mjs`);
  await fs.mkdir(path.join(srcDir, 'styles'), { recursive: true });
  await fs.writeFile(path.join(srcDir, 'main.js'), template, 'utf8');

  let version = '1.0.0';
  try {
    const old = await fs.readFile(buildFile, 'utf8');
    const m = old.match(/\/\/ @version\s+([0-9.]+)/);
    if (m) version = m[1];
  } catch {}

  const header = [
    '// ==UserScript==',
    `// @name         ${site.name}`,
    `// @namespace    ${site.namespace}`,
    `// @version      ${version}`,
    `// @description  ${site.desc}`,
    '// @author       Antigravity',
    `// @updateURL     ${GITHUB_RAW}/${site.module}.user.js`,
    `// @downloadURL   ${GITHUB_RAW}/${site.module}.user.js`,
    ...site.matches.map((m) => `// @match        ${m}`),
    '// @run-at       document-start',
    '// @grant        GM_getValue',
    '// @grant        GM_setValue',
    '// @grant        GM_registerMenuCommand',
    '// @grant        GM_xmlhttpRequest',
    '// @connect      *',
    '// ==/UserScript==',
  ].join('\n');

  const build = `import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MODULE = '${site.module}';
const PREFIX = '${site.prefix}';
const HEADER = \`${header}
\`;

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const SRC_DIR = path.join(ROOT, 'src', MODULE);
const DIST_FILE = path.join(ROOT, 'dist', MODULE + '.user.js');

const mainJs = await fs.readFile(path.join(SRC_DIR, 'main.js'), 'utf8');
const body = mainJs.replace('__PREFIX__', () => JSON.stringify(PREFIX));
const DARKREADER = await fs.readFile(path.join(ROOT, 'vendor/darkreader.min.js'), 'utf8');
const LIC = '/* Dark Reader v4.9.135 (MIT) — https://github.com/darkreader/darkreader */';
const out = [HEADER, '(function () {', "  'use strict';", LIC, DARKREADER, body, '})();', ''].join('\\n');
await fs.mkdir(path.dirname(DIST_FILE), { recursive: true });
await fs.writeFile(DIST_FILE, out, 'utf8');
console.log(\`Built dist/\${MODULE}.user.js successfully.\`);
`;
  await fs.writeFile(buildFile, build, 'utf8');
  console.log('generated', site.module, '(darkreader engine)');
}
