<h1 align="center">Kiwi 插件</h1>

<p align="center">
  面向 Kiwi 的组件插件与主题插件集合。<br />
  编辑器区块插件，以及覆盖整套界面的主题插件。<br />
  <strong>简体中文</strong> · <a href="README.md">English</a>
</p>

<p align="center">
  <img src="docs/assets/screenshots/floating-timers.png" alt="番茄钟与倒计时置顶为 Kiwi 全局浮窗" width="920" />
</p>

<p align="center">
  <img alt="Kiwi 组件插件" src="https://img.shields.io/badge/Kiwi-component%20plugin-6f72dc" />
  <img alt="版本" src="https://img.shields.io/badge/version-1.10.0-0ea5e9" />
  <img alt="可置顶" src="https://img.shields.io/badge/pinnable-global%20floating%20window-f59e0b" />
  <img alt="许可" src="https://img.shields.io/badge/license-all%20rights%20reserved-64748b" />
</p>

---

组件插件为 Kiwi 编辑器增加可交互区块，主题插件则用声明式 JSON + CSS 重绘整套界面。
两类插件都以 zip 交付：组件包内含 manifest 与单文件浏览器 ESM，只有用户主动导入并
启用后才会在浏览器中执行；主题包不执行 JavaScript。本仓库是这些插件与主题的长期
维护入口，统一提供校验、打包、版本、发布记录与文档。

当前提供**番茄钟**、**倒计时**、**时间轴**与**计算器**四个插件，以及**伟大航路**、
**霓虹禁语**与**雪落墨尾**三个主题。两个计时区块和计算器声明了 `pinnable: true`，
因此可以从插件卡片、预览弹窗、编辑器区块工具条或 `Ctrl / ⌘ + K` 命令面板直接置顶为
全局浮窗，**不需要先创建或插入笔记**；切换路由、刷新页面后计时继续，计算器的
输入与历史保存在浮窗自己的 props 中。时间轴是嵌入正文的区块，不参与置顶。

后续新插件会继续放在 `plugins/` 下，沿用同一套契约。置顶是**区块级**能力，不是仓库级
承诺：分栏卡片等嵌入正文的区块可以保持仅插入形态。

## 插件

| 插件 | Key | 区块 | 能力 | 全局置顶 |
|---|---|---|---|---|
| 番茄钟 | `pomodoro` | `pomodoro` | 25 分钟专注 / 5 分钟休息循环，开始 / 暂停 / 跳过 / 重置，完成轮数统计，可调时长 | 支持 |
| 倒计时 | `countdown` | `countdown` | 按时长或指定年月日时分秒倒计时，1 / 5 / 10 / 25 / 60 分钟预设，结束提示音，完成次数统计 | 支持 |
| 时间轴 | `timeline` | `timeline` | 竖向时间轴，时间点可展开写富文本笔记（含待办勾选框）、收起看摘要，关键节点高亮，自由增删 | 不支持 |
| 计算器 | `calculator` | `calculator` | 四则运算、括号、幂、百分号与常用函数（`sqrt` / `abs` / `round` / `ln` / `log` / 三角函数），实时预览结果，点击历史回填公式或结果 | 支持 |

两个计时器都用绝对时间戳 `endsAt` 保存运行状态，关闭笔记或刷新页面不会重置；
只在开始、暂停、重置、结束等状态变化时写入 props，不会每秒触发自动保存。时间轴把
时间点保存在 `props.points` 中，展开 / 收起是组件本地状态，仅在编辑内容时写入 props。
时间点正文以 Markdown 存储，并复用宿主提供的 `host.components.NoteEditor` 富文本编辑器。
计算器用自研递归下降解析器求值（不使用 `eval`），历史保存在 `props.history`（最多 40 条），
当前表达式在停止输入 500ms 或失焦后写入 props，不会每按一个键就触发自动保存。

## 主题

主题插件用声明式 JSON + CSS 重绘整套 Kiwi 界面：颜色、背景图 / 视频、面板透明度与
毛玻璃、字体，以及限定在主题 key 下的装饰样式。主题不执行 JavaScript，从
「设置 → 主题 → 导入主题」安装并启用。

| 主题 | Key | 明暗 | 说明 | 版本 |
|---|---|---|---|---|
| 伟大航路 | `grand-line` | 亮色 | 海贼王 WANTED 悬赏令：循环背景视频、随包 Bangers / Pirata One 字体、草帽骷髅旗、航海罗盘水印，全组件覆盖 | 1.0.6 |
| 霓虹禁语 | `neon-hush` | 暗色 | 赛博终端：2560×1440 循环背景视频，洋红 / 电光青霓虹与深色玻璃面板 | 1.1.2 |
| 雪落墨尾 | `ink-tail` | 亮色 | 罗小黑冬季高定：1440p 雪原动态壁纸、墨色猫影 / 黑咻 / 爪印、薄荷耳尖与毛玻璃，表格笔记为雪地账本 UI | 1.0.0 |

