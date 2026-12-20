---
name: dark-theme-userscript
description: >-
  Use when the user asks to create, fix, tune or unify a dark/night/black-theme Tampermonkey
  userscript for any website (e.g. "番茄小说黑色主题太黑了", "做一个深色模式油猴脚本",
  "统一暗色风格"). Provides the shared palette, four implementation routes, file/header
  conventions, build templates and a verification checklist so every dark-theme script in this
  workspace looks and behaves the same.
---

# Dark Theme Userscript

统一本工作区所有「网页暗色 / 黑色主题」油猴脚本的**配色、目录、命名、构建与验证方式**。
参考实现：`src/fanqie-dark/`、`scripts/build-fanqie-dark.mjs`、`dist/fanqie-dark.user.js`。

## 0. 先选路线，再写 CSS

| 路线 | 适用场景 | 做法 |
| :--- | :--- | :--- |
| **A. 整站反色** | 站点类名是哈希、页面多、要一次性全覆盖 | 用 `resources/dark-invert.css`，`filter` 配方见第 5 节 |
| **B. 局部反色** | 只有阅读区/正文需要暗色，工具栏保持原样 | 把同一组 `filter` 施加到容器而非 `html`，容器外不受影响 |
| **C. 语义配色** | 站点类名稳定或自带暗色模式（如知乎 `html[data-theme=dark]`、番茄 `muye-data-theme=dark`） | 不用 `filter`，强制站点暗色属性并覆盖语义变量，见 `references/dark-palette.md` |
| **D. Dark Reader 引擎**（取代 A 的默认选择） | 站点没有原生暗色/语义变量，又要求 Dark Reader 级文字清晰度 | 构建时内联 `vendor/darkreader.min.js`，调用 `DarkReader.enable(...)`，见第 5 节，模板 `resources/darkreader-main.template.js` |

不要为了「更黑」去调 `brightness()` —— 对黑色无效。要抬升暗部必须用 `contrast()`。

选路线前先抓一次线上 HTML/CSS，确认是否存在原生暗色属性与语义变量；有的话优先路线 C，
因为图片、fixed 定位、输入框都不会被滤镜影响。参考实现：`src/zhihu-dark/`。

**路线优先级：C（原生语义）> D（Dark Reader 引擎）> B（局部反色）> A（整站反色，已不推荐）。**
Dark Reader 官方总结了 CSS filter 反色的固有问题（深色区域变白、滚动变卡、文字模糊、弹层消失、
颜色发灰），而且根元素 `filter` 会让 Chromium 关闭次像素抗锯齿（字变细）。因此本工作区原先走 A 的
7 个脚本（fanqie-dark、fanyi-dark、bili-main-dark、weibo-dark、tieba-dark、csdn-dark、douyin-dark）
已统一迁移到路线 D。详见 [references/external-research.md](./references/external-research.md)。

**全面覆盖的关键**：很多站点（如知乎）SSR 只输出 `data-theme="light"`，真正的主题状态存在
cookie / localStorage / React 状态里，CSS-in-JS（Emotion/styled-components）会按 JS 状态生成
写死的背景色。只改 DOM 属性会导致部分组件仍是浅色。务必在 JS bundle 里搜主题状态键
（知乎为 cookie `themeApp` / `themeModeApp`），在 `document-start` 同步写入，
再用 DOM 属性做兜底；关闭时还原原值。参考：`src/zhihu-dark/main.js`。

## 1. 统一配色（强制）

页面底色 **#202020**、卡片 #2b2b2b、浮层 #333333、正文 #dfdfdf、次要文字 #b8b8b8、描边 #3a3a3a。
（路线 D 通过 `darkSchemeBackgroundColor` / `darkSchemeTextColor` 对应底/正文；旧整站反色路线已弃用，
它因滤镜损失锐度需要把正文提到 `#f0f0f0` 并加 `-webkit-text-stroke`，见第 5 节备注。）
**禁止把页面底色做成纯黑 #000**（用户反馈「太黑了」的根因）。完整色板与反色源值换算见
`references/dark-palette.md`。

