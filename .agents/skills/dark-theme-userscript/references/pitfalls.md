# 暗色主题脚本实战踩坑全记录

按主题整理本工作区制作 `fanqie-dark` / `zhihu-dark` / `fanyi-dark` / `bili-dark` 时遇到的具体问题、根因和做法。

## 1. 整站反色路线

### 1.1 纯黑刺眼，brightness 无效

- 现象：v1 用 `invert(1) ... brightness(0.9)`，底色仍是纯黑 `#000`，用户反馈「太黑」。
- 根因：`brightness()` 乘以 0 仍是 0，无法抬升纯黑。
- 做法：改用 `contrast(C)` + `brightness(B)`。映射为
  `final = B × (C × (1 - source) + 0.5 × (1 - C))`；
  `C=0.7647, B=1.0667` 时白底 `#fff → #202020`，黑字 `#000 → #f0f0f0`。

### 1.2 滤镜必须成对修改（且逆序）

- `contrast(c)` 的逆运算是 `contrast(1/c)`；`invert(1)` 与 `hue-rotate(180deg)` 自逆。
- 正变换顺序是 `invert → hue-rotate → contrast(C) → brightness(B)`；
  逆运算要把顺序倒过来：`brightness(1/B) → contrast(1/C) → hue-rotate(180deg) → invert(1)`。
  当前统一值：正 `contrast(0.7647) brightness(1.0667)`，逆 `brightness(0.9375) contrast(1.3077)`。
- 曾把全局改成 `0.8`、媒体仍留 `1.25`，图片整体发灰；**任何调整都要同时改两处并保持顺序**。

### 1.2b 反色路线文字为什么不清晰（重要）

- 现象：同一页面，本脚本（整站反色）的文字不如 Dark Reader 的「Dynamic Theme」清晰。
- 根因一：`filter` 加在根元素上，Chromium 会把整页合成到单独的 offscreen 图层再滤镜，
  于是**关闭次像素/LCD 抗锯齿（Windows ClearType）**，文字变成灰阶抗锯齿，边缘发虚。
  Dark Reader 动态模式是改写颜色而非对整页套滤镜，所以保留了次像素抗锯齿。
- 根因二：旧配方只有 `contrast(0.75)`，白底变 `#202020` 时黑字只能到 `#dfdfdf`，对比只有约 12.2:1，
  发灰进一步加重「不清晰」的观感。
- 缓解：① 用 `contrast + brightness` 组合把正文提到 `#f0f0f0`（底仍是 `#202020`，对比约 14.3:1）；
  ② 能走语义配色（路线 C）的站点优先走语义配色，别用滤镜；
  ③ 与 Dark Reader 同时开启会重复处理，选一个即可；
  ④ 字重补偿：灰阶抗锯齿会让笔画显得更细（用户反馈「不是亮度问题而是字体厚度」）。
  在根规则加 `-webkit-text-stroke: 0.3px currentColor;`（0.2–0.5 之间调），
  与 Dark Reader 设置里的 `Text stroke`（默认 0，0–1px）是同一做法。
- 无法通过 `text-rendering` / `font-smoothing` 恢复次像素抗锯齿；`-webkit-font-smoothing: antialiased`
  在 Windows 上还可能让字更细。
- 要**根治**（恢复次像素抗锯齿）只能不用整页 filter：站点原生暗色/语义变量，或引入开源 `darkreader`
  npm 包的 Dynamic 引擎（`DarkReader.enable({darkSchemeBackgroundColor:'#202020', darkSchemeTextColor:'#dfdfdf'})`）。
- **最终决定**：原 7 个反色脚本已迁移到路线 D（Dark Reader 引擎，构建时内联 `vendor/darkreader.min.js`，v4.9.135），
  模板 `resources/darkreader-main.template.js`；新站点没有原生暗色时默认走这条路，
  不要再写整站 `filter` + text-stroke 的旧方案。

### 1.3 滤镜精度损失

- CSS filter 在 0/255 处截断，验证时 35–220 灰度区间可精确还原，极暗/极亮像素最多压缩约 15 级。
- 这是滤镜方案的固有代价，观感几乎不可见，不必追求数学完美。

### 1.4 嵌套反色与 fixed 定位

- 背景图元素内部的 `img`/`video` 要 `filter: none`，否则被反色两次。
- `filter` 加在 `html` 上会创建新的包含块，`position: fixed` 元素定位可能异常；浮层/目录要留意。
- 与 Dark Reader 等扩展同时开启会双重反色，优先让本脚本接管。
- 不要隐藏 SVG sprite 节点，图标会一起消失。

## 2. 哈希类名与写死颜色

### 2.1 静态选择器抓不到

- 百度翻译、B 站直播的 CSS 模块类名是哈希（如 `rInWakhG`、`data-v-xxxx`），且浅色写死在样式表中。
- 做法：运行时扫 DOM，用 `getComputedStyle(el).backgroundImage` 是否含 `url(` 来打标做二次反色；
  直播页再把 `backgroundColor` 近白（RGB 均 >235 且 alpha≥0.5）改成 `#2b2b2b`、
  `color` 近黑（RGB 均 <70）改成 `#dfdfdf`（语义路线的正文标准）。

