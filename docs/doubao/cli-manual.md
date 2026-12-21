# OJO CLI 使用说明（豆包工作 Plugin 接入文档）

> 适用包名：`@touchine-ai/ojo`  
> 当前 npm 正式版：`2.0.7`（已包含 `ojo auth status` 与浏览器拉起失败降级容错，见 [PR #84](https://github.com/irise-studio/irise-extension/pull/84) / [PR #85](https://github.com/irise-studio/irise-extension/pull/85)）  
> 源码仓库：`https://github.com/irise-studio/irise-extension`（目录 `apps/cli`）  
> 插件仓库：`https://github.com/irise-studio/ojo-plugin`  
> 签名与完整性核查：[cli-signature-evidence.md](cli-signature-evidence.md)（纯 JavaScript npm 包，`原生签名不适用`）

---

## 一、运行环境与支持平台

| 项目 | 要求 / 说明 |
| --- | --- |
| Node.js 运行时 | **Node.js >= 20**（单文件 ESM 入口 `dist/index.js`，无需编译原生扩展） |
| 支持操作系统 | macOS（ARM64 / x86_64）、Linux（AMD64 / ARM64）、Windows（AMD64） |
| 安装来源 | npm 官方仓库 `https://registry.npmjs.org` |
| 产物形态 | 纯 JavaScript npm 包（含 4 个 `sql.js` WebAssembly 字节码与 POSIX shell 辅助脚本 `open/xdg-open`；无 Mach-O / ELF / PE32 原生二进制） |
| 隐私政策 | `https://ojo.art/privacy-policy/` |

---

## 二、安装、升级与版本核验

```bash
# 安装或升级到最新正式版
npm install -g @touchine-ai/ojo@latest --registry=https://registry.npmjs.org

# 核验安装版本与 CLI 帮助
ojo --version
ojo --help

# 核验服务代际与自动化协议能力（要求 generation=next、serviceApi=server.v1）
ojo capabilities --json
```

> 说明：仅在无参数或单独执行 `-h` / `--help` / `help` 时触发轻量更新检查（1.5 s 超时），传入 `--json`、`-V`、`--version` 或任何业务子命令时**不**联网检查更新。

---

## 三、鉴权与授权流程

### 3.1 登录方式

| 命令 | 适用场景 | 行为说明 |
| --- | --- | --- |
| `ojo auth login`（默认 `--mode web`） | 桌面端 / 豆包连接器默认流程 | 在本机监听回环地址 `127.0.0.1`（端口范围 `38473`–`38492`），打印完整 HTTPS 登录链接并拉起系统默认浏览器完成登录回调；支持 **Google**、**GitHub** 与 **邮箱验证码** 三种开放注册/登录方式。 |
| `ojo auth login --no-open` | 受限浏览器或手动打开场景 | 不自动拉起浏览器，仅输出完整 HTTPS 登录链接并保持本机回环监听等待回调。 |
| `ojo auth login --mode device` | 无头 / 远程终端（无浏览器） | 申请设备码并输出验证链接与 `userCode`，按服务端返回间隔轮询至 `approved` / `denied` / `expired` / `consumed`。 |
| `ojo auth login --mode access-key` | 仅限受控 CI/终端 | **豆包对话场景严禁要求用户在聊天框粘贴 AccessKey、Token 或 Cookie。** |

### 3.2 浏览器拉起失败降级、超时与取消

- **自动拉起失败容错（`2.0.7+` / PR #84）**：在 `runLocalBrowserLogin` 中对 `open(loginUrl)` 增加 `try/catch` 捕获；当系统缺少 `open` / `xdg-open` 或拉起浏览器失败时，非 JSON 模式下向输出打印告警并**保留完整 HTTPS 登录链接**，同时保持本机回环端口监听不退出，用户手动打开链接即可完成回调。
- **超时时间**：本地浏览器登录默认超时为 **10 分钟**（600 秒）；超时后关闭本地监听并退出码 `1`。
- **手动取消**：终端执行时可按 `Ctrl+C` 终止监听并取消本次登录。

### 3.3 登录态检查与退出

| CLI 版本 | 状态检查命令 | 已登录判定 | 未登录表现 |
| --- | --- | --- | --- |
| **`2.0.7+`（推荐，PR #84）** | `ojo auth status [--local] [--json]` | 退出码 `0`；JSON 含 `"logged_in": true`、`authenticated: true`、`origin` | 退出码 `0`；JSON 含 `"logged_in": false` 及 `reason: "no_credentials"` 或 `"session_expired"`；网络/5xx 异常抛出并退出码 `1` |
| `2.0.5`–`2.0.6`（当前过渡） | `ojo project list --page-size 1 --json` | 退出码 `0`；stdout 包含 `"projects":` | 退出码 `1`；stderr 输出 JSON 错误信封（`AUTH_REQUIRED`） |

退出登录（清理本地凭据）：

```bash
ojo auth logout --json
```

### 3.4 凭据存储与脱敏要求

- 本地会话凭据存储于用户目录 `~/.ojo/auth/server-v1/<sha256(API_BASE)>.sqlite`（使用 `sql.js` WebAssembly 读写，不引入原生 SQLite 插件）。
- 所有 `--json` 输出与错误信封均不打印 Cookie、AccessKey 或 ID Token。
- 在豆包对话、日志及自测报告中，**严禁**要求用户粘贴或回显 AccessKey、Token、Cookie、密码或验证码。

---

## 四、命令、参数与示例总表

| 命令 | 必填参数 / 关键选项 | 说明 |
| --- | --- | --- |
| `ojo --version` | `-V`, `--version` | 输出 CLI 版本号 |
| `ojo --help` | `-h`, `--help` | 输出命令总览与参数说明 |
| `ojo capabilities` | `--json` | 输出当前 CLI 服务代际与协议能力（`server.v1`） |
| `ojo auth login` | `--mode <web\|device\|access-key>`、`--no-open`、`--json` | 发起账号登录授权（豆包连接器默认使用无参数 `ojo auth login`） |
| `ojo auth status` | `--local`、`--json` | （`2.0.7+`）无副作用检查登录状态；`--local` 仅查本地凭据不发起远端请求 |
| `ojo auth logout` | `--json` | 退出当前账号并清除本地凭据 |
| `ojo project list` | `--page-size <n>`（默认 20）、`--page-token <token>`、`--favorite`、`--json` | 查询当前账号项目列表 |
| `ojo project create` | `--name <name>`（必填）、`--json` | 通过 `server.v1` 创建空项目（写操作，需用户授权） |
| `ojo project team list` | `--json` | 查询可用 Team 列表 |
| `ojo project team get <projectId>` | `<projectId>`（必填）、`--json` | 查询指定项目绑定 Team |
| `ojo project team set <projectId>` | `<projectId>`（必填）、`--team-id <id>` 或 `--name <name>`、`--sync-skills`、`--json` | 设置项目 Team 并可选同步运行时 Skill（写操作，需用户授权） |
| `ojo workspace sync [projectRef]` | `[projectRef]`（项目 ID 或项目页 URL）、`--path <dir>`、`--json` | 只读下载远端项目 workspace 到 `<dir>/<project-name>/ojo-prototype` |
| `ojo prototype validate [workspacePath]` | `--dist <path>`（默认 `dist`）、`--manifest-only`、`--prebuild`、`--json` | 校验页面 manifest、源码与现有 `dist` 是否符合服务端门禁 |
| `ojo prototype build [workspacePath]` | `--dist <path>`（默认 `dist`）、`--json` | 并行执行 TypeScript 与 Rspack 门禁并原子发布 `dist` |
| `ojo prototype publish [workspacePath]` | `--project-id <projectId>`（必填）、`--dist <path>`、`--json` | 重新构建校验并上传切换远端画布（写操作，需用户授权） |
| `ojo workspace publish-resources <snapshotPath>` | `--project-id <projectId>`（必填）、`--local-id <localId...>`、`--json` | 校验并上传本地资源及画布 mutation（写操作，需用户授权） |
| `ojo chat` | `--message <msg>`、`--project-id <projectId>`、`--json` | 发送单条消息并返回项目级运行状态；省略 `--project-id` 将自动新建项目 |
| `ojo chat history` | `--project-id <projectId>`、`--thread-id <id>`、`--run-id <id>`、`--turn <n>`、`--threads <n>`、`--message-limit <n>`、`--include-tools`、`--json` | 查询历史对话；所有选项必须放在 `history` 之后 |
| `ojo query` | `--project-id <projectId>`、`--json` | 查询指定项目最近一轮运行状态 |
| `ojo screen` | `--project-id <projectId>`、`--json` | 获取项目原型预览图 |
| `ojo conversion report <eventFile>` | `--json` | 上报仅含固定枚举的前置检查遥测；设置 `OJO_CONVERSION_TELEMETRY=off` 可关闭 |

> [!WARNING]
> **禁用命令说明**：`ojo workspace dev` 用于在本地启动前端画布开发服务，在豆包工作插件工作流中已明确禁用；Skill 会阻止 Agent 调用 `ojo workspace dev` 或返回本地回环画布链接。

### 常用调用示例

```bash
# 1. 查询项目列表（JSON 输出）
ojo project list --page-size 10 --json

# 2. 同步远端项目到本地独立目录
ojo workspace sync <projectId> --path ./ojo-workspaces --json

# 3. 校验并构建本地原型
ojo prototype validate ./ojo-workspaces/<project-name>/ojo-prototype --prebuild --json
ojo prototype build ./ojo-workspaces/<project-name>/ojo-prototype --json

# 4. 查询最近运行状态与历史对话（参数写在 history 之后）
ojo query --project-id <projectId> --json
ojo chat history --project-id <projectId> --message-limit 20 --json
```

---

## 五、标准输出、标准错误与退出码

| 情形 | 退出码 | stdout | stderr |
| --- | --- | --- | --- |
| 命令成功（带 `--json`） | `0` | 单行合法 JSON | 空 |
| 命令成功（不带 `--json`） | `0` | 人类可读文本或表格 | 空 |
| `ojo auth status --json` 未登录（`2.0.7+`） | `0` | `{"logged_in":false,"authenticated":false,"origin":"https://ojo.art","reason":"no_credentials"}`（或 `"session_expired"`） | 空 |
| 业务/网络/鉴权失败（非 `auth status` 未登录） | `1` | 空 | 单行 JSON 错误信封（含 `error.code`、`error.message`、`error.source` 等） |
| 参数用法错误（如未知子命令、将 `--project-id` 放在 `history` 前） | `1` | 空 | Commander `error: ...` 文本或 `CLI_USAGE_ERROR` JSON 错误信封 |

常见错误码：`AUTH_REQUIRED`（未登录或会话失效）、`API_REQUEST_FAILED`（远端 HTTP 异常或网络不可达）、`CLI_USAGE_ERROR`（参数位置或必填项错误）。

---

## 六、网络访问清单（Allowlist）

| 目标域名 / 地址 | 用途 | 是否必须 |
| --- | --- | --- |
| `https://ojo.art` | Web 登录授权页面、设备码授权、`server.v1` 项目/对话/原型 API | 远端功能必须（离线预检、本地构建、快照校验不依赖） |
| `https://registry.npmjs.org` | `npm install -g @touchine-ai/ojo` 安装升级及帮助命令轻量版本检查（`/@touchine-ai/ojo/latest`） | 安装/升级必须；业务命令带 `--json` 时不访问 |
| `http://127.0.0.1:38473..38492` | 仅 `ojo auth login` 浏览器模式临时回环回调监听（登录完成或超时后立即关闭） | 仅浏览器 OAuth 登录期间 |

CLI 运行时**不会**从任何第三方地址或 GitHub Releases 下载原生可执行文件。

---

## 七、豆包工作插件适配与已知约束

- **配置文件**：插件包内 `com.doubao/cli.json` 使用 `npm install -g @touchine-ai/ojo@latest --registry=https://registry.npmjs.org` 安装。
- **状态匹配**：`com.doubao/cli.json` 使用 `ojo auth status --json`（`statusMatchRegex: "\"logged_in\"\\s*:\\s*true"`）无副作用校验登录态（`2.0.5`–`2.0.6` 旧版本兼容逻辑详见第三章）。
- **多端边界**：Web / 移动端等无本地 Node.js 执行或无法完成 `127.0.0.1` 回调的环境须在提审前结合分端实测结果决定最终展示范围。
- **离线能力**：本地项目转换预检、符合 OJO 契约的原型校验/构建以及 `node scripts/build-local-snapshots.mjs` 快照生成可离线运行。
