# 开发说明

本文描述本仓库组件插件的实现契约、状态模型与本地验证方式。现有番茄钟、倒计时、
时间轴与计算器插件，后续插件沿用同一契约；上游完整规范见
Kiwi 仓库的 [`docs/PLUGIN_SPEC.md`](https://github.com/LsWGG/Kiwi/blob/main/docs/PLUGIN_SPEC.md)。

## 1. 环境与命令

- Node.js 18+（仅用于运行打包脚本）
- `zip` 命令行工具
- 无 npm 依赖、无构建步骤：`index.js` 直接作为浏览器 ESM 加载

```bash
npm run validate   # 只校验 manifest 与文件限制
npm run package    # 校验并生成 dist/<key>-<version>.zip
```

## 2. 目录结构

```
plugins/pomodoro/
  plugin.json    # manifest：元信息、区块定义、default_props、pinnable
  index.js       # 入口 ESM，导出 setup(host)
  style.css      # 区块样式，颜色使用 --theme-* 令牌
  README.md      # 用户安装说明
plugins/countdown/   # 同上（支持时长 / 指定时刻与结束提示音）
plugins/timeline/    # 竖向时间轴（嵌入正文，不置顶）
plugins/calculator/  # 计算器（公式、历史、可置顶）
themes/<key>/       # 主题插件：plugin.json、theme.css、assets/（如 grand-line、neon-hush、ink-tail）
scripts/package.mjs # 校验与打包（自动发现 plugins/ 与 themes/ 下的新目录）
```

## 3. manifest 契约

顶层字段：

| 字段 | 本仓库取值 | 说明 |
|---|---|---|
| `manifest_version` | `1` | 当前唯一支持的版本 |
| `kind` | `component` | 组件插件 |
| `key` | `pomodoro` / `countdown` / `timeline` / `calculator` | 全局唯一，安装后不可修改 |
| `name` | 番茄钟 / 倒计时 | 显示名称 |
| `version` | 语义化版本 | 与 `package.json`、CHANGELOG、zip 文件名同步 |
| `entry` | `index.js` | 包内相对路径 |
| `style` | `style.css` | 包内相对路径，可选 |
| `blocks` | 各一个区块 | `type` 在插件内唯一 |

区块字段：

| 字段 | 说明 |
|---|---|
| `type` | 区块类型，最终标识为 `<key>:<type>` |
| `label` / `icon` / `description` / `category` | 斜杠菜单展示信息 |
| `default_props` | 首次插入时的 props；必须是可 JSON 序列化的对象 |
| `pinnable` | 允许置顶为全局浮窗；当前番茄钟、倒计时与计算器固定为 `true`，后续插件按区块决定 |

`pinnable` 是宿主能力，插件代码无需为浮窗做适配：浮窗使用同一套组件与 props，
`updateProps` 仍是唯一交互入口。浮窗状态保存在浮窗自己的 props（localStorage）中，
不写回笔记；重复置顶只会聚焦已有窗口。

> 能力随 manifest 一起入库。Kiwi 旧版本忽略 `pinnable`；已安装的旧包需要重新导入
> 更新后的 zip（覆盖安装）才会获得置顶入口。

## 4. 运行时契约

入口必须导出 `setup(host)`（或 `export default` 等价形式），返回区块注册表：

```js
export function setup(host) {
  const { defineComponent, h, ref, computed, onMounted, onBeforeUnmount } = host.vue
  // ...
  return {
    blocks: {
      pomodoro: { component: PomodoroBlock, defaultProps: { /* ... */ } },
    },
  }
}
```

可用的 host API：

| 字段 | 说明 |
|---|---|
| `host.vue` | Vue 运行时命名空间；入口不能 `import "vue"` |
| `host.toast` | `toast.success(text)` / `toast.error(text)` |
| `host.theme` | `version` / `accent` / `accentStrong` / `accentSoft` / `shade(step, alpha)` |
| `host.components` | 可复用 UI 组件；`NoteEditor` 为 Markdown 富文本编辑器（支持待办勾选框等），旧宿主可能没有 |
| `host.apiVersion` | 当前为 `1` |

`NoteEditor` 用法：`modelValue` 绑定 Markdown 字符串，`readonly` 切换阅读态，
监听 `update:modelValue` 写回 props。使用前做 `host.components?.NoteEditor`
特性检测，旧版本 Kiwi 可回退为 textarea。

宿主传给组件的 props：

| Prop | 类型 | 说明 |
|---|---|---|
| `blockProps` | Object | 当前持久化的 props |
| `readonly` | Boolean | 阅读视图、分享页或只读预览时为 `true`，不得写状态 |
| `selected` | Boolean | 区块被选中；用于显示删除按钮 |
| `updateProps` | Function \| null | 接收 patch 对象，由宿主合并并持久化 |
| `deleteBlock` | Function \| null | 删除区块（仅选中态使用） |

约束：

- `index.js` 必须是单文件浏览器 ESM，不能 import 裸模块或相对文件。
- 不访问网络、不读写插件之外的存储、不修改全局状态。
- props 只放可 JSON 序列化的值；浮窗与笔记都依赖这一契约。
- 所有按钮显式设置 `type="button"`，并提供 `title` 或可见文案。

## 5. 状态模型

两个计时器采用相同的计时模型：

- `running` 表示是否运行，`endsAt` 是**绝对毫秒时间戳**，`remaining` 是暂停时的剩余秒数。
- 运行时剩余时间由 `endsAt - Date.now()` 推导，因此刷新页面、切换路由、浮窗重挂载都能接续。
- 组件内每 250ms 更新本地 `now` ref；**不**每秒调用 `updateProps`。
- 只在开始、暂停、重置、调整时长、阶段切换、结束时写入 props。
- 归零处理使用 `completedEndsAt` 记录已处理的 `endsAt`，避免宿主回写延迟时重复推进阶段。
- 读取 props 时统一做范围收敛，避免手工编辑围栏 JSON 造成负值或超长计时。

番茄钟 props：

| 字段 | 范围 / 取值 | 说明 |
|---|---|---|
| `focusMinutes` | 5–90，5 分钟步进 | 专注时长 |
| `breakMinutes` | 1–30，1 分钟步进 | 休息时长 |
| `phase` | `focus` / `break` | 当前阶段 |
| `running` | Boolean | 是否运行 |
| `endsAt` | 毫秒时间戳，暂停时为 0 | 结束时刻 |
| `remaining` | 秒 | 暂停剩余 |
| `completedFocus` | ≥ 0 整数 | 完成的专注轮数 |

倒计时 props：

| 字段 | 范围 / 取值 | 说明 |
|---|---|---|
| `title` | ≤ 40 字符 | 卡片标题 |
| `mode` | `duration` / `target` | 按时长或指定时刻 |
| `durationSeconds` | 60–21600 | 时长模式总时长 |
| `remaining` | 0–`durationSeconds` | 暂停剩余 |
| `running` | Boolean | 是否运行 |
| `endsAt` | 毫秒时间戳，暂停时为 0 | 结束时刻 |
| `startedAt` | 毫秒时间戳 | 本轮开始时刻（进度条基准） |
| `targetAt` | 毫秒时间戳 | 指定时刻模式的目标时间 |
| `soundEnabled` | Boolean | 结束提示音开关，默认开启 |
| `completedCount` | ≥ 0 整数 | 完成次数 |

运行中禁止调整时长或切换模式；倒计时结束后自动停止、播放提示音并累计
`completedCount`，「再来一次」从完整时长重新开始。指定时刻模式在目标已过时按原时长顺延一次。
旧区块缺少 `mode` / `targetAt` / `startedAt` / `soundEnabled` 时按「按时长 + 开启提示音」兼容。

时间轴 props：

| 字段 | 范围 / 取值 | 说明 |
|---|---|---|
| `title` | ≤ 60 字符 | 区块标题 |
| `points` | 数组，最多 200 项 | 时间点列表，按手动顺序展示 |
| `points[].id` | ≤ 64 字符 | 组件内唯一，用于增删改 |
| `points[].time` | ≤ 40 字符 | 自由格式时间文本（`09:00` / `10-29` 等） |
| `points[].summary` | ≤ 120 字符 | 摘要，收起时展示 |
| `points[].content` | ≤ 5000 字符 | 展开后的笔记正文 |
| `points[].key` | Boolean | 关键时间点，琥珀色圆点 |

时间轴只在编辑标题 / 时间 / 摘要 / 正文、增删时间点、切换关键节点时写入 props；
展开 / 收起是组件本地状态，不触发自动保存。

计算器 props：

| 字段 | 范围 / 取值 | 说明 |
|---|---|---|
| `expression` | ≤ 200 字符 | 当前输入框中的公式 |
| `history` | 数组，最多 40 项 | 计算历史，最新在前 |
| `history[].id` | ≤ 64 字符 | 记录 id |
| `history[].expression` | ≤ 200 字符 | 公式 |
| `history[].result` | ≤ 40 字符 | 结果文本 |
| `history[].at` | 毫秒时间戳 | 计算时间 |

计算器用递归下降解析器求值，不使用 `eval` / `Function`；支持 `+ - * / ^ %`、括号、
`pi` / `e`、`sqrt` / `abs` / `round` / `floor` / `ceil` / `ln` / `log` / `sin` / `cos` / `tan`
与 `√` 前缀根号。输入时实时预览，按 Enter 或「=」写入历史；表达式在停止输入 500ms
或失焦后写入 props。

## 6. 主题

颜色必须来自 Kiwi 主题令牌（RGB 三元组），不要写死品牌色或浅色底：

```css
.kiwi-pomodoro {
  --plugin-surface: var(--theme-surface, 255 255 255);
  --plugin-border: var(--theme-border, 226 232 240);
  --plugin-accent: var(--theme-accent, 90 85 199);
  --plugin-text: var(--theme-text-strong, 51 65 85);
  background: rgb(var(--plugin-surface) / var(--theme-surface-opacity, 1));
  border-color: rgb(var(--plugin-border));
  color: rgb(var(--plugin-text));
}
```

强调色浅底使用 `rgb(var(--theme-accent) / 0.1~0.16)`；深色主题用
`html[data-kiwi-theme-mode='dark']` 覆盖语义色。不要使用固定的 `--kiwi-50` …
`--kiwi-900` 色阶做底色，也不要在插件内定义全局 `:root` 变量。

## 7. 打包规则

`scripts/package.mjs` 会校验：

- `manifest_version === 1`、`kind === "component"`、`key` 匹配 `^[a-z0-9][a-z0-9-]{1,63}$`
- `version` 为语义化版本，`blocks` 非空且 `type` 不重复
- `pinnable` 若声明必须是布尔值；当前 `pomodoro` / `countdown` / `calculator` 必须为 `true`
- 必需文件存在；入口 ≤ 2 MB，样式 ≤ 512 KB
- zip 内文件位于**根目录**，不嵌套目录
- `themes/<key>/` 按 `kind === "theme"` 校验：`entry` / `blocks` 为空，颜色只允许
  规范令牌，`theme.css` ≤ 512 KB，图片 / 字体单个 ≤ 4 MB、视频 ≤ 48 MB、资源合计 ≤ 60 MB

`zip -X` 不写入额外属性，保证同一份源码可复现出内容一致的包。

## 8. 本地验证

1. `npm run package`，得到 `dist/<key>-<version>.zip`。
2. 在 Kiwi「设置 → 插件与区块」导入；若已安装同 key，确认覆盖安装并保留启用状态。
3. 在编辑器中输入 `/番茄钟` 或 `/倒计时`，检查插入、开始 / 暂停 / 重置、时长调整。
4. 插入 `/计算器`，检查四则 / 括号 / 函数、实时预览、历史点击回填与清空。
5. 运行中刷新页面或切换笔记，确认剩余时间接续而非重置。
6. 从插件卡片图钉菜单、预览弹窗「置顶」、区块工具条或 `Ctrl / ⌘ + K` 各置顶一次，
   确认浮窗可拖动、缩放，重复置顶只聚焦而不重置。
7. 在阅读视图与公开分享页检查按钮隐藏、计时仍按时间戳推进。
8. 覆盖安装回 1.0.0 可验证旧版本兼容性；测试完再装回当前版本。

## 9. 提交约定

- 只改必要的 manifest / 源码 / 文档，不提交 `dist/`。
- 用户可见变更必须更新 `CHANGELOG.md`；行为或兼容性变化同步更新 README。
- 版本发布流程见 [RELEASING.md](RELEASING.md)。

## 10. 主题插件包

主题插件位于 `themes/<key>/`，契约与组件插件不同：`kind: "theme"`，`entry` 与
`blocks` 为空，界面由 `theme.colors`（规范令牌）与可选的 `theme.css` 驱动，不执行
JavaScript。完整规范见 Kiwi 仓库的
[`docs/THEME_SPEC.md`](https://github.com/LsWGG/Kiwi/blob/main/docs/THEME_SPEC.md)。

- `theme.css` 每条规则必须限定在 `html[data-kiwi-theme="<key>"]` 下；
- 背景图 / 预览图 / 字体 / 背景视频放在 `assets/`，视频同时提供 `theme.background.image` 封面；
- 画廊预览图必须截自「欢迎使用 Kiwi」笔记页面（640×400，主题已生效）；
- 打包命令与组件插件相同：`npm run validate` / `npm run package`，产物为
  `dist/<key>-<version>.zip`，在 Kiwi「设置 → 主题 → 导入主题」验收。
