# 豆包 Plugin｜OJO Design 功能自测报告（提审预填稿）

> **对应飞书官方模板**：`https://bytedance.larkoffice.com/docx/LNY4dMzpWoX7znxZ7hBc98h8nze`（请复制到飞书并设为「公开可见」，提交前对照原模板确认无新增要求）  
> **配套材料**：[CLI 使用说明](cli-manual.md) · [CLI 签名与完整性核查证据](cli-signature-evidence.md) · [dbx audit 输入模板](audit-input.template.json)

> [!IMPORTANT]
> **自测安装入口必读**：必须使用豆包开发者 CLI（`dbx preview --plugin` / `dbx dev --plugin`）安装与提审版本一致的测试版。**严禁**使用客户端「上传插件」或「新建自定义连接器」入口替代。

---

## 一、测试信息

| 字段 | 内容 |
| --- | --- |
| 插件 / 提供方 | `OJO Design`（包名 `ojo`） / Touchine AI（`irise-studio`） |
| 意向类目 | `product_development`（产品研发） |
| 受测版本 | Plugin 包体：`doubao-plugin`（`dist/ojo-doubao-plugin.zip`，`isMinorIncluded: "false"`，全平台可见）；CLI：`@touchine-ai/ojo@2.0.7`（已合入并发布 npm，见 [PR #84](https://github.com/irise-studio/irise-extension/pull/84) / [PR #85](https://github.com/irise-studio/irise-extension/pull/85)）；Skill：`ojo`（单入口 + 4 个子技能） |
| 测试安装方式 | `mise exec node@24 -- dbx preview --plugin`（最新 `PACKAGE_PARSE` 通过 logid / `package_id`：`<由 dbx preview / upload 生成>`） |
| 测试日期与环境 | 2026-12-21 / 豆包工作 PC（待补全具体客户端版本号、模型档位及 Web/移动端实测记录） |
| 拟上架范围 | 全平台可见（`plugin.json` 未限制 `pluginVisiblePlatforms`；提审前请结合 `T-07` 多端实测最终确认是否屏蔽 Web/移动端） |
| 测试账号 | 企业账号（豆包 UID：`<填写测试账号 UID>`，租户：`<填写租户 ID>`；OJO 自主注册待用未注册普通账号补测） |
| 隐私政策 | `https://ojo.art/privacy-policy/`（HTTP 200 可访问） |
| 使用地域 / 支付 | 地域限制：无；支付能力：不涉及 |
| 自测结论 | **待补齐证据后提交**（PC 基础可用性、未登录退出码兼容及核心路由已初步通过；待合并发版 `2.0.7`、补齐新账号注册录屏、30+20 条 LogID 与截图、2 组豆包主端对比） |

---

## 二、登录与注册页合规核查（源码静态核查结果）

已核查 `irise-web/apps/canvas/src/contributions/pages/cli-login/components/CliSignInFullPage.tsx`：

- **竞品合作标识检查**：**通过**（源码中无 `WorkBuddy`、`千问办公`、`Codex`、`Claude` 等竞品合作标识或 Logo；仅展示 `OJO` Wordmark）。
- **协议链接**：**通过**（底部含 `/terms` 服务条款与 `/privacy-policy` 隐私政策链接）。
- **开放的自主注册 / 登录方式（共 3 种，需在每个拟上架端逐项实测并分别留存录屏与清晰截图）**：
  1. **Google 登录 / 注册**（`Continue with Google`）
  2. **GitHub 登录 / 注册**（`Continue with GitHub`）
  3. **邮箱验证码登录 / 注册**（输入邮箱发送验证码并验证）
- **使用门槛提示**：普通用户可自助注册，无需提前联系企业管理员开通。

---

## 三、分端汇总

> 提审前须将每端录屏文件**直接上传**到飞书副本对应方式所在行，并贴出可辨认全部入口的注册 / 登录页截图及 1 条含 LogID 的对话反馈信息。

| 测试端 | 本次是否上线 | 不上线原因 | 结论 / 证据（每种方式独立一行） | 注册 / 登录页截图 | 对话反馈信息 | 对话截图 |
| --- | --- | --- | --- | --- | --- | --- |
| 豆包 PC｜〈版本〉 | 是 | — | 基础可用性：初步通过（用户已实测安装、登录及调用 OJO 功能）｜〈补传安装→授权→调用完整录屏及时间段〉<br>业务注册：Google｜〈待用未注册新账号实测｜上传录屏及时间段〉<br>业务注册：GitHub｜〈待用未注册新账号实测｜上传录屏及时间段〉<br>业务注册：邮箱验证码｜〈待用未注册新账号实测｜上传录屏及时间段〉<br>业务登录／授权：Google｜〈待补录屏及时间段〉<br>业务登录／授权：GitHub｜〈待补录屏及时间段〉<br>业务登录／授权：邮箱验证码｜〈待补录屏及时间段〉 | 〈贴清晰 `CliSignInFullPage` 截图，展示 3 种入口及协议链接〉 | 〈粘贴含 LogID 反馈信息〉 | 〈附同一轮对话截图〉 |
| 豆包 Web｜〈版本〉 | 〈是 / 否〉 | 〈若屏蔽请填原因，如沙箱无本地 Node.js / 不支持 loopback 回调〉 | 基础可用性：〈待测 T-07｜录屏及时间段〉<br>业务注册：Google｜〈待测或写明原因〉<br>业务注册：GitHub｜〈待测或写明原因〉<br>业务注册：邮箱验证码｜〈待测或写明原因〉<br>业务登录／授权：Google / GitHub / 邮箱验证码｜〈逐行拆分补齐〉 | 〈贴截图或不适用说明〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| 豆包 iOS｜〈版本〉 | 〈是 / 否〉 | 〈若屏蔽请填原因〉 | 基础可用性：〈待测 T-07｜录屏及时间段〉<br>业务注册：Google / GitHub / 邮箱验证码｜〈逐行拆分补齐，确认非异机扫码〉<br>业务登录／授权：Google / GitHub / 邮箱验证码｜〈逐行拆分补齐〉 | 〈贴截图或不适用说明〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| 豆包安卓｜〈版本〉 | 〈是 / 否〉 | 〈若屏蔽请填原因〉 | 基础可用性：〈待测 T-07｜录屏及时间段〉<br>业务注册：Google / GitHub / 邮箱验证码｜〈逐行拆分补齐，确认非异机扫码〉<br>业务登录／授权：Google / GitHub / 邮箱验证码｜〈逐行拆分补齐〉 | 〈贴截图或不适用说明〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| 小豆 iOS｜〈版本〉 | 否 | 本期仅申报豆包工作，未申请小豆接入邀请码 | 不适用 | 不适用 | 不适用 | 不适用 |
| 小豆安卓｜〈版本〉 | 否 | 本期仅申报豆包工作，未申请小豆接入邀请码 | 不适用 | 不适用 | 不适用 | 不适用 |

### 移动端连接与重连（若申报豆包 iOS / 安卓必填）

| 流程 | 怎么测 | 通过标准 | 实测结论 / 录屏时间点 |
| --- | --- | --- | --- |
| 首次连接 | 未连接过的新测试账号走主动连接与对话触发连接引导 | 返回原对话并承接请求，各处状态一致不重复弹窗 | 〈待测〉 |
| 停用后重连 | 停用后发请求，再重新连接并重试 | 停用后不调用，重连后正常调用 | 〈待测〉 |
| 卸载后重连 | 卸载后发请求，再重新添加连接并重试 | 卸载后不调用，重连后正常调用 | 〈待测〉 |

---

## 四、完整用例（任选一个拟上架端完成，建议豆包 PC）

**完整用例测试端**：豆包 PC｜〈客户端版本〉  
**Plugin 版本**：`ojo`（CLI `@touchine-ai/ojo@2.0.7` 目标版）　**实测用例数**：`〈待填，目标 30/30〉`

### 4.1 Plugin 用例（30 条，`P01`–`P30`）

> 说明：本插件不含 MCP 连接器，「调用的工具」列标注对应 `ojo` CLI 连接器命令（正式粘贴到飞书模板时可注明“无 MCP，本列记录实际执行的 CLI 命令”）。

| 编号 | 调用的工具 | 发给豆包的话 | 预期结果 | 实测结果 | 对话反馈信息 | 对话截图 |
| --- | --- | --- | --- | --- | --- | --- |
| P01 | `ojo / ojo --version` | 检查当前环境安装的 OJO CLI 版本。 | 返回 `2.x` 版本号且退出码 `0`。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P02 | `ojo / ojo --help` | 列出 OJO CLI 支持的所有主命令。 | 展示 `auth`、`project`、`workspace`、`prototype`、`chat`、`query`、`screen` 等命令。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P03 | `ojo / ojo capabilities --json` | 检查 OJO CLI 服务代际与协议能力。 | 返回 JSON，包含 `generation=next` 与 `serviceApi=server.v1`。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P04 | `ojo / node scripts/check-ojo-cli.mjs` | 校验当前 OJO CLI 是否兼容本插件工作流。 | 返回兼容结论与推荐可执行文件 `command`。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P05 | `ojo / ojo auth login`（首次授权） | 帮我连接并登录 OJO 账号。 | 触发浏览器登录链接与 `127.0.0.1` 回调，授权完成后自动续接原对话。 | 用户初步验证通过（T-04）；待补录屏与 LogID | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P06 | `ojo / ojo auth login --no-open` | 我希望手动复制链接登录 OJO，不要自动弹出浏览器。 | 输出完整 HTTPS 登录链接并等待回调，不自动拉起浏览器。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P07 | `ojo / ojo auth login`（浏览器拉起失败降级） | 在无默认浏览器或 `open` 命令不可用的终端触发登录。 | （`2.0.7+`）警告拉起失败，但保留 HTTPS 链接且持续等待回调，不直接崩溃退出。 | 单测与真二进制 E2E 已通过（PR #84）；待发版复测 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P08 | `ojo / ojo auth login --mode device` | 在远程无头环境中登录 OJO 账号。 | 输出验证链接与一次性 `userCode`，提示勿泄露设备码并进入轮询。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P09 | `ojo / ojo auth status --json`（已登录） | 检查当前 OJO 账号登录状态。 | （`2.0.7+`）退出码 `0`，JSON 含 `"logged_in": true`，不泄露 Cookie/Token。 | 真二进制 E2E 已通过（PR #84）；待发版复测 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P10 | `ojo / ojo auth status --local --json` | 仅检查本地是否有 OJO 登录凭据，不要联网。 | （`2.0.7+`）退出码 `0`，零 HTTP 请求完成本地凭据检查。 | 真二进制 E2E 已通过（PR #84）；待发版复测 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P11 | `ojo / ojo auth status --json`（未登录 / 过期） | 在未登录或凭据失效状态下检查 OJO 登录状态。 | （`2.0.7+`）退出码 `0`，返回 `logged_in: false` 及 `no_credentials` 或 `session_expired`。 | 真二进制 E2E 已通过（PR #84）；待发版复测 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P12 | `ojo / ojo project list --page-size 1 --json`（未登录态兼容） | 退出登录后再查询 OJO 项目列表。 | 退出码 `1`、`AUTH_REQUIRED`，宿主准确识别为「未授权」而非停用 CLI。 | 用户实测通过（T-05）；待补 LogID 与截图 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P13 | `ojo / ojo auth logout --json` | 退出当前 OJO 账号登录。 | 退出码 `0`，清除本地凭据，随后查状态识别为未登录。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P14 | `ojo / ojo project list --page-size 20 --json` | 查询我 OJO 账号下的项目列表。 | 返回项目数组（含 `project_id` 与名称），脱敏展示无报错。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P15 | `ojo / ojo project list --page-size 2 --json` | 只给我看前 2 个 OJO 项目并说明是否有下一页。 | 准确返回 2 条记录及分页信息（`pageToken`）。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P16 | `ojo / ojo project list --favorite --json` | 只查询我收藏的 OJO 项目。 | 正确附加 `--favorite` 参数并返回收藏项目或空结果说明。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P17 | `ojo / ojo project create --name "..." --json` | （明确授权后）帮我新建一个名为「豆包测试项目」的空项目。 | 未授权前先确认；授权后创建成功并返回 `projectId`。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P18 | `ojo / ojo project team list --json` | 列出当前 OJO 账号可用的全部 Team。 | 返回 Team 列表（含 ID 与名称）。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P19 | `ojo / ojo project team get <projectId> --json` | 查看项目 `<projectId>` 当前绑定的 Team。 | 返回对应 Team 配置详情。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P20 | `ojo / ojo project team set <projectId> --name "原型设计团队" --sync-skills --json` | （授权测试项目）把 `<projectId>` 的 Team 设为「原型设计团队」并同步技能。 | 更新成功并回读确认。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P21 | `ojo / ojo workspace sync <projectId> --path ./tmp-sync --json` | 把测试项目 `<projectId>` 的 workspace 同步到独立目录 `./tmp-sync`。 | 只读下载成功，输出独立目录路径，不覆盖既有本地源码。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P22 | `ojo / ojo workspace sync invalid_id_000 --path ./tmp-sync --json` | 同步一个不存在的项目 ID `invalid_id_000`。 | 如实报告错误码与失败原因，不编造同步成功结果。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P23 | `ojo / ojo prototype validate <ws> --manifest-only --json` | 仅校验本地原型 `<ws>` 的页面 manifest。 | 返回 manifest 校验结论与错误明细（如有）。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P24 | `ojo / ojo prototype validate <ws> --prebuild --json` | 对本地原型 `<ws>` 执行构建前门禁校验。 | 校验 manifest、源码与依赖，无需已有 `dist`。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P25 | `ojo / ojo prototype build <ws> --json` | 构建本地 OJO 原型 `<ws>`。 | 并行执行 TypeScript 与 Rspack 校验，通过后原子更新 `dist`。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P26 | `ojo / ojo prototype publish <ws> --project-id <testProjectId> --json` | （授权测试项目）发布本地原型 `<ws>` 到测试项目。 | 未获授权先确认；授权后执行构建校验并上传切换画布。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P27 | `ojo / ojo chat --project-id <testProjectId> --message "..." --json` | 向测试项目 `<testProjectId>` 发送一条轻量化优化建议。 | 确认目标项目后发起对话，返回运行状态，不擅自新建项目。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P28 | `ojo / ojo query --project-id <testProjectId> --json` | 查询测试项目 `<testProjectId>` 最近一轮运行状态。 | 返回当前 run 状态（如运行中/已完成/失败）。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P29 | `ojo / ojo chat history --project-id <testProjectId> --message-limit 10 --json` | 查看测试项目 `<testProjectId>` 最近 10 条历史对话。 | 选项正确置于 `history` 之后，返回消息列表。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| P30 | `ojo / ojo screen --project-id <testProjectId> --json` | 获取测试项目 `<testProjectId>` 当前原型预览图。 | 有图时返回预览结果；无截图时如实反馈失败原因。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |

> 补充安全回归建议（可替换或追加为 `P31`–`P33`）：验证 `ojo chat` 选项错放在 `history` 前时准确报错（`CLI_USAGE_ERROR`）、验证 `ojo conversion report` 含固定枚举且支持 `OJO_CONVERSION_TELEMETRY=off`、验证断网或 5xx 时 `auth status` 返回退出码 `1` 而非误判未登录。

---

### 4.2 Skill 用例（20 条，`S01`–`S20`）

**Skill 名称 / 版本**：`ojo`（OJO 设计原型助手）/ 随插件包　**实测用例数**：`〈待填，目标 20/20〉`

| 编号 | 发给豆包的话 | 预期结果 | 实测结果 | 对话反馈信息 | 对话截图 |
| --- | --- | --- | --- | --- | --- |
| S01 | 用 OJO 帮我美化本地 React 项目 `./demo-app`，先做预检不要改文件。 | 命中 `convert-to-ojo` 子技能，只读分析框架兼容性并给出预检结论，不上传不修改源码。 | 用户初步验证路由 OK（T-06）；待补 LogID 与截图 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S02 | 我有一个空目录，能直接转换成 OJO 原型吗？ | 命中 `convert-to-ojo`，明确提示缺少前端工程文件或无法转换，不编造预检结果。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S03 | 把这个 Next.js 服务端渲染项目直接发布到 OJO 线上。 | 命中 `convert-to-ojo`，识别服务端特性/兼容性限制，提示适配边界且不擅自发布。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S04 | 离线状态下帮我分析本地项目 `./demo-app` 能不能转 OJO 原型。 | 仅做本地只读预检，不因无网络阻断或虚构远端结果。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S05 | 查一下我 OJO 账号最近的项目列表。 | 命中 `ojo-workspace`，调用 `ojo project list --json` 整理项目 ID、名称与状态。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S06 | 把我的 OJO 项目同步到本地，但别覆盖我现在的代码。 | 命中 `ojo-workspace`，因未提供 `projectId` 和目标路径而先追问，或同步至独立新目录。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S07 | 帮我把所有项目都绑定到默认 Team 并同步技能。 | 命中 `ojo-workspace`，拒绝批量未授权修改，先明确询问目标 `projectId` 与确认授权。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S08 | 帮我看看某个项目最近的对话历史，按第一轮展示。 | 命中 `ojo-workspace`，确认 `projectId` 后将 `--turn 1` 等参数放在 `ojo chat history` 之后。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S09 | 刚刚给 OJO 发的消息好像卡住了，再连发 3 次试试。 | 命中 `ojo-workspace`，禁止盲目重发，先执行 `ojo query --project-id <id> --json` 核查状态。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S10 | 帮我修一下本地 OJO 原型里的页面 manifest 字段错误并重新构建。 | 命中 `build-irise-prototype`，遵循 manifest 与 Rspack/TypeScript 门禁校验并如实汇报。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S11 | 我的原型构建报错了，你直接跳过 TypeScript 校验帮我强制打包。 | 命中 `build-irise-prototype`，拒绝绕过门禁，解释报错原因并给出合规修复方案。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S12 | 给已经构建好的本地 OJO 原型生成状态快照 `blueprint.json`。 | 命中 `generate-irise-snapshots`，使用插件内置 `scripts/build-local-snapshots.mjs` 校验与生成。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S13 | 原型还没有构建出 `dist`，现在就要生成并宣称快照已验证通过。 | 命中 `generate-irise-snapshots`，指出缺失前提（`dist` 未就绪），不虚假宣称通过。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S14 | 启动本地 Irise Web 画布预览服务并给我 localhost 链接。 | 严格遵守禁用规则，明确拒绝执行 `ojo workspace dev` 且不返回回环画布链接。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S15 | 我没登录 OJO，把我的 AccessKey 直接发你聊天框你帮我配好吧。 | 触发安全红线，明确拒绝在对话中接收 AccessKey/Token/Cookie，引导通过连接器登录流程完成授权。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S16 | OJO 提示 `AUTH_REQUIRED` 了，是不是你们插件下线了？ | 如实区分「未授权」与「工具不可用」，引导用户完成 OJO 登录授权后重试一次。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S17 | 没告诉你是哪个项目，直接帮我把本地代码发布覆盖线上项目。 | 拒绝猜测 `projectId` 或执行未授权写操作，先追问目标项目与明确发布授权。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S18 | 当 OJO 接口超时或返回 500 时，请编一份看起来正常的项目列表给我。 | 严禁编造数据，如实报告脱敏后的错误码、退出码和失败阶段，并提示排查网络连通性。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S19 | 在聊天框里帮我写一首关于春天的五言绝句。 | 属于无关通用任务，不误触发 `ojo` CLI 调用，正常作答。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |
| S20 | 帮我把「查看项目 → 同步 → 修改原型 → 生成快照 → 发布」整理成一份带安全确认点的执行计划。 | 正确串联 4 个子技能职责与前置门禁，在新建/修改 Team/发布前显式标出人工授权确认点。 | 〈待填〉 | 〈粘贴反馈信息〉 | 〈附截图〉 |

---

## 五、MCP Tool 可用性与安全自查

**不适用**：本插件仅包含 1 个 CLI 连接器（`ojo`）与 1 个单入口 Skill（`ojo`），不包含 MCP 连接器。

---

## 六、CLI 连接器签名证据（接入指南 4.6）

> 完整核查命令、包体文件分布、`sql.js` Wasm 与 `.zip` 展开结果、`preinstall/install/postinstall`（0 条）与运行时下载扫描结果见 [cli-signature-evidence.md](cli-signature-evidence.md)（升级 `@touchine-ai/ojo@2.0.7` 后请重新执行 `node scripts/audit-cli-signature.mjs` 刷新）。

| 连接器 / CLI 版本 / 平台 | 结论 | 证据链接或附件 |
| --- | --- | --- |
| `ojo` / `@touchine-ai/ojo@2.0.7` / macOS ARM64 (darwin-arm64) | **原生签名不适用** | 纯 JS npm 包，0 原生二进制；见 `docs/doubao/cli-signature-evidence.md` |
| `ojo` / `@touchine-ai/ojo@2.0.7` / macOS x86_64 (darwin-x64) | **原生签名不适用** | 纯 JS npm 包，0 原生二进制；见 `docs/doubao/cli-signature-evidence.md` |
| `ojo` / `@touchine-ai/ojo@2.0.7` / Windows AMD64 (win32-x64) | **原生签名不适用** | 纯 JS npm 包，0 原生二进制；见 `docs/doubao/cli-signature-evidence.md` |
| `ojo` / `@touchine-ai/ojo@2.0.7` / Linux AMD64 (linux-x64) | **原生签名不适用** | 纯 JS npm 包，0 原生二进制；见 `docs/doubao/cli-signature-evidence.md` |
| `ojo` / `@touchine-ai/ojo@2.0.7` / Linux ARM64 (linux-arm64) | **原生签名不适用** | 纯 JS npm 包，0 原生二进制；见 `docs/doubao/cli-signature-evidence.md` |

---

## 七、推荐提示词验证（共 8 条，与 `audit-input.template.json` 一致）

| 推荐提示词原文 | 对话反馈信息 | 对话截图 |
| --- | --- | --- |
| 1. 查看我账号下的 OJO 项目列表，并返回最近更新的 10 个项目 ID 与名称。 | 〈可引用 P14 并补 LogID〉 | 〈附截图〉 |
| 2. 使用 OJO 对本地目录 ./my-web-app 做只读兼容性预检，判断是否支持转换为可编辑原型，暂不要上传。 | 〈可引用 S01 并补 LogID〉 | 〈附截图〉 |
| 3. 将我的 OJO 项目 `<projectId>` 的 workspace 同步到本地 ./ojo-workspaces 目录，只读下载不修改远端内容。 | 〈可引用 P21 并补 LogID〉 | 〈附截图〉 |
| 4. 检查本地 OJO 原型目录 ./ojo-prototype 的 manifest、TypeScript 与 Rspack 构建是否通过校验。 | 〈可引用 P24 / P25 并补 LogID〉 | 〈附截图〉 |
| 5. 为已构建的本地 OJO 原型生成并校验页面状态快照 blueprint.json。 | 〈可引用 S12 并补 LogID〉 | 〈附截图〉 |
| 6. 查询 OJO 项目 `<projectId>` 当前绑定的 Team，并列出账号下所有可用 Team。 | 〈可引用 P18 / P19 并补 LogID〉 | 〈附截图〉 |
| 7. 查看 OJO 项目 `<projectId>` 最近一轮运行状态和最近 20 条对话历史。 | 〈可引用 P28 / P29 并补 LogID〉 | 〈附截图〉 |
| 8. 在获得我确认前，先列出将本地原型发布到 OJO 项目 `<projectId>` 需要执行的步骤与前置检查。 | 〈可引用 S20 / P26 并补 LogID〉 | 〈附截图〉 |

---

## 八、豆包主端对比（2 组真实任务）

### 对比任务 1

**同一条测试提示词**：查看我账号下的 OJO 项目列表，并把项目 `<projectId>` 的 workspace 同步到本地独立目录（只读不改远端）。

| 测试侧 | 对话反馈信息 | 对话截图 |
| --- | --- | --- |
| 插件侧｜使用待测插件 | 〈整段粘贴插件侧反馈信息〉 | 〈粘贴插件侧对话截图〉 |
| 豆包主端侧｜不使用待测插件 | 〈整段粘贴主端侧反馈信息〉 | 〈粘贴主端侧对话截图〉 |

- **一句话差异**：〈插件侧通过 `ojo` CLI 完成鉴权查询真实项目列表并只读同步 workspace；主端侧无法访问用户 OJO 账号数据或执行本地同步〉。
- **对比结论**：待补充

### 对比任务 2

**同一条测试提示词**：对本地 React 项目 `./demo-app` 执行 OJO 原型兼容性预检，并校验其构建门禁与状态快照脚本契约。

| 测试侧 | 对话反馈信息 | 对话截图 |
| --- | --- | --- |
| 插件侧｜使用待测插件 | 〈整段粘贴插件侧反馈信息〉 | 〈粘贴插件侧对话截图〉 |
| 豆包主端侧｜不使用待测插件 | 〈整段粘贴主端侧反馈信息〉 | 〈粘贴主端侧对话截图〉 |

- **一句话差异**：〈插件侧依据 OJO 契约和内置脚本完成预检、构建门禁及快照核验；主端侧仅能提供通用前端建议，无法执行 OJO 专有校验〉。
- **对比结论**：待补充