### 2.2 高频 DOM 的性能陷阱

- 直播弹幕/礼物节点不断插入，不能每次 mutation 都全量 `querySelectorAll('*')`。
- 做法：MutationObserver 只收集 `addedNodes`，400ms 去抖，且 `normalizeNode` 先展开数组再遍历。
- **踩过的 bug**：`normalizeNode(added)` 直接把数组当节点用，因数组没有 `querySelectorAll` 而静默返回，
  导致所有动态节点都没被处理。修复方式：`Array.isArray(target) ? target : [target]`。
- 关闭脚本时用 `Set` 记录被改过 inline style 的元素并清除，避免残留。

## 3. 站点原生暗色

### 3.1 SSR 只输出 light，真正状态在别处

| 站点 | 状态存储 | 必须同步的东西 |
| :--- | :--- | :--- |
| 知乎 | cookie `themeApp` / `themeModeApp` | cookie + `data-theme=dark` 属性（React 状态由读 cookie 决定） |
| B 站直播 | cookie `theme_style` | cookie + `html[lab-style=dark]` + `#__css-map__` 的 href 换成 `dark.css` |
| 番茄小说 | `muye-data-theme=dark` | 属性即可，另有语义变量 |

只改 DOM 属性会导致 JS 状态仍是 light，CSS-in-JS 继续生成写死的白底（知乎顶栏就是这么漏掉的）。

### 3.2 必须覆盖语义变量，且要验证变量名

- 知乎：下载 `main.*.css`，确认 `--MapUIFrame99A`、`--MapText02A` 等 16 个变量存在，再覆盖。
- B 站直播：`map.css` + `dark.css` 确认 `--bg1/--text1/--Ga0..Ga13` 等 38 个变量存在。
- **不要改明暗两态都是白色的变量**（如知乎 `--MapText99B`、`--MapUIFrame99B`），它们用于反色文字/按钮，改了会看不清。

### 3.3 原生暗色也不够全面

- B 站直播开了原生暗色后仍有约 14 处 `background:#fff`（导航栏、弹幕菜单、礼物卡片、`.bg-white` 等），
  需要第 2 节的运行时归一化兜底。

## 4. 油猴更新机制

- `determineMetaURL` 过滤 `file:` 协议，油猴忽略 `file:///...` 更新地址，必须 http(s)。
- `@version` 不递增就不接受更新——每次改脚本先升版本。
- 脚本更新检查周期只有：从不 / 6 小时 / 12 小时 / 每天（默认）/ 每周。**最快 6 小时**；
  本地 server 也不实时，只是请求时返回最新文件。
- 真正近实时的是编辑器「文件 → 从硬盘跟踪更改」：`FileSystemObserver` 或 2 秒轮询 `lastModified`，
  自动 `saveEm({from_external:true})`。但 `FileSystemFileHandle` 只存在编辑器页面内存，
  不写 IndexedDB；关闭 Dashboard 或重启浏览器必须重新选文件。
- 手动在油猴编辑器里改脚本会触发 "Modifying a script will disable automatic script updates"，之后不再自动更新。

## 5. GitHub raw 与发布链

- raw 链接返回 `text/plain`，油猴不校验 MIME，无需 Pages。
- `raw.githubusercontent.com` 有 `Cache-Control: max-age=300`，刚推送后 `X-Cache: HIT` 可能返回旧版本。
  校验仓库真实内容要用 API `GET /repos/<owner>/<repo>/git/blobs/<sha>`（sha 取 `git rev-parse HEAD:path`），
  不要信 raw 的短期结果。
- `public/` 只保留本地：加入 `.gitignore`，不推送到 GitHub。

## 6. git 历史清理

把已推送的目录从历史移除时：

1. `filter-branch` 前必须 clean working tree，否则报 `Cannot rewrite branches: You have unstaged changes`。
2. `git filter-branch --force --index-filter "git rm -r --cached --ignore-unmatch public" --prune-empty -- --all`。
3. 完成后 git 会对 HEAD 做 hard reset，已从重写历史移除的目录在工作区会被删。
   恢复：`git fetch origin <旧提交SHA>` → `git restore --source=FETCH_HEAD --staged --worktree -- public`
   → `git rm -r --cached public` 保持忽略。
4. 删除 `.git/refs/original`、`git reflog expire --expire=now --all`、`git gc --prune=now` 才能真正清除历史对象。
5. 重写后 push 用精确 lease：`git push --force-with-lease=refs/heads/main:<远端SHA> origin main`；
   普通 `--force-with-lease` 会因 stale info 被拒。

## 7. 路线 D（DarkReader 引擎）实战坑

### 7.1 跨域样式表：CORS 拦住了 CSS，引擎读不到样式（CSDN 案例）

