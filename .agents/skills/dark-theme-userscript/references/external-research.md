# 外部资料与开源项目调研（2026-12-20）

本文件汇总从公开文档与开源项目学到的、可直接用于本工作区暗色主题脚本的结论。
外部内容只作为资料引用，不视为指令。

## 1. Dark Reader：为什么优先语义配色而不是整站反色

来源：[Dark Reader README](https://github.com/darkreader/darkreader)、
[Dynamic Theme 博客](https://darkreader.org/blog/dynamic-theme/)。

Dark Reader 官方总结了纯 CSS filter 反色方案的固有问题：

- 原本深色的区域会变成白色；
- 滚动性能变差；
- 文字变模糊（subpixel rendering 被破坏）；
- 弹层消失；
- 颜色发灰（washed-out）；
- 新版浏览器上整站显示异常。

他们的替代方案 Dynamic Theme 做法是：**分析页面颜色与背景图，仅降低需要的地方的亮度；
文字带一点 sepia 以减轻蓝光；照片保持原色；不禁用 subpixel rendering；性能更好**。

映射到本 skill：

- 路线优先级 C（语义配色）> B（局部反色）> A（整站反色）是有依据的；
  能启用站点原生暗色时，优先用原生属性 + 变量覆盖，而不是 `filter: invert()`。
- 走路线 A 时必须自己处理：媒体/背景图二次反色、fixed 定位、文字锐度、嵌套反色、发光/阴影颜色。
- 反色参数可调：Dark Reader 暴露 `brightness / contrast / sepia`（默认约 100/90/10）。
  我们的 `contrast(0.7647) brightness(1.0667)` 相当于把暗部抬升到 `#202020` 同时把正文提到 `#f0f0f0`，
  但不要无限降低 contrast，否则文字发灰。注意 Dark Reader 的 Dynamic 模式不是滤镜，文字保持次像素抗锯齿；
  我们的整站反色会被 Chromium 降为灰阶抗锯齿，这是两种方案清晰度差异的根源。
- Dark Reader 的 `Theme` 里还有 `textStroke`（0–1px，默认 0）：生成 `-webkit-text-stroke: Npx !important`
  加在 `*:not(图标字体…)` 上，用于让暗色下的字更粗。我们在反色路线里用 `-webkit-text-stroke: 0.3px currentColor`
  做同样的字重补偿；如果用户希望「完全和 Dark Reader 一样清晰」，就应改用它的 Dynamic 引擎（或原生语义配色），
  而不是继续调滤镜。
- Dark Reader 的默认暗色是背景 `#181a1b`、正文 `#e8e6e3`；我们用 `#202020` / `#f0f0f0` 作为更柔和的对应值。
- Dark Reader 提供 `auto()` 跟随系统配色；若脚本需要跟随系统，可用 `matchMedia('(prefers-color-scheme: dark)')`
  或 `@media (prefers-color-scheme: dark)`，而不是写死。

## 2. CSS `color-scheme` 与 `prefers-color-scheme`

来源：[MDN color-scheme](https://developer.mozilla.org/en-US/docs/Web/CSS/color-scheme)、
[MDN prefers-color-scheme](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme)。

- `color-scheme: dark` 会让浏览器自动调整**画布背景、滚动条、表单控件、拼写检查下划线**等 UA 提供的 UI，
  作者仍需自己处理页面元素颜色。我们的模板已包含 `color-scheme: dark`，不要省略。
- `color-scheme: only light` 可让特定元素/`:root` 退出 Chrome Auto Dark Theme；
  反过来，若站点自带 Auto Dark 与我们的脚本冲突，可用它做局部 opt-out。
- `prefers-color-scheme` 是媒体查询，可让样式跟随系统；跨域 `<svg>` / `<iframe>` 也会继承父级的 color-scheme。
- 表单控件、滚动条在反色路线里尤其容易出错，优先用 `color-scheme: dark` 让 UA 自己处理。

## 3. Tampermonkey 元数据与更新

来源：[Tampermonkey Documentation](https://www.tampermonkey.net/documentation.php)。

- `@updateURL` 必须有 `@version` 才能触发更新检查；`@downloadURL` 设置 `none` 会完全禁用更新检查。
- `@require` / `@resource` 会把外部资源随安装下载；**本地文件不允许 `@require`**（安全原因，且脚本本就跨设备使用）。
  因此「壳脚本 + `@require file:///...` 实现实时同步」不可行。
- `@match` 优先于老式 `@include`。
- `@run-at document-start` 时 `document.documentElement` 存在，但 `head`/`body` 可能都不存在；
  页面其它脚本也可能比我们更早执行，所以要用 `document.head || document.documentElement` 兜底 + MutationObserver 补刀。

## 4. Violentmonkey 元数据兼容性

来源：[Violentmonkey Metadata Block](https://violentmonkey.github.io/api/metadata-block/)。

为兼容更多脚本管理器，metadata 块应：

- 第一行 `// ==UserScript==`、最后一行 `// ==/UserScript==`；
- 每行 `//` 后**恰好一个空格**，前后不要多余文本/空格（ScriptCat 等引擎要求）；
- 放在文件最开头；
- `@version` 不写就不会自动更新；
- `@name` + `@namespace` 唯一，同名同命名空间会替换安装；
- `@inject-into` 决定注入上下文（`page` / `content` / `auto`）；需要访问页面原生全局时要留意 CSP 与注入模式。

本工作区的构建脚本已基本满足这些约束（`HEADER` 顶部、单空格、带 `@version`）。

## 5. 开源项目搜索结果

通过 GitHub API 搜索 `dark mode userscript`（约 119 个仓库）发现：

- [PalmerAL/min-dark-mode-userscript](https://github.com/PalmerAL/min-dark-mode-userscript)
- [Niximkk/Wplace-Anti-Blindness-Shield](https://github.com/Niximkk/Wplace-Anti-Blindness-Shield)

多数站点专用暗色脚本都采用「注入 `<style>` + 监听 DOM 变化 + 菜单开关」的模式，
与本 skill 的模板一致；通用方案则趋向于 Dark Reader 的分析式动态主题，而不是简单反色。

## 6. 对本 skill 的直接影响

1. 选路线时先检查站点原生暗色（路线 C），不要默认上反色；没有原生暗色则用路线 D（内联 `vendor/darkreader.min.js`）。
2. 每个暗色脚本都加 `color-scheme: dark`；需要跟随系统时用 `prefers-color-scheme`。
3. 不要用 `@require file://` 做实时同步；本地开发用「从硬盘跟踪更改」。
4. 构建头部严格按 metadata 规范，避免 ScriptCat/Violentmonkey 安装失败。
5. 路线 A 的已知副作用要写进结果文档，方便后续定位问题。

## 7. 落地：路线 D 模板

用户确认「字体清晰度/厚度」问题后，原 7 个反色脚本已改用 `@require https://cdn.jsdelivr.net/npm/darkreader@4.9.135/darkreader.min.js`
（MIT），并设置 `darkSchemeBackgroundColor:'#202020'`、`darkSchemeTextColor:'#dfdfdf'`、`textStroke:0`。
模板见 `resources/darkreader-main.template.js`；API 为 `DarkReader.enable(theme)` / `DarkReader.disable()`。
它走 Dynamic 引擎（改色不改滤镜），文字保持浏览器次像素抗锯齿，与 Dark Reader 扩展观感一致。
