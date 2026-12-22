# 【Chiyo】人格与约束 — DSH 桌面端插件

【Chiyo】人格与约束（npm：`dsh-chiyo-persona-constraints`）在 DSH 桌面端侧边栏新增 **人格与约束** 标签：管理助手人格，并写下一段对所有后续发言强制生效的硬性约束。默认人格来自 DSH 本身，不可删除。

侧边栏标签保持「人格与约束」，页面标题和包名带 Chiyo 品牌，避免挤占侧栏宽度。

- 人格 = 名称 + 线性图标 + 图标颜色 + 一句话 + 人格提示词。
- 约束 = 一段独立文本，写在系统提示词的最末尾，措辞上明确高于人格与文风。
- 两者都从**下一条消息**开始生效，不需要重启会话或切换模式。
- 状态只存在本机：`$DSH_HOME/persona-manager/state.json`。

![人格与约束面板](docs/personas.png)

![40 个线性图标](docs/icons.png)

## 安装

### 从 GitHub 安装

在 DSH 的 **插件 → 添加插件** 里填 GitHub 仓库地址：

```text
https://github.com/EastWu310/dsh-chiyo-persona-constraints
```

或使用命令行：

```bash
dsh plugin --profile <profile> add github:EastWu310/dsh-chiyo-persona-constraints
```

