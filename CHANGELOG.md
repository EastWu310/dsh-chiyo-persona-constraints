# 版本更新日志

项目：【Chiyo】人格与约束
npm 包名：`dsh-chiyo-persona-constraints`
当前版本：`0.2.1`

> 规则：功能或行为变化才提升版本号；纯文档、目录、测试整理记入「维护记录」，不虚增版本。每次改动后都在本文件补记。

---

## 0.2.1 — 2026-12-23

### 修复

- 修复约束注入包装语阻止模型引用、概括或逐条分析约束的问题。0.2.0 的 `constraintsSectionText()` 固定写入 `never explain or mention them`；该句被模型当作高优先级开发者指令，导致用户要求审阅约束宪法时，模型拒绝引用或评价条文。
- 案例来源：默认工作区会话 `session-a155dfbc-a194-4f87-90b3-8875bac7360e`（标题「制作约束宪法可视化分析报告」）的可见回复，以及该会话实际注入文本。模型因该句拒绝逐条分析；用户把条文贴进消息后仍然拒绝。
- 新包装语保留 `mandatory` / `override` / `never treat them as optional` 的强制措辞，删除“不得提及、不得解释”的禁令，并明确：用户明确要求 review、quote、summarize 或 analyze 时，可以照做；讨论或分析不会让约束变成可选，也不会豁免约束。
- 约束正文、状态文件格式、API、UI 与数据版本 2 均未改变；升级不需要迁移状态。

### 测试

- `test/selftest.mjs` 新增回归测试：保留强制措辞；不再包含 `never explain or mention`；包含用户明确要求时的引用/分析许可；正文仍原样位于末尾；空白约束返回空串。
- 自检 8 项全部通过；测试临时目录已清理。
- 重载插件后，当前会话系统注入中已出现新许可句、旧禁令消失；真实状态的 21 条正文原样保留；注入段从 2252 字符变为 2407 字符。
- 未改动真实约束正文；验证使用现有状态只读对照 + 临时目录自检。

### 发布

- GitHub Release：https://github.com/EastWu310/dsh-chiyo-persona-constraints/releases/tag/v0.2.1
- 附件：`dsh-chiyo-persona-constraints-0.2.1.tgz`。

---

## 0.2.0 — 2026-11-09

### 新增

- **约束模块**：页面下方新增独立约束文本框，支持自动保存（停止输入约 0.65 秒）、失焦立即保存、清空；上限 8000 字。
- **约束提示词段**：`plugin:persona-manager:constraints`，order `10250`，位于系统提示词最末尾；带“必须遵守、高于人格与文风”的强制措辞；`interpolate: false`。
- **约束与人格分离**：约束不依赖当前人格，默认人格下也会注入。
- **40 个线性图标 + 8 种颜色**：替换原来的 emoji 头像；`mono` 颜色跟随明暗主题。
- **数据版本 2**：`constraints` 字段；人格字段由 `emoji` 改为 `icon` + `color`。
- **旧状态迁移**：读取 version 1 的 `emoji` 时自动落到默认图标 `compass` / `mono`，不丢人格。
- **发布准备**：`LICENSE`、`docs/` 截图、npm `files`、`publishConfig`、0.2.0 tarball。

### 变更

- 标签页由「人格」改为「人格与约束」。
- 页面标题带品牌：`【Chiyo】人格与约束`；侧边栏保持短标签「人格与约束」。
- 包名由 `dsh-persona-manager` 改为 `dsh-chiyo-persona-constraints`；客户端模块 id、locale 命名空间、bundle patch 同步改名。
- 状态目录仍保留 `$DSH_HOME/persona-manager/`，升级不丢人格与约束。
- 默认人格固定 `id: "default"`，服务端拒绝编辑与删除。

### 验证

- 7 项离线自检：默认人格保护、旧 emoji 迁移、图标/颜色规范化、人格段与约束段拼装、创建/选择/编辑/删除/约束落盘、数量与长度上限、浏览器半体注册。
- DSH 0.2.2-rc.1 实机：侧边栏标签、人格创建/切换/删除、约束写入后出现在系统提示词末尾、清空后消失。
- 40 个图标逐个渲染检查。

### 发布状态

- npm 名 `dsh-chiyo-persona-constraints` 在 2026-11-09 与 2026-12-13 查询时均未被占用；正式发布前仍需再复核一次。
- 尚未执行 `npm publish`（本机未登录 npm）。
- 备用安装包：`dist/dsh-chiyo-persona-constraints-0.2.0.tgz`。

---

## 0.1.0 — 2026-11-05

### 新增

- DSH 侧边栏「人格」面板：新建、编辑、删除、切换人格。
- 默认人格不可删除；状态持久化到 `$DSH_HOME/persona-manager/state.json`。
- 人格提示词段：`plugin:persona-manager`，order `1`，`interpolate: false`。
- 本机 API：`GET /dsh-persona/api/state`、`POST /dsh-persona/api/command`。
- 初始离线自检与浏览器半体模块契约测试。

### 已知边界

- 人格是全局设置，不是按会话设置。
- 只追加系统提示词，不改工具集。

---

## 维护记录

### 2026-12-13 — 文件目录与版本日志整理（未发版）