主题源码位于 `themes/<key>/`（`plugin.json` + `theme.css` + `assets/`），与组件插件
共用同一套校验与打包脚本，产物为 `dist/<key>-<version>.zip`。完整规范见
[Kiwi `docs/THEME_SPEC.md`](https://github.com/LsWGG/Kiwi/blob/main/docs/THEME_SPEC.md)。

## 界面

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/pomodoro-block.png" alt="番茄钟组件预览" /><br /><sub>番茄钟：专注 / 休息循环，可调时长</sub></td>
    <td width="50%"><img src="docs/assets/screenshots/countdown-block.png" alt="倒计时组件预览" /><br /><sub>倒计时：时长预设、逐分钟微调与结束提示音</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/assets/screenshots/countdown-target.png" alt="倒计时指定时刻与自绘日历" width="920" />
</p>

<p align="center"><sub>指定时刻：插件自绘的日历与时分秒步进，跟随系统主题，不弹出浏览器原生日期控件。</sub></p>

## 环境要求

- Kiwi `1.0.0` 或更新版本，并支持组件插件（`kind: "component"`）。
- 支持 manifest `pinnable` 字段的 Kiwi 构建；旧版本会忽略该字段，仅保留插入用法。
- 时间轴富文本编辑需要宿主提供 `host.components.NoteEditor`；旧版本会自动回退为纯文本 textarea。
- 仅在本地重新打包时需要 Node.js 18+ 与 `zip`。

## 安装

1. 下载或构建 `dist/pomodoro-1.2.0.zip` / `dist/countdown-1.4.1.zip` /
   `dist/timeline-1.2.0.zip` / `dist/calculator-1.0.0.zip`。
2. 打开 Kiwi「设置 → 插件与区块 → 导入插件」，选择 zip。
3. 启用插件。
4. 在编辑器中输入 `/番茄钟`、`/倒计时`、`/时间轴` 或 `/计算器` 插入；计时器与计算器
   也可以直接从插件卡片、预览弹窗或 `Ctrl / ⌘ + K` 命令面板置顶。

同 key 再次导入会原地更新并保留启用状态。

主题走独立入口：在「设置 → 主题 → 导入主题」选择 zip，再启用主题卡片。例如
`dist/grand-line-1.0.6.zip`、`dist/neon-hush-1.1.2.zip`、`dist/ink-tail-1.0.0.zip`。

## 目录结构

```
kiwi-timer-plugins/
├── plugins/
│   ├── pomodoro/          # plugin.json、index.js、style.css、README.md
│   ├── countdown/
│   ├── timeline/
│   └── calculator/
├── themes/
│   ├── grand-line/        # plugin.json、theme.css、assets/、README.md
│   ├── neon-hush/
│   └── ink-tail/
├── docs/
│   ├── assets/screenshots/
│   ├── DEVELOPMENT.md     # 运行时契约与实现说明
│   └── RELEASING.md       # 版本、打包与发布清单
├── scripts/package.mjs    # 校验 manifest 并生成可安装 zip
├── CHANGELOG.md
└── package.json
```

## 开发

没有打包器：`index.js` 是单文件浏览器 ESM，导出 `setup(host)`。修改源码后校验、
打包，再导入 Kiwi 验证。

```bash
npm run validate   # 校验 manifest 与文件大小限制
npm run package    # 为每个组件插件与主题生成 dist/<key>-<version>.zip
```

打包脚本会自动发现 `plugins/` 与 `themes/` 下的每个目录：新增插件只需添加
`plugin.json` 与 `index.js`（可选 `style.css` / `README.md`），新增主题只需添加
`plugin.json`、`theme.css` 与 `assets/`。打包约束：

- `plugin.json`、`index.js`、`style.css`、`README.md` 位于 zip 根目录。
- 入口脚本 ≤ 2 MB，样式 ≤ 512 KB，整包 ≤ 5 MB。
- `key` 匹配 `^[a-z0-9][a-z0-9-]{1,63}$`，安装后不可修改。
- 番茄钟、倒计时与计算器的区块保持 `pinnable: true`，由校验脚本强制；新插件可按区块自行决定。

运行时契约、props 持久化、主题变量与置顶行为见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)；
上游规范见 [Kiwi `docs/PLUGIN_SPEC.md`](https://github.com/LsWGG/Kiwi/blob/main/docs/PLUGIN_SPEC.md)。

## 版本

每个插件在 manifest 中独立维护版本；根 `package.json`、Git tag 与 GitHub Release
跟随仓库发布。版本遵循语义化版本（见 [CHANGELOG.md](CHANGELOG.md)）：

- **主版本**：破坏已保存 `default_props` 或区块契约。
- **次版本**：新增用户可见能力（例如支持 `pinnable`）。
- **修订**：向后兼容的问题修复。

发布包命名为 `dist/<key>-<version>.zip`，与 Git tag / GitHub Release 对应。

## 安全

组件插件是用户在浏览器中导入并启用后执行的第三方代码，可以访问当前页面可用的数据；
只应安装可信来源的插件。Kiwi 服务端不执行插件脚本，公开分享页也不会加载插件运行时。
主题插件只包含 JSON、CSS、图片与字体，不执行 JavaScript。

## 许可

Copyright © 2026 LsWGG. 保留所有权利。见 [LICENSE](LICENSE)。