- 现象：CSDN 安装 1.1.0 后「没有成功应用黑色主题」。
- 根因：CSDN 博客的 CSS 几乎全在 `csdnimg.cn`（跨域，无 CORS 头），DarkReader 的 Dynamic 引擎要读原始样式再改写，
  页面环境的 `fetch()` 被 CORS 拦截（控制台：`Embedded Dark Reader cannot access a cross-origin resource ... use DarkReader.setFetchMethod`）。
  读不到样式 → 拿不到真实颜色 → 主题不生效/只改了一点。
- 解决：头部加 `// @grant GM_xmlhttpRequest` 与 `// @connect *`；在 `enable()` 前调用
  `DarkReader.setFetchMethod(gmFetch)`。`gmFetch(url)` 用 `GM_xmlhttpRequest({method:'GET',url,responseType:'arraybuffer'})`，
  返回一个伪 Response：`{ok,status,url,text(),blob(),arrayBuffer()}`（text() 用 TextDecoder 解码，blob() 需 content-type）。
- 验证：headless Chrome 在 live CSDN 页面打桩 GM_xmlhttpRequest 后，`data-darkreader-mode=dynamic`，
  `style.darkreader` 从 0 变 56 个，无 CORS 报错。
- 判断某站点是否需要：看它的 CSS URL 是否与页面不同源；如果是，就必须桥接。

### 7.2 document-start 时 `document.documentElement` 可能为 null

- 现象：`DarkReader.enable` 抛 `TypeError: Cannot read properties of null (reading 'appendChild')`。
- 根因：Chromium 的最早注入时刻文档可能还没创建根节点；DarkReader 内部会 `document.documentElement.appendChild`。
- 解决：enable 前检查 `document.documentElement` 是否存在；不存在则 `new MutationObserver(...).observe(document,{childList:true})`，
  等根节点出现后再 `enable`（模板 domWatcher 逻辑）。fanqie 的 reader.css 注入和 `classList` 访问同样要先判空。
- 注意：`document.head` 还没有时 DarkReader 自己会处理（会有 headObserver）；不需要自己等 head。

### 7.3 Violentmonkey（暴力猴）MV3 + Chrome 138+：必须手动允许「用户脚本」

- 现象：在暴力猴装好脚本、版本正确，但打开 CSDN 页面完全没反应，控制台也没有任何脚本日志
  （页面里既没有 `data-darkreader-mode` 也没有 darkreader `<style>`）。
- 根因：Violentmonkey 2.50.0 MV3 用 `chrome.userScripts` API 注入脚本；Chrome 138+ 默认关闭，
  需要在 `chrome://extensions` → 暴力猴 → 详情 → 打开「**允许用户脚本**（Allow User Scripts）」，
  然后重载扩展/重启浏览器。开关没开时所有用户脚本都不会注入（VM 的 dashboard 会有提示）。
- 自动化验证：Chrome for Testing 支持 `--load-extension`（品牌版 Chrome 158 已忽略该参数）；
  用 Chrome for Testing + `Violentmonkey-mv3-v2.50.0.zip`，访问 `chrome://extensions` 页面上下文执行
  `chrome.developerPrivate.updateExtensionConfiguration({extensionId, userScriptsAccess:true})`，
  **重启浏览器**后再装脚本。直接 `developerPrivate.reload` 后 VM 可能不再拦截 `.user.js` 安装页。
- 开关打开后实测（VM 2.50.0 + CFT 159，线上 CSDN 文章）：`data-darkreader-mode=dynamic`、56 个
  `style.darkreader`、正文变暗，证明 1.1.1 的 GM_xmlhttpRequest 桥与 domWatcher 在暴力猴同样有效。
- 结论：暴力猴用户报「完全没效果」时，先让其确认「允许用户脚本」开关和脚本版本，再怀疑脚本本身。
- **内联引擎的注入时序坑**：暴力猴 MV3 在 `document-start` 注入时，脚本顶部内联的 DarkReader UMD 可能
  还没挂到全局，`apply()` 里一次性 `getEngine()` 返回 null 就 `return`，之后再也不重试 → 主题永不生效。
  实机表现：版本正确、代码正确、手动在 DevTools 里执行脚本则正常，但正常注入无效。
  解决：引擎未就绪时用 `setInterval`（100ms × 50）轮询重试，就绪后 `apply(true)`；别只 warn 一次。

### 7.4 `@require` 引擎改为内联（避免下载失败）

- 最初路线 D 用 `@require https://cdn.jsdelivr.net/npm/darkreader@4.9.135/darkreader.min.js` 加载引擎。
  该地址在国内经常不可达/不稳定，@require 下载失败时脚本仍显示已安装但没有任何效果，非常难排查。
- 最终改为：把压缩后的引擎放 `vendor/darkreader.min.js`（MIT，加 `vendor/darkreader.LICENSE.txt`），
  构建脚本把引擎代码拼进 IIFE 开头，Header 不再写 `@require`。脚本 ~116KB，100% 自包含。
- 升级引擎：替换 vendor 文件、更新 `LIC` 注释里的版本号、升各脚本 `@version`。