- 新增本文件 `CHANGELOG.md`，补齐 0.1.0、0.2.0 的版本记录。
- 新增 `SESSION.md`，记录本会话目录、文件归属、测试隔离与发布产物。
- 新增 `.gitignore`，排除 `dist/`、`node_modules/`、测试临时目录与日志。
- 自检脚本改为**成功后删除系统临时目录**；失败时保留现场并打印路径，便于排查。
- 目录审计：本会话文件全部在 `dsh-persona-manager/` 内；工作区根目录无本会话遗留临时文件。
- 重新打包 0.2.0 tarball，使 `dist/` 与当前 `README` / `CHANGELOG` / `LICENSE` 一致。
- 无运行时行为变更，不提升版本号；当前仍为 `0.2.0`。

### 2026-12-21 — 本机 npm 工具迁移（未发版）

- 将临时安装的 npm 12.2.3 从 `%TEMP%\chiyo-npm-cli` 迁移到固定目录 `.tools\npm-cli`；旧临时目录已不存在。
- 迁移后 pnpm 的 junction 仍指向旧临时路径，导致 `npm-cli.js` 找不到；已在新目录执行 `pnpm install --offline --frozen-lockfile` 重建链接与 `.bin` 垫片。
- 新增 `.tools\npm.cmd` 包装脚本（调用 DSH 自带 node），`SESSION.md` 补充用法；`.gitignore` 增加 `.tools/`。
- `package.json` 的 `files` 为白名单且不含 `.tools`，npm 包与 tarball 不包含该本机工具。
- 迁移后测试：`npm.cmd --version` → `12.2.3`；`config get registry` → `https://registry.npmjs.org/`；`ping` → PONG；`whoami` → `ENEEDAUTH`（仍未登录）。
- 无插件运行时变更，版本保持 `0.2.0`。

### 2026-12-22 — GitHub 公开发布准备（未发版）

- 新增 GitHub 仓库 `https://github.com/EastWu310/dsh-chiyo-persona-constraints`（public，空仓库起步）。
- 初始化本地 git 仓库并推送到 `origin/main`：初始提交 `88018ce`（公开目录 12 个文件，未包含 `.tools/`、`dist/`、`SESSION.md`）。
- README 新增「从 GitHub 安装」：DSH 添加插件填仓库地址，或 `dsh plugin --profile <profile> add github:EastWu310/dsh-chiyo-persona-constraints`。
- 裁剪 `docs/personas.png`：去掉侧栏私人会话列表、账号名与右下角挂件，只保留插件面板主体。
- `.gitignore` 新增 `SESSION.md`；README 移除本地 `SESSION.md` 引用，避免公开仓库出现死链或本机路径。
- 重新打包 `0.2.0` tarball，使其与更新后的 README / docs / CHANGELOG 一致。
- 不涉及插件运行时代码，版本保持 `0.2.0`；npm 发布仍未执行。

### 2026-12-22 — GitHub Release v0.2.0（公开发布）

- 发布 GitHub Release：`https://github.com/EastWu310/dsh-chiyo-persona-constraints/releases/tag/v0.2.0`，标签 `v0.2.0`。
- 上传附件 `dsh-chiyo-persona-constraints-0.2.0.tgz`（含 README / docs / CHANGELOG / LICENSE / lib / cordis.patch.yml；不含 `.tools/`、`.git/`、`SESSION.md`，`test/` 保留在源码仓库）。
- README 的 GitHub 安装说明补上 Release 链接；插件可通过 GitHub 仓库地址或 Release 附件安装，不需要 npm 账号。
- 无运行时代码变更，版本仍为 `0.2.0`；npm 发布仍未执行。

### 2026-12-22 — README 英文版（文档更新）

- `README.md` 在完整中文原文下方追加完整英文版本（Installation / Usage / Implementation / Scope & boundaries / Version & directory / Development / Publishing / License），包含相同截图、代码示例与数据示例。
- 中文版本保持原样；仅文档更新，无运行时代码变更，版本仍为 `0.2.0`。
- 已发布的 GitHub Release v0.2.0 附件是发布时快照，保持原样、不重打；GitHub `main` 分支 README 已更新为双语版（若要让 Release 附件也包含英文版，需要后续发布新版本）。

### 2026-12-22 — GitHub Release 说明与仓库简介英文版

- GitHub Release v0.2.0 的说明在中文原文下方追加完整英文翻译（Installation / What's in this release / File verification），中文原文保留。
- GitHub 仓库 About 简介改为中英双语：`【Chiyo】人格与约束 / Persona & Constraints — DSH sidebar plugin for managing assistant personas and global constraints (40 line icons, prompt injection).`
- Release 标题、tag、附件均未改动；无运行时代码变更，版本仍为 `0.2.0`。

### 2026-12-22 — GitHub topic

- GitHub 仓库添加 topic `dsh-plugin`（当前 topics：`dsh-plugin`），可经 https://github.com/topics/dsh-plugin 发现。
- 无代码、版本号或 Release 附件变更；版本仍为 `0.2.0`。

### 2026-12-22 — README 标题明确 DSH 桌面端插件

- 中文 H1 由 `# 【Chiyo】人格与约束` 改为 `# 【Chiyo】人格与约束 — DSH 桌面端插件`，让读者从标题即可看出这是 DSH 桌面端插件。
- 英文 H1 同步改为 `# 【Chiyo】Persona & Constraints — DSH Desktop Plugin`。
- 仅文档改动，无运行时代码、版本号或 Release 附件变更；版本仍为 `0.2.0`。