## 2. 文件与命名约定

```
src/<site>-dark/
  main.js              # 路线 D 只需 main.js（来自 resources/darkreader-main.template.js），占位符 __PREFIX__
  styles/dark.css      # 路线 C/A 用；D 路线已不需要（fanqie 另保留 reader.css 排版）
scripts/build-<site>-dark.mjs   # 从 resources/build-dark-userscript.mjs 复制，只改顶部配置
dist/<site>-dark.user.js        # 生成物，禁止手改
public/<site>-dark/vN/plan.md, result.md
```

- 模块名小写连字符：`<site>-dark`（已有：`fanqie-dark`）。
- 前缀 `<prefix>` 取站点短名：根类名 `<prefix>-dark`、样式 id `<prefix>-dark-style`、
  存储键 `<prefix>_dark_enabled`（已有：`fq` / `fq-dark`）。
- 每次改动都升 `@version`，构建后同步 `public/plan.md` 索引。

## 3. UserScript Header 模板

```js
// ==UserScript==
// @name         <站点中文名>深色主题 (<Site> Dark)
// @namespace    https://<site>/
// @version      <major>.<minor>.<patch>
// @description  为<站点>网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/封面保持原色，可通过油猴菜单一键开关。
// @author       Antigravity
// @updateURL     https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/<module>.user.js
// @downloadURL   https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/<module>.user.js
// @match        https://<site>/*
// @match        https://*.<site>/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==
```

## 4. main.js 约定

从 `resources/main.template.js` 复制，不要另起写法：

- `injectStyle()` 幂等，`document.head || document.documentElement` 兜底（document-start）。
- `GM_*` 用 `typeof` 判断并 `try/catch`，不可用时回退 `localStorage`；无油猴环境也能降级运行。
- `MutationObserver` 监听 `html.class`，兼容站点 SPA 重写类名。
- 菜单命令固定文案：`切换深色主题 (开/关)`，状态持久化。
- metadata 块必须放在文件最开头，每行 `//` 后**恰好一个空格**，兼容 ScriptCat/Violentmonkey；
  `@version` 不写就不会自动更新。详见 `references/external-research.md` 第 3、4 节。
- 路线 C/A 加 `color-scheme: dark`（让浏览器自动处理滚动条/表单控件/UA UI）；
  路线 D 由 DarkReader 引擎处理。
- 路线 D 从 `resources/darkreader-main.template.js` 复制：读取存储 → `DarkReader.enable(DR_THEME)` /
  `disable()`，菜单切换只改存储 + 调引擎；引擎缺失时 `console.warn` 提示重装（不要静默假装开了主题）。

## 5. 路线 D：Dark Reader Dynamic 引擎（默认选择）

没有原生暗色的站点一律先用这条，不要再默认整站反色。模板：
`resources/darkreader-main.template.js`（复制到 `src/<site>-dark/main.js`，直接替换
`__PREFIX__` 前缀；构建脚本用 `mainJs.replace('__PREFIX__', () => JSON.stringify(PREFIX))`）。

- **引擎内联，不用 `@require`**：仓库 `vendor/darkreader.min.js`（Dark Reader v4.9.135，MIT，~112KB）由构建脚本
  拼进每个脚本的 IIFE 里（`const out = [..., LIC, DARKREADER, body, ...]`）。
  原因：`@require` 要装脚本时联网从 jsDelivr 下载，国内/公司网络下常失败，用户装完就「完全没效果」且很难排查；
  内联后脚本 100% 自包含，离线也能装。更新引擎时替换 vendor 文件并升版本。
  Header **不要**再写 `@require darkreader...`（否则重复加载）；`vendor/darkreader.LICENSE.txt` 随仓库保留。
