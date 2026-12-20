# mercy-js

个人自用的 Tampermonkey 油猴脚本合集（浏览器自定义主题/净化）。源码在 `src/`，构建产物在 `dist/`。

## 脚本列表

| 脚本 | 版本 | 安装 / 自动更新地址 |
| :--- | :--- | :--- |
| 番茄小说深色主题 (`fanqie-dark`) | 1.4.2 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/fanqie-dark.user.js |
| 知乎深色主题 (`zhihu-dark`) | 1.1.1 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/zhihu-dark.user.js |
| 百度翻译深色主题 (`fanyi-dark`) | 1.2.2 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/fanyi-dark.user.js |
| 哔哩哔哩直播深色主题 (`bili-dark`) | 1.1.1 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/bili-dark.user.js |
| 斗鱼直播极致净化 (`douyu-cleaner`) | 1.2.3 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/douyu-cleaner.user.js |
| 哔哩哔哩主站深色主题 (`bili-main-dark`) | 1.2.2 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/bili-main-dark.user.js |
| 微博深色主题 (`weibo-dark`) | 1.2.2 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/weibo-dark.user.js |
| 百度贴吧深色主题 (`tieba-dark`) | 1.2.2 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/tieba-dark.user.js |
| CSDN深色主题 (`csdn-dark`) | 1.2.2 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/csdn-dark.user.js |
| 抖音深色主题 (`douyin-dark`) | 1.2.2 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/douyin-dark.user.js |
| 掘金深色主题 (`juejin-dark`) | 1.0.0 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/juejin-dark.user.js |
| 抖音直播净化 (`douyin-cleaner`) |  | 1.0.1 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/douyin-cleaner.user.js |

## 安装与自动更新

1. 浏览器安装 Tampermonkey 扩展。
2. 首次：打开上表 raw 链接（或在油猴 Dashboard → 实用工具 → 从 URL 安装），确认安装。
3. 之后脚本头部带有 `@updateURL` / `@downloadURL`，油猴会按自己的周期自动拉取新版本，
   **重启电脑后依然有效，不需要任何本地服务**。
4. 注意：Tampermonkey 的脚本更新检查不是实时的。5.5.1 版本「设置 → 更新间隔」可选
   6 小时 / 12 小时 / 每天（默认）/ 每周。想立刻生效：油猴 Dashboard → 已安装脚本 → 点「检查更新」。

> 国内网络直连 `raw.githubusercontent.com` 可能不稳定；可在浏览器代理规则里放行该域名，或改用本地 HTTP 更新源。

> 路线 D 的脚本（番茄、百度翻译、B 站主站、微博、贴吧、CSDN、抖音）**已内联**开源 Dark Reader Dynamic 引擎
> （`vendor/darkreader.min.js`，v4.9.135，MIT），装脚本时不再需要从 jsDelivr 下载 `@require`，离线也能装。
> 它们申请 `GM_xmlhttpRequest` + `@connect *`，用于让引擎读取站点跨域 CDN 上的样式表（如 CSDN 的 csdnimg.cn CSS）。
> 暴力猴用户：Chrome/Edge 138+ 需在扩展详情中打开「允许用户脚本」，否则脚本不会注入。

## 开发

```bash
# 构建单个脚本
node scripts/build-fanqie-dark.mjs
node scripts/build-zhihu-dark.mjs
node scripts/build-fanyi-dark.mjs
node scripts/build-bili-dark.mjs

# 构建 + 语法校验 + commit + push 一键发布（先在 build 脚本里递增 @version）
node scripts/publish-userscripts.mjs

# 开发：监听 src/，保存即自动重建 dist/（配合油猴「从硬盘跟踪更改」约 2 秒同步到浏览器）
node scripts/watch-userscripts.mjs
```

- `src/<module>/main.js`：逻辑入口；`styles/*.css`：样式。
- `scripts/build-<module>.mjs`：把源码内联成单文件 `dist/<module>.user.js`，头部写 `@version` / `@updateURL`。
- `dist/` 是生成物，请勿手改。
- `public/`：各模块版本的规划与验证记录（已在 `.gitignore` 中忽略，仅本地保留，不推送 GitHub）。
- `.agents/skills/dark-theme-userscript/`：深色主题脚本制作规范（色板、反色配方、语义配色路线、更新方式）。

### 开发时的快速迭代

- 油猴自动更新检查最快 6 小时一次（默认每天），**与更新地址是 GitHub 还是本地无关**。
- 真正接近实时的是油猴编辑器的「文件 → 从硬盘跟踪更改」：每 2 秒轮询一次 dist 文件，变动即保存。
  它只保留在编辑器页面内存中，重启浏览器或关闭 Dashboard 后需重新选择一次文件。
- 推荐开发循环：终端跑 `node scripts/watch-userscripts.mjs` → 保存 `src/` 自动重建 dist →
  油猴约 2 秒内自动写入 → 刷新页面即可看到效果。发布时再跑 `node scripts/publish-userscripts.mjs`。

## 深色主题规范速览

- 统一色板：页面底 `#202020`、卡片 `#2b2b2b`、浮层 `#333333`、正文 `#dfdfdf`、次要文字 `#b8b8b8`、描边 `#3a3a3a`（禁止纯黑）。
- **路线 D · Dark Reader 引擎**（`fanqie-dark`、`fanyi-dark`、`bili-main-dark`、`weibo-dark`、`tieba-dark`、`csdn-dark`、`douyin-dark`）：
  构建时内联开源 `darkreader@4.9.135`（MIT，Dynamic 引擎，放 `vendor/`），`DarkReader.enable({ darkSchemeBackgroundColor: '#202020', darkSchemeTextColor: '#dfdfdf', textStroke: 0, ... })`。
  改写颜色而非整页滤镜，保留次像素抗锯齿，文字清晰度/厚度与 Dark Reader 一致。整站反色路线已弃用。
- `zhihu-dark`：站点原生 `data-theme=dark` + cookie `themeApp/themeModeApp`，语义变量覆盖，不使用滤镜。
- `bili-dark`：直播页原生 `lab-style=dark` + cookie `theme_style=dark` + 替换 `__css-map__` 为 dark.css；
  覆盖 38 个语义/原始色板变量，并运行时把写死的近白背景/近黑文字归一化为深色。
- `juejin-dark`：原生 `body[data-theme=dark]` + localStorage `juejin_2608_theme`，覆盖 `--juejin-*` 语义变量（路线 C）。
- `fanqie-dark` 另保留阅读页排版 `src/fanqie-dark/styles/reader.css`（字号/行高/宽度）。
- 每次发布都要递增 `@version`，油猴才会接受更新。

## 抖音直播净化

- 屏蔽：底部礼物栏/充值入口、右上角人气榜、右侧在线观众/贡献排行榜、飘屏礼物与进房特效。
- 保留：视频画面与右侧聊天弹幕。
- 油猴菜单可单独开关每一项；样式只作用于带 `data-dy-clean-hide` 标记的节点。
