---
name: ojo
description: 连接 OJO 服务完成项目列表查询、工作区同步、本地网站转换预检与适配、原型构建校验、页面状态快照生成、授权发布与远端设计优化协作。当用户需要使用 OJO 优化、美化、改版本地项目，或同步、构建、评审和发布 OJO 原型项目时使用。
metadata:
  display_name: OJO 设计原型助手
  display_description: 支持本地网站转 OJO 原型、项目同步、构建校验、状态快照生成与远端设计优化协作。
  icon: ./assets/icon.png
---

# OJO 设计原型助手

本技能是 OJO CLI 连接器与配套设计工作流的统一入口。所有远端与本地 OJO 操作均通过 `ojo` 命令行工具和受控本地脚本完成；禁止使用浏览器自动化替代登录、Team 设置、对话读取或画布校验。本地 Irise Web 画布预览当前已禁用，请勿执行 `ojo workspace dev` 或返回本地回环画布链接。

## 适用任务与子技能路由

开始处理具体任务前，先读取 [路由索引](references/activation-map.yaml)，再**仅读取当前任务命中的单个子技能**：

| 场景 | 命中子技能 | 入口文档 |
| --- | --- | --- |
| 用 OJO 优化、美化、改版或转换非 OJO 本地网站/应用 | `convert-to-ojo` | [convert-to-ojo](references/convert-to-ojo/SKILL.md) |
| 查询项目、同步远端 workspace、设置 Team、发布原型或发起/查看远端 OJO 对话 | `ojo-workspace` | [ojo-workspace](references/ojo-workspace/SKILL.md) |
| 实现、修改、校验和构建符合 OJO 契约的本地原型工程 | `build-irise-prototype` | [build-irise-prototype](references/build-irise-prototype/SKILL.md) |
| 为已构建原型提取、校验并生成页面状态快照（`blueprint.json`） | `generate-irise-snapshots` | [generate-irise-snapshots](references/generate-irise-snapshots/SKILL.md) |

## 环境与前置校验

1. 在执行依赖 OJO CLI 的业务流程前，先校验已安装 CLI 的版本与能力协议（要求 `@touchine-ai/ojo` 2.x 与 `server.v1`）：
   ```bash
   node scripts/check-ojo-cli.mjs
   ```
   若涉及创建项目、设置 Team 或发布原型，追加 `--import`：
   ```bash
   node scripts/check-ojo-cli.mjs --import
   ```
2. 优先使用检查结果中返回的 `command` 字段作为可执行文件名，并使用 `--json` 参数获取结构化输出。
3. 缺少必填输入（如目标 `projectId`、本地源项目路径或是否需要上传/修改的授权）时，先向用户明确追问，不猜测项目 ID 或替用户编造设计变更。

## 核心业务命令、参数与示例

| 用途 | 命令示例 | 必要输入与说明 |
| --- | --- | --- |
| 检查版本与帮助 | `ojo --version` / `ojo --help` | 无副作用，用于核对安装与参数用法 |
| 查询服务代际与协议能力 | `ojo capabilities --json` | 核对 `generation=next`、`serviceApi=server.v1` |
| 查询账号项目列表 | `ojo project list --page-size 20 --json` | 需已登录；可用于定位 `project_id` |
| 创建空项目 | `ojo project create --name "项目名称" --json` | 需用户明确授权新建目标；保存返回的 `projectId` |
| 查询/设置项目 Team | `ojo project team list --json` / `ojo project team get <projectId> --json` / `ojo project team set <projectId> --name "原型设计团队" --sync-skills --json` | 新项目默认使用「原型设计团队」并执行 `--sync-skills` 回读核验 |
| 同步远端工作区 | `ojo workspace sync <projectIdOrUrl> --path <localParentDir> --json` | 仅做只读下载，输出到独立目录，不覆盖本地源码 |
| 校验/构建/发布原型 | `ojo prototype validate <workspacePath> --json` / `ojo prototype build <workspacePath> --json` / `ojo prototype publish <workspacePath> --project-id <projectId> --json` | 校验、构建与发布前须核对工程自身脚本与门禁 |
| 发起/查询/读取远端对话 | `ojo chat --project-id <projectId> --message "<msg>" --json` / `ojo query --project-id <projectId> --json` / `ojo chat history --project-id <projectId> --json` | 注意 `ojo chat history` 的所有参数必须写在 `history` 之后；仅在用户明确要求新建会话项目时才省略 `--project-id` |
| 获取原型预览图 | `ojo screen --project-id <projectId> --json` | 需已登录且项目具备可截图结果 |
| 账号授权与退出 | `ojo auth login` / `ojo auth status --json` / `ojo auth logout` | 由豆包连接器授权流程或终端浏览器流程完成 |

## 标准输出、标准错误与退出码

- **退出码 `0`**：命令执行成功。带 `--json` 时，`stdout` 输出单行合法 JSON；不带 `--json` 时输出人类可读文本或表格。
- **退出码非 `0`（通常为 `1`）**：命令执行失败。`stderr` 输出 JSON 错误信封（包含 `error.code`、`error.message`、`error.source` 等字段）；部分参数错误由 CLI 框架直接向 `stderr` 打印 `error: ...` 文本。
- **鉴权状态判定**：使用 `ojo auth status --json` 检查当前会话；已登录时退出码为 `0` 且 `stdout` 包含 `"logged_in":true`，未登录或会话过期时退出码为 `0` 且 `stdout` 返回 `"logged_in":false`（含 `reason: "no_credentials"` 或 `"session_expired"`）；网络或服务端检查异常时退出码为 `1`。

## 异常处理边界

1. **未安装或不兼容**：提示通过 `npm install -g @touchine-ai/ojo@latest --registry=https://registry.npmjs.org` 安装或升级到最新 `2.x` 正式版，要求 Node.js 20+。
2. **未授权（`AUTH_REQUIRED`）**：
   - 明确向用户说明需要完成 OJO 账号登录，**不得将未授权误报为“工具未上线”或“能力不可用”**。
   - 引导用户在豆包插件详情页点击连接完成授权，或在受支持的本机环境执行 `ojo auth login`，在打开的系统默认浏览器中完成登录回调后重试原操作一次。
   - **安全红线：严禁在对话中向用户索要 AccessKey、Access Token、Cookie 或账号密码，也不得将真实凭据写入文件或日志。**
3. **无网络或请求超时**：
   - 转换预检（只读分析）、本地原型构建与 `node scripts/build-local-snapshots.mjs` 快照校验可离线执行。
   - 远端操作失败时提示检查与 `https://ojo.art` 的网络连通性并保留已生成的本地产物。
   - 对结果不确定的 `ojo chat` 发送请求，先运行 `ojo query --project-id <projectId> --json` 核对最新运行状态，不要盲目重复发送消息。
4. **命令执行失败**：如实返回脱敏后的错误码、退出码和失败阶段，不编造输出或成功状态。

## 风险确认与禁止事项

- 创建新项目、修改项目 Team、发布原型到远端项目以及向远端 OJO 发起实质修改前，必须确认对应操作已获用户明确授权。
- 禁止调用 `ojo workspace dev`、请求内部前端源码仓库、启动本地画布服务，或使用浏览器自动化代替 CLI 操作。