- Header 必须加 `// @grant GM_xmlhttpRequest` 与 `// @connect *`：Dynamic 引擎要读站点跨域 CDN 的样式表，
  普通 `fetch` 会被 CORS 拦截（CSDN 的 CSS 全在 csdnimg.cn → 不桥接时读不到样式，页面只改了一点点）。
  在 `main.js` 里实现 `gmFetch(url)`（GM_xmlhttpRequest `responseType:'arraybuffer'`，返回带
  `text()/blob()/arrayBuffer()` 的伪 Response），并在 `enable` 前调用
  `DarkReader.setFetchMethod(gmFetch)`。模板已包含。
- **document-start 陷阱**：Chromium 注入的最早时刻可能还没有 `document.documentElement`，
  此时直接 `DarkReader.enable()` 会抛 `Cannot read properties of null (reading 'appendChild')`。
  模板会先用 MutationObserver 等 `document.documentElement` 出现再 enable（不要删掉 domWatcher 逻辑）。
- `main.js` 里 `DR_THEME` 固定用统一色板：
  ```js
  DarkReader.enable({
    brightness: 100, contrast: 100, grayscale: 0, sepia: 0, useFont: false, textStroke: 0,
    darkSchemeBackgroundColor: '#202020', darkSchemeTextColor: '#dfdfdf',
  });
  ```
  关闭 = `DarkReader.disable()`。菜单「切换深色主题 (开/关)」只做「改存储 + 调引擎」。
- 引擎引用兼容沙箱：优先 `typeof DarkReader !== 'undefined'`，再试 `window.DarkReader`；
  取不到时 `console.warn`，不要抛错白屏。
- 不再需要 `styles/dark.css`、`MutationObserver`、背景图扫描或 `-webkit-text-stroke`：
  Dynamic 引擎直接改写颜色并保留浏览器原生的次像素抗锯齿（文字清晰度、厚度与 Dark Reader 一致）。
   `textStroke: 0` 就是 Dark Reader 默认设置；想要更粗可调 0.1–0.3。
- 脚本体积约 116KB（其中 112KB 是内联引擎）；这是预期值。
- 本地开发/构建流程不变（watch-userscripts.mjs + 油猴从硬盘跟踪更改）。
- 装完没变暗时：先确认版本 ≥ 1.2.0（有内联引擎的版本）、暴力猴/Chrome「允许用户脚本」开关已开
  （见 pitfalls 7.3）、页面是否在 @match 范围内；仍不行就查控制台日志。

### 5b. 旧配方：整站反色（已不推荐，仅备查）

早期没有引擎时用 `filter` 反色；7 个脚本已迁到路线 D，下面的配方和 `resources/dark-invert.css`
仅留给「无法 @require 外部依赖」的场景。

```css
html.<prefix>-dark {
  background: #fff !important;                                                          /* 反色后 ≈ #202020 */
  filter: invert(1) hue-rotate(180deg) contrast(0.7647) brightness(1.0667) !important;  /* 底 #202020 / 字 #f0f0f0 */
}
html.<prefix>-dark img, video, canvas, picture, iframe,
html.<prefix>-dark [style*="background-image"], .book-cover, ... {
  filter: brightness(0.9375) contrast(1.3077) hue-rotate(180deg) invert(1) !important;  /* 逆运算，顺序相反 */
}
html.<prefix>-dark [style*="background-image"] img, .book-cover img, ... {
  filter: none !important;                                                              /* 防止嵌套二次反色 */
}
```

原理（全部按 0/1 归一化通道计算；滤镜从左到右作用于输出，逆运算必须**倒序**）：

- 正变换：`invert(1)` 和 `hue-rotate(180deg)` 自逆；`contrast(C)` 是 `C·x + (1-C)/2`；
  `brightness(B)` 是 `B·x`。对灰阶有 `bg = B·(1-C)/2`，`text = B·(1+C)/2`。
- 两个参数正好解出「底色」与「正文亮度」：`B = bg + text`，`C = (text - bg) / B`。
  当前取值 `C=0.7647, B=1.0667` → 白底 `#ffffff → #202020`，黑字 `#000000 → #f0f0f0`。
