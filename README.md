# mercy-js

个人自用的 Tampermonkey 油猴脚本合集（浏览器自定义主题/净化）。源码在 `src/`，构建产物在 `dist/`。

## 脚本列表

| 脚本 | 版本 | 安装 / 自动更新地址 |
| :--- | :--- | :--- |
| 番茄小说深色主题 (`fanqie-dark`) | 1.2.1 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/fanqie-dark.user.js |
| 知乎深色主题 (`zhihu-dark`) | 1.1.1 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/zhihu-dark.user.js |
| 斗鱼直播极致净化 (`douyu-cleaner`) | 1.2.2 | https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/douyu-cleaner.user.js |

## 安装与自动更新

1. 浏览器安装 Tampermonkey 扩展。
2. 首次：打开上表 raw 链接（或在油猴 Dashboard → 实用工具 → 从 URL 安装），确认安装。
3. 之后脚本头部带有 `@updateURL` / `@downloadURL`，油猴会按「设置 → 更新间隔」自动拉取新版本，
   **重启电脑后依然有效，不需要任何本地服务**。
4. 想立刻检查更新：油猴 Dashboard → 已安装脚本 → 点「检查更新」，或等自动检查。

> 国内网络直连 `raw.githubusercontent.com` 可能不稳定；可在浏览器代理规则里放行该域名，或改用本地 HTTP 更新源。

## 开发

```bash
# 构建单个脚本
node scripts/build-fanqie-dark.mjs
node scripts/build-zhihu-dark.mjs

# 构建 + 语法校验 + commit + push 一键发布（先在 build 脚本里递增 @version）
node scripts/publish-userscripts.mjs
```

- `src/<module>/main.js`：逻辑入口；`styles/*.css`：样式。
- `scripts/build-<module>.mjs`：把源码内联成单文件 `dist/<module>.user.js`，头部写 `@version` / `@updateURL`。
- `dist/` 是生成物，请勿手改。
- `public/`：各模块版本的规划与验证记录。
- `.agents/skills/dark-theme-userscript/`：深色主题脚本制作规范（色板、反色配方、语义配色路线、更新方式）。

## 深色主题规范速览

- 统一色板：页面底 `#202020`、卡片 `#2b2b2b`、浮层 `#333333`、正文 `#dfdfdf`、次要文字 `#b8b8b8`、描边 `#3a3a3a`（禁止纯黑）。
- `fanqie-dark`：整站反色 `invert(1) hue-rotate(180deg) contrast(0.75)`，媒体元素 `contrast(1.3333) hue-rotate(180deg) invert(1)` 还原。
- `zhihu-dark`：站点原生 `data-theme=dark` + cookie `themeApp/themeModeApp`，语义变量覆盖，不使用滤镜。
- 每次发布都要递增 `@version`，油猴才会接受更新。
