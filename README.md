# 【Chiyo】人格与约束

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

也可以下载 [GitHub Release v0.2.0](https://github.com/EastWu310/dsh-chiyo-persona-constraints/releases/tag/v0.2.0) 里的 `dsh-chiyo-persona-constraints-0.2.0.tgz`，解压后在「添加插件」里填解压后的本地目录绝对路径。仓库是公开的，不需要 npm 账号。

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

- 当前版本：`0.2.0`；完整历次改动见 [CHANGELOG.md](CHANGELOG.md)。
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