- 媒体逆变换 = `brightness(1/B)` → `contrast(1/C)` → `hue-rotate(180deg)` → `invert(1)`，
  即 `brightness(0.9375) contrast(1.3077) hue-rotate(180deg) invert(1)`。
  **这几个数必须成对改，并且顺序不能颠倒**，否则图片偏色/发灰。
- 只写 `contrast` 时文字最高只能到 `#dfdfdf`（旧配方的发灰感）；加 `brightness` 就能在底色不变的前提下
  把正文提到 `#f0f0f0`，对比度从约 12.2:1 提到约 14.3:1。
- **字重补偿**：根元素 `filter` 让文字走灰阶抗锯齿后，笔画观感会变细（不只是变暗）。在根规则加
  `-webkit-text-stroke: 0.3px currentColor;`（可继承，0.2–0.5 之间调；太大就会像描边字）。
  这正是 Dark Reader 设置里的 `Text stroke` 选项（默认 0，范围 0–1px）。
  注意它只能补厚度，不能让 Chromium 恢复次像素抗锯齿；彻底方案见第 0 节路线 C 或「Dark Reader 库」。

## 6. 验证清单

1. `node scripts/build-<site>-dark.mjs` → `node --check dist/<site>-dark.user.js`（必须退出码 0）。
2. 色值断言：用 `references/dark-palette.md` 的公式确认底色落在 #202020、正文落在 #dfdfdf（语义路线）
   或 #f0f0f0（整站反色路线）。
    **路线 D** 加一条：dist 不含 `@require` 行，但包含内联的 DarkReader（`DarkReader={` / `Dark Reader v4.9.135`）、
   `@grant GM_xmlhttpRequest`、`@connect *`、`gmFetch`、`setFetchMethod`、`domWatcher`，
   正文包含 `DarkReader` / `engine.enable(DR_THEME)` 调用，且 `DR_THEME.darkSchemeBackgroundColor === '#202020'`、
   `darkSchemeTextColor === '#dfdfdf'`；可用 `vm` 打桩 `DarkReader` 验证 enable/disable/菜单切换。
3. 在线验证（有 DevTools MCP 时）：截图前后对比；检查封面/图片颜色、滚动条、选中文字、
   输入框、SPA 跳转后样式是否还在。没有浏览器连接时，在 `result.md` 如实注明未实测。
4. 更新 `public/<site>-dark/vN/plan.md` + `result.md` 与 `public/plan.md` 版本索引。

## 7. 踩坑清单

下面只列要点，完整案例与排查命令见 [references/pitfalls.md](./references/pitfalls.md)。

**反色路线**
- 纯黑刺眼要用 `contrast()` 抬升暗部；`brightness()` 对纯黑无效。
- 反色参数必须成对改且逆序（`contrast(0.7647) brightness(1.0667)` ↔ `brightness(0.9375) contrast(1.3077)`）。
- **整站反色的字体永远不如 Dark Reader「Dynamic Theme」清晰**：根元素的 `filter` 会把整页合成到单独图层，
  Chromium 因此关闭次像素/LCD 抗锯齿（ClearType），文字变灰阶；Dark Reader 的动态模式是改写网站颜色，
  不是滤镜，所以保留了次像素抗锯齿。反色路线靠「提亮正文到 #f0f0f0」补偿观感；要求清晰度优先用路线 C。
- 灰阶抗锯齿还会让字看起来更细 → 加 `-webkit-text-stroke: 0.3px currentColor;` 补笔画厚度。
  只靠亮度/对比度解决不了「变细」。如果用户要完全清除该问题，需要停止使用整页 filter，改用原生语义配色
  或把开源 `darkreader` 库（Dynamic 引擎）作为路由渲染（`@require` npm 包，支持 `textStroke` 等设置）。