也可以下载 [GitHub Release v0.2.1](https://github.com/EastWu310/dsh-chiyo-persona-constraints/releases/tag/v0.2.1) 里的 `dsh-chiyo-persona-constraints-0.2.1.tgz`，解压后在「添加插件」里填解压后的本地目录绝对路径。仓库是公开的，不需要 npm 账号。

### 从 npm 安装

发布后，桌面端用应用自己的插件管理器：

```text
plugin_manager(action: "install_bundle", target: "dsh-chiyo-persona-constraints")
```

非桌面 profile 也可以用 CLI：

```bash
dsh plugin --profile <profile> add dsh-chiyo-persona-constraints
```

首次安装返回 `application: "applied"`（热加载，立即生效）；如果返回 `restart-required`，重启一次 DSH 桌面端即可。

桌面版**不能**用 `dsh plugin --profile desktop`（桌面 profile 由 Electron 应用独占管理）。

### 本地开发安装

```text
plugin_manager(action: "install_bundle", target: "<本目录绝对路径>")
```

卸载：

```text
plugin_manager(action: "remove_bundle", target: "dsh-chiyo-persona-constraints")
```

## 使用

1. 侧边栏点 **人格与约束**。
2. **新建人格** → 选图标与颜色，填名称、一句话、人格提示词 → **创建并启用**。
3. 卡片上的 **使用** 切换人格；**编辑** 改内容；**删除** 移除（需要确认）。
4. 想恢复默认表现时，选中 **默认人格**。
5. 在下方 **约束** 文本框里写规则：停止输入约 0.6 秒后自动保存，失焦立即保存；`清空` 会立即保存空约束。

### 约束怎么写

约束与人格相互独立：人格决定「它是谁」，约束决定「无论如何不能做什么」。写短、写具体、可检查：

```text
- 每次回答先给结论，再给理由。
- 不要使用感叹号。
- 不讨论与当前任务无关的话题。
- 不确定时直接说「不知道」，不要编造。
```

约束排在系统提示词的最末尾（order `10250`，在部署级 persona 后缀 `10200` 之后），并带有明确的优先级说明：与人格、文风或其它指令冲突时，以约束为准。

注入时允许模型在用户明确要求下讨论这些约束：可以引用、总结或逐条分析；这种讨论不会使约束失效，也不会豁免约束。

> 说明：这是提示词层面能做到的最强约束，不是代码层的硬拦截。模型仍可能偶发不遵守；需要绝对保证的行为（例如禁止调用某个工具）应通过权限或工具层限制实现。

### 人格提示词怎么写

人格提示词会被原样拼进系统提示词，前面加一小段「保持这个身份」的框架。写得越具体，表现越稳定：

```text
你是井原千织，一位嘴硬心软的服装鉴定师。
你说话很短，常用反问；对熟人会毒舌，但从不真的伤人。
你在意布料、剪裁和旧衣服背后的故事。
你从不主动提自己是 AI，也不解释「人格设定」。
```

## 实现

| 半体 | 文件 | 职责 |
|---|---|---|
| 宿主 | `lib/index.js` | 注册人格段与约束段、`/dsh-persona/api/*` 路由 |
| 宿主 | `lib/state.js` | 纯状态层：校验、默认人格、约束、原子写入、提示词拼装 |
| 浏览器 | `lib/client.js` | `main` 面板 + `sidebar.panellist` 行 + 图标库 + 全部 UI |

### 提示词注入

宿主注册两个全局段，都是动态读取，改完下一步即生效：

```js
// 人格：紧跟部署级 persona 前缀（order 0）
ctx.systemPrompt.section({
  name: 'plugin:persona-manager',
  order: 1,
  text: () => store.promptText(),
  interpolate: false,
});

// 约束：系统提示词最后一块（部署级后缀 10200 之后）
ctx.systemPrompt.section({
  name: 'plugin:persona-manager:constraints',
  order: 10250,
  text: () => store.constraintsText(),
  interpolate: false,
});
```

两个段都设了 `interpolate: false`：人格与约束是用户自由文本，不能当作 `{{变量}}` 模板渲染。

默认人格的人格段为空，空约束的约束段也为空；空段会被提示词渲染器丢弃，等于完全不介入。

> 不用 `deployment:persona-prefix` 这个名字：它归部署层（`dsh-system-prompt`）所有，第三方全局注册会撞名报错。

### 本机 API

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/dsh-persona/api/state` | 读取人格列表、当前选中、约束与元信息 |
| POST | `/dsh-persona/api/command` | `create` / `update` / `delete` / `select` / `constraints` |

写操作要求 `Content-Type: application/json`，并拒绝跨站 `Origin`（同源请求与无 Origin 的本机脚本放行）。响应一律 `no-store`，不设 CORS 头。

### 数据

```json
{
  "version": 2,
  "selectedId": "p-...",
  "constraints": "- 每次回答先给结论。",
  "personas": [
    {
      "id": "default",
      "name": "默认人格",
      "tagline": "...",
      "prompt": "",
      "icon": "compass",
      "color": "mono",
      "builtin": true
    },
    {
      "id": "p-...",
      "name": "千织",
      "tagline": "...",
      "prompt": "...",
      "icon": "heart",
      "color": "pink",
      "builtin": false
    }
  ]
}
```

- 默认人格固定 `id: "default"`，服务端拒绝编辑与删除，客户端也不显示这两个按钮。
- 旧版（version 1）的 `emoji` 字段会在读入时被忽略，自动换成默认图标 `compass` + `mono`，不会丢人格。
- 写文件用「临时文件 + rename」，避免半截 JSON。
- 读入时丢弃坏条目；默认人格缺失会自动补回；约束超长会被截断到 8000 字。
- 包名从 `dsh-persona-manager` 换成 `dsh-chiyo-persona-constraints` 后，数据目录仍保留 `$DSH_HOME/persona-manager/`，升级不会丢人格或约束。

### 图标库

`lib/client.js` 内置 40 个 24×24 线性图标（`compass` / `sparkles` / `folder` / `coins` / `book` / `graduation` / `pencil` / `code` / `terminal` / `music` / `cupcake` / `plane` / `palette` / `stethoscope` / `gear` / `lotus` / `briefcase` / `chart` / `flask` / `dumbbell` / `clipboard` / `scales` / `globe` / `wrench` / `paw` / `contrast` / `heart` / `gift` / `camera` / `lightbulb` / `rocket` / `coffee` / `map` / `shield` / `key` / `lock` / `magnifier` / `clock` / `moon` / `headphones`），全部用 `currentColor` 描边；颜色取自 8 个色板（`mono` 跟随明暗主题）。新增图标只需在 `ICONS` 表里加一条路径列表。

## 边界

- **是全局人格与全局约束，不是按会话设置**：切换后所有会话（包括子代理）都用同一套。按会话人格需要 agent 作用域，插件拿不到每个会话的独立 UI 入口。
- **不是「模式」（preset）**：人格与约束只追加系统提示词，不改工具集；侧边栏的「标准模式」选择器里不会出现这些条目。
- **约束是提示词级强制**：见上文说明；需要代码级硬拦截时请用权限/工具层。
- **不做头像图片 / 声音 / 气泡**：这些属于会话渲染层，不在本插件范围内。
- **远程访问**：同源写入是允许的（拿到 DSH Web 会话的人本来就能操作 agent）；跨站页面会被 `Origin` 检查挡掉。

## 版本与目录

- 当前版本：`0.2.1`；完整历次改动见 [CHANGELOG.md](CHANGELOG.md)。
- `lib/`：宿主与客户端代码；`docs/`：截图；`test/`：离线自检；`dist/`：本地发布 tarball（不进入 npm 包）。
- 测试使用系统临时目录，不触碰真实状态数据。

## 开发

无构建步骤 —— `lib/client.js` 是可直接装载的 classic script，只 `require('react')`。

```powershell
# 离线自检（状态层、迁移、约束、提示词拼装 + 浏览器半体模块契约）
$env:ELECTRON_RUN_AS_NODE=1
& "<DeepSeek Harness 安装目录>\DeepSeek Harness.exe" test\selftest.mjs
```

改完 `lib/client.js` 后客户端会热重载；改完宿主 `lib/index.js` / `lib/state.js` 后，在插件管理器里把本 bundle 停用再启用一次（`plugin_manager` 的 `set_bundle`），宿主会以新代码重新加载，不必重启整个应用。

## 发布（维护者）

```bash
npm login
npm pack --dry-run
npm publish --access public
```

发布前确认 `package.json` 的 `name` 是 `dsh-chiyo-persona-constraints`、`files` 包含 `lib` / `docs` / `cordis.patch.yml`，并跑一遍自检。npm 上 `dsh-persona-manager` 已被占位包占用，不要用旧名发布。

## 许可

MIT © 2026 dsh-chiyo-persona-constraints contributors。

---

# 【Chiyo】Persona & Constraints — DSH Desktop Plugin

> English version — the complete Chinese README is above. The screenshots show the Chinese interface; UI labels are translated in parentheses where helpful.

【Chiyo】Persona & Constraints (npm: `dsh-chiyo-persona-constraints`) adds a **Persona & Constraints**（人格与约束）tab to the DSH desktop sidebar. It lets you manage assistant personas and define a block of hard constraints that applies to all subsequent messages. The default persona comes from DSH itself and cannot be deleted.

The sidebar label stays "Persona & Constraints"; the page title and package name carry the Chiyo brand while keeping the narrow sidebar uncluttered.

- Persona = name + line icon + icon color + one-line tagline + persona prompt.
- Constraints = a separate block of text appended at the very end of the system prompt, explicitly framed as taking precedence over persona and writing style.
- Both take effect starting with the **next message**; there is no need to restart the session or switch modes.
- State is stored locally only: `$DSH_HOME/persona-manager/state.json`.

![Persona & Constraints panel](docs/personas.png)

![40 line icons](docs/icons.png)

## Installation

### Install from GitHub

In DSH, open **Plugins → Add plugin** and enter the GitHub repository URL:

```text
https://github.com/EastWu310/dsh-chiyo-persona-constraints
```

Or use the command line:

```bash
dsh plugin --profile <profile> add github:EastWu310/dsh-chiyo-persona-constraints
```

You can also download `dsh-chiyo-persona-constraints-0.2.1.tgz` from [GitHub Release v0.2.1](https://github.com/EastWu310/dsh-chiyo-persona-constraints/releases/tag/v0.2.1), extract it, and enter the absolute path of the extracted directory in **Add plugin**. The repository is public and no npm account is required.

### Install from npm

After publication, use the desktop app's own plugin manager:

```text
plugin_manager(action: "install_bundle", target: "dsh-chiyo-persona-constraints")
```

For non-desktop profiles you can also use the CLI:

```bash
dsh plugin --profile <profile> add dsh-chiyo-persona-constraints
```

The first install returns `application: "applied"` (hot-loaded, effective immediately). If it returns `restart-required`, restart the DSH desktop app once.

The desktop version **cannot** use `dsh plugin --profile desktop` (the desktop profile is managed exclusively by the Electron app).

### Local development install

```text
plugin_manager(action: "install_bundle", target: "<absolute path to this directory>")
```

To uninstall:

```text
plugin_manager(action: "remove_bundle", target: "dsh-chiyo-persona-constraints")
```

## Usage

1. Click **Persona & Constraints**（人格与约束）in the sidebar.
2. Click **New Persona**（新建人格）→ choose an icon and color, fill in the name, tagline, and persona prompt → **Create and enable**（创建并启用）.
3. On a card, **Use**（使用）switches personas; **Edit**（编辑）changes the content; **Delete**（删除）removes it (confirmation required).
4. To return to the default behavior, select **Default Persona**（默认人格）.
5. Write rules in the **Constraints**（约束）text box below. Saving happens automatically about 0.6 seconds after you stop typing and immediately on blur; **Clear**（清空）immediately saves an empty constraint.

### How to write constraints

Constraints and personas are independent: the persona decides "who it is", while constraints decide "what it must never do". Keep them short, specific, and checkable:

```text
- State the conclusion first, then the reasoning.
- Do not use exclamation marks.
- Do not discuss topics unrelated to the current task.
- If you are not sure, say "I don't know" instead of making things up.
```

Constraints are placed at the very end of the system prompt (order `10250`, after the deployment-level persona suffix `10200`), with an explicit precedence statement: if they conflict with the persona, writing style, or other instructions, the constraints take precedence.

The injection allows meta-discussion: when the user explicitly asks, the model may review, quote, summarize, or analyze the constraints; doing so does not waive them.

> Note: This is the strongest constraint possible at the prompt level, not a hard code-level block. The model may still occasionally fail to comply; behavior that must be absolutely guaranteed (for example, forbidding a particular tool) should be enforced through the permissions or tool layer.

### How to write persona prompts

The persona prompt is inserted verbatim into the system prompt, preceded by a short "stay in this identity" frame. The more specific it is, the more stable the behavior:

```text
You are Chiori Ihara, a clothing appraiser with a sharp tongue and a soft heart.
You speak in short sentences and often answer with a question; you can be blunt with people you know, but never actually cruel.
You care about fabric, tailoring, and the stories behind old clothes.
You never bring up being an AI, and never explain your "persona settings".
```

## Implementation

| Half | File | Responsibility |
|---|---|---|
| Host | `lib/index.js` | Registers the persona and constraint sections and the `/dsh-persona/api/*` routes |
| Host | `lib/state.js` | Pure state layer: validation, default persona, constraints, atomic writes, prompt assembly |
| Browser | `lib/client.js` | `main` panel + `sidebar.panellist` row + icon library + all UI |

### Prompt injection

The host registers two global sections, both read dynamically so changes take effect on the next step:

```js
// Persona: immediately after the deployment-level persona prefix (order 0)
ctx.systemPrompt.section({
  name: 'plugin:persona-manager',
  order: 1,
  text: () => store.promptText(),
  interpolate: false,
});

// Constraints: the last block of the system prompt (after the deployment-level suffix 10200)
ctx.systemPrompt.section({
  name: 'plugin:persona-manager:constraints',
  order: 10250,
  text: () => store.constraintsText(),
  interpolate: false,
});
```

Both sections set `interpolate: false`: personas and constraints are free-form user text and must not be rendered as `{{variable}}` templates.

The default persona's persona section is empty, and an empty constraint produces an empty constraint section. Empty sections are dropped by the prompt renderer, so the plugin does not intervene at all.

> Do not use the name `deployment:persona-prefix`: it belongs to the deployment layer (`dsh-system-prompt`), and a third-party global registration would collide with it and throw an error.

### Local API

| Method | Path | Description |
|---|---|---|
| GET | `/dsh-persona/api/state` | Read the persona list, current selection, constraints, and metadata |
| POST | `/dsh-persona/api/command` | `create` / `update` / `delete` / `select` / `constraints` |

Write operations require `Content-Type: application/json` and reject cross-site `Origin` headers (same-origin requests and local scripts without an Origin are allowed). Responses are always `no-store`, with no CORS headers.

### Data

```json
{
  "version": 2,
  "selectedId": "p-...",
  "constraints": "- 每次回答先给结论。",
  "personas": [
    {
      "id": "default",
      "name": "默认人格",
      "tagline": "...",
      "prompt": "",
      "icon": "compass",
      "color": "mono",
      "builtin": true
    },
    {
      "id": "p-...",
      "name": "千织",
      "tagline": "...",
      "prompt": "...",
      "icon": "heart",
      "color": "pink",
      "builtin": false
    }
  ]
}
```

- The default persona has the fixed `id: "default"`. The server rejects edits and deletion, and the client does not show those two buttons for it.
- The legacy (version 1) `emoji` field is ignored when read and automatically replaced with the default icon `compass` + `mono`, without losing the persona.
- Writes use "temporary file + rename" to avoid half-written JSON.
- Invalid entries are dropped on read; a missing default persona is restored automatically; overlong constraints are truncated to 8,000 characters.
- After the package name changed from `dsh-persona-manager` to `dsh-chiyo-persona-constraints`, the data directory remains `$DSH_HOME/persona-manager/`, so upgrades do not lose personas or constraints.

### Icon library

`lib/client.js` includes 40 24×24 line icons (`compass` / `sparkles` / `folder` / `coins` / `book` / `graduation` / `pencil` / `code` / `terminal` / `music` / `cupcake` / `plane` / `palette` / `stethoscope` / `gear` / `lotus` / `briefcase` / `chart` / `flask` / `dumbbell` / `clipboard` / `scales` / `globe` / `wrench` / `paw` / `contrast` / `heart` / `gift` / `camera` / `lightbulb` / `rocket` / `coffee` / `map` / `shield` / `key` / `lock` / `magnifier` / `clock` / `moon` / `headphones`). All are stroked with `currentColor`; colors come from 8 palettes (`mono` follows the light/dark theme). To add an icon, just add a path list to the `ICONS` table.

## Scope & boundaries

- **Global persona and global constraints, not per-session settings**: switching applies the same set to all sessions (including subagents). Per-session personas would require agent scope; the plugin cannot obtain a separate UI entry for each session.
- **Not "presets"**: personas and constraints only append to the system prompt and do not change the toolset; they do not appear in the sidebar's "Standard mode" selector.
- **Constraints are prompt-level enforcement**: see above; use the permissions or tool layer when you need hard code-level blocking.
- **No avatar images / voice / bubbles**: these belong to the session rendering layer and are outside this plugin's scope.
- **Remote access**: same-origin writes are allowed (anyone with the DSH Web session can already operate the agent); cross-site pages are blocked by the `Origin` check.

## Version & directory

- Current version: `0.2.1`; see [CHANGELOG.md](CHANGELOG.md) for the complete version history.
- `lib/`: host and client code; `docs/`: screenshots; `test/`: offline self-tests; `dist/`: local release tarball (not included in the npm package).
- Tests use the system temporary directory and never touch real state data.

## Development

No build step — `lib/client.js` is a classic script that can be loaded directly and only requires `react`.

```powershell
# Offline self-tests (state layer, migration, constraints, prompt assembly + browser module contract)
$env:ELECTRON_RUN_AS_NODE=1
& "<DeepSeek Harness installation directory>\DeepSeek Harness.exe" test\selftest.mjs
```

After editing `lib/client.js`, the client hot-reloads. After editing the host files `lib/index.js` / `lib/state.js`, disable and re-enable this bundle once in the plugin manager (`plugin_manager`'s `set_bundle`); the host reloads with the new code, with no need to restart the whole app.

## Publishing (maintainers)

```bash
npm login
npm pack --dry-run
npm publish --access public
```

Before publishing, confirm that `package.json`'s `name` is `dsh-chiyo-persona-constraints`, that `files` includes `lib` / `docs` / `cordis.patch.yml`, and run the self-tests once. The npm name `dsh-persona-manager` is occupied by a placeholder package; do not publish under the old name.

## License

MIT © 2026 dsh-chiyo-persona-constraints contributors.