- **结论（用户已确认）**：反色路线已弃用；没有原生暗色的站点走路线 D（见第 5 节）。
- CSS filter 在 0/255 截断，极暗/极亮像素最多压缩约 15 级（可接受）。
- 嵌套媒体要 `filter: none`，否则重复反色；`filter` 加在 `html` 上会改变 `position: fixed` 的包含块。
- 与 Dark Reader 冲突时让本脚本接管；不要隐藏 SVG sprite 节点。

**哈希类名 / CSS-in-JS**
- 静态选择器抓不到写死在样式表里的浅色：运行时扫 `getComputedStyle().backgroundImage` 含 `url(` 的节点打标，
  或把近白背景/近黑文字内联归一化；只处理新增节点，别每次全量重扫。
- 数组形式的新增节点要先展开再传给扫描函数（曾因此漏掉所有动态节点）。
- 关闭脚本时清除内联样式并恢复原值。

**原生暗色站点**
- SSR 常只输出 `light`，真正状态在 cookie / localStorage / JS 状态里；只改 DOM 属性会导致部分组件仍是浅色。
- 必须同步写 cookie + 主题属性 + 替换主题 CSS 链接；关闭时还原原值。
- 原生暗色也可能有写死的浅色组件（B 站直播），仍需运行时归一化兜底。
- 覆盖语义变量前先下载线上 CSS 断言变量名真实存在；明暗两态都是白色的变量（如知乎 `--MapText99B`）不要改。

**发布与更新**
- 油猴忽略 `file://` 更新地址，必须 http(s)；`@version` 不递增就不接受更新。
- Violentmonkey/Tampermonkey 都**禁止 `@require` 本地文件**，所以「壳脚本 + `@require file://` 实时同步」不可行。
- Tampermonkey 脚本更新检查最快 6 小时（默认每天），本地 server 也不实时；
  只有「从硬盘跟踪更改」是约 2 秒轮询，但句柄只在内存，重启/关闭 Dashboard 后要重选。
- 手动改过编辑器脚本会禁用自动更新。
- GitHub raw CDN 有 `max-age=300` 缓存，刚推送后可能拿到旧版本；用 API `git/blobs/<sha>` 校验仓库真实内容。

**git / 发布链**
- `git filter-branch` 前必须 clean working tree；完成后会 hard reset 工作区，
  被移除的目录可能被删，要用 `git fetch <旧SHA>` + `git restore --source=FETCH_HEAD` 找回本地文件。
- 清理 backup refs（`.git/refs/original`）、reflog expire、gc 才能真正从历史移除。
- 重写历史后 `push --force-with-lease` 会因 stale info 失败，改用 `--force-with-lease=refs/heads/main:<远端SHA>`。

## 9. 参考资料

- [references/dark-palette.md](./references/dark-palette.md)：统一色板与反色源值换算。
- [references/pitfalls.md](./references/pitfalls.md)：实战踩坑全记录。
- [references/external-research.md](./references/external-research.md)：Dark Reader、MDN、Tampermonkey/Violentmonkey 文档调研结论。

## 8. 免手动粘贴更新

### 8a. 发布渠道：GitHub 仓库 + raw 地址（重启后依然有效）

发布仓库：`https://github.com/permanentmercy/mercy-js.git`（public，默认分支 `main`），
脚本构建产物在 `dist/<module>.user.js`。`@updateURL` / `@downloadURL` 指向
`https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/<module>.user.js`。

- 只在首次安装时需要把脚本粘贴（或打开 raw 链接）进油猴一次；之后油猴按更新间隔自动拉取。
- **不是实时**：油猴 5.5.1 的脚本更新检查只有 6 小时 / 12 小时 / 每天（默认）/ 每周 / 从不，
  最快也是 6 小时；想立刻生效只能手动点「检查用户脚本更新」。换成本地 server 也一样受此限制。
- 油猴只在 **`@version` 变大** 时才接受更新 —— 每次改动构建前先递增版本号。
- 发布：`node scripts/publish-userscripts.mjs`（构建全部脚本 → 校验 → git commit → push）。
  首次需已配置 git 远端（SSH：`git@github.com:permanentmercy/mercy-js.git`）。
- raw.githubusercontent.com 在国内可能需代理；`raw` 返回 `text/plain`，油猴不校验 MIME，无需 Pages。
- `public/`（规划/结果文档）只保留在本地，已在 `.gitignore` 中忽略，不推送到 GitHub。

### 8b. 开发实时通道：油猴自带的「从硬盘跟踪更改」（仅本次会话有效）

油猴 5.5.1 编辑器内置 `File → Track from disk`（中文「文件 → 从硬盘跟踪更改」）。
源码 `extension.js` 用 `showOpenFilePicker` 选文件，然后用 `FileSystemObserver` 或
`setInterval(..., 2000)` 检测 `lastModified`，变化即 `saveEm({from_external:true})` 自动保存到油猴。

**限制**：`FileSystemFileHandle` 只保存在编辑器页面内存里，不写入 IndexedDB；关闭 Dashboard 页或
重启浏览器后必须重新选文件。适合临时开发，不适合长期更新。

启用条件：
- Dashboard → Settings → Config mode = **Advanced（高级，值 100）**；值 <80 时该菜单项隐藏。
- 增强编辑器已启用；脚本是普通本地脚本（不是 `@require` 外部脚本、不是系统脚本）。
- 浏览器支持 File System Access API（Chrome / Edge 桌面版支持）。

一次性操作：
1. 把 `dist/<module>.user.js` 粘贴安装进油猴。
2. 打开该脚本编辑器 → 文件 → 从硬盘跟踪更改 → 选择 `dist/<module>.user.js` → 确认覆盖。
3. 编辑器变为只读跟踪状态；终端开 `node scripts/watch-userscripts.mjs`（监听 src/ 自动重建 dist），
   保存源码 → dist 更新 → 油猴约 2 秒内自动保存 → 刷新页面生效。这是最快的开发循环。

在油猴编辑器里手改会退出跟踪/关闭自动更新 —— 一律改工作区源文件再构建。

### 8c. 备选：本地 HTTP 更新源（无 GitHub 时）

油猴 **忽略 `file://` 更新地址**（5.5.1 的 `determineMetaURL` 明确过滤 file 协议），
所以必须给一个 http(s) 地址。工作区已备好：

- `scripts/serve-userscripts.mjs`：零依赖静态服务，只监听 `127.0.0.1:8765`，只提供 `dist/*.user.js`，
  响应带 `Cache-Control: no-store`。**它只保证「文件一改就能立刻拿到最新内容」，不会主动推送给油猴**；
   油猴还是按自己的 6 小时起的周期来拉，所以不是实时同步。启动：`node scripts/serve-userscripts.mjs`。
- 构建头部的 `@updateURL` / `@downloadURL` 指向该地址；**只在第一次安装时需要粘贴一次**。
- 之后流程：`改 src` → `node scripts/build-<module>-dark.mjs`（递增 `@version`）→ 油猴按周期拉取，
  或手动点油猴图标 →「检查用户脚本更新」立刻拉取。
  在油猴 Dashboard → 设置 → 更新间隔设为最短；也可点「Check for userscript updates」立即拉取。
- 想开机自启，把 `scripts/start-userscript-server.cmd` 放进启动目录，或用计划任务运行它。

**不要直接改扩展存储**：Chrome 下油猴数据位于
`%LOCALAPPDATA%\Google\Chrome\User Data\Default\Local Extension Settings\dhdgffkkebhmkfjojejmpbldmpobfkfo`
（LevelDB 二进制，脚本在 `000003.log`）。浏览器运行中改会丢数据、被内存缓存写回，且违反扩展沙箱。

若在油猴编辑器里手动改过脚本，自动更新会被禁用（Tampermonkey: "Modifying a script will disable
automatic script updates"）—— 一律改工作区源文件再构建。
