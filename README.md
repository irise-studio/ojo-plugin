<p align="right">
  <strong>简体中文</strong> | <a href="README.en.md">English</a>
</p>

# OJO Plugin

在 Codex 中使用 OJO 插件，或在 Claude Code 和其他 agent 中使用同一套 skills，直接处理 OJO 项目和本地原型。

## 当前功能

| 任务 | 能力 |
| --- | --- |
| 查找 OJO 项目 | 通过 `ojo project list` 查看当前账号的项目。使用前检查已安装的 CLI 是否提供该命令。 |
| 从零设计或探索视觉方向 | 通过简洁多轮的 `ojo chat` 直接与 OJO Agent 协作完成原型生成、视觉方向探索和页面状态完善，无需本地先写代码。 |
| 请 OJO 评审现有项目 | 提供项目链接或 ID，通过 `ojo chat` 请 OJO 在项目内给出优化建议，无需下载项目。用 `ojo query` 查进度；当已安装 CLI 支持时可用 `ojo chat history` 读取完整回复，也可在项目对话中查看。 |
| 在本地编辑原型 | 同步指定项目的 prototype workspace，校验 manifest，构建原型并生成页面状态快照。 |
| 将本地应用转为 OJO 原型 | 先做只读兼容性预检。符合条件的 React + Vite 应用可基于真实的 OJO 导出转换，再校验构建与状态快照。 |
| 发布已验证的原型 | 在获得授权后发布到指定项目。发布前检查当前 CLI 的发布和 Team 管理能力，设置并核验 Team，发布后回读产物。 |

本地 Irise Web 画布预览暂不可用。远程工作流使用经过校验的 CLI 或 API。更多用法见 [Codex 插件文档](codex-plugin/README.md)。

## 按 agent 安装

| 使用环境 | 安装内容 | 安装方式 |
| --- | --- | --- |
| Codex | OJO CLI + OJO Codex 插件 | Codex marketplace |
| Claude Code | OJO CLI + 4 个独立 skills | Claude Code skills 目录 |
| 其他支持 Agent Skills 的 agent | OJO CLI + 4 个独立 skills | 共享或指定的 skills 目录 |

安装器直接从 GitHub 运行，无需单独发布 npm 安装器包。当前源码可先运行 `npm ci`，再用 `node bin/ojo-plugin.mjs` 代替以下 `npx` 入口进行验证。

## Codex

```bash
npx -y github:irise-studio/ojo-plugin#main install --agent codex
```

安装器检查 Codex 支持的命令，准备 OJO CLI，注册或刷新 `irise-studio` marketplace，再安装并验证 `ojo@irise-studio`。需要官方 Codex CLI 和 Git；安装完成后新建一个 Codex 任务。

旧命令 `npx -y github:irise-studio/ojo-plugin#main install` 继续默认安装 Codex 插件。手动安装和完整说明见 [Codex 插件文档](codex-plugin/README.md#安装方法)。

## Claude Code

```bash
npx -y github:irise-studio/ojo-plugin#main install --agent claude-code
```

一次准备好 OJO CLI 和全部 skills，默认安装到 `~/.claude/skills/`；设置了 `CLAUDE_CONFIG_DIR` 时使用该目录下的 `skills/`。安装器不要求 Codex，也不注册 Claude Code 插件。

只在当前项目使用时，指定项目 skills 目录：

```bash
npx -y github:irise-studio/ojo-plugin#main install --agent claude-code --skills-dir ./.claude/skills
```

安装后开启新的 Claude Code 会话，可使用 `/convert-to-ojo` 或直接描述需要完成的 OJO 工作。目录规则见 [Claude Code 官方 skills 文档](https://code.claude.com/docs/en/skills)。

## 其他 agent

```bash
npx -y github:irise-studio/ojo-plugin#main install --agent other
```

默认将独立 skills 安装到 `~/.agents/skills/`。如果 agent 使用其他目录，显式指定：

```bash
npx -y github:irise-studio/ojo-plugin#main install --agent other --skills-dir ./my-agent/skills
```

请选用支持 `SKILL.md` 并读取相应目录的 agent。[Agent Skills 文档](https://agentskills.io/client-implementation/adding-skills-support)介绍了共享目录约定；具体加载规则由宿主决定。安装器验证文件安装和 CLI，不代表每个 agent 已发现或调用这些 skills。

## CLI 与 skills

三种方式都会在缺失时安装 `@touchine-ai/ojo@latest`，并在全局已安装的 `2.x` CLI 低于 npm 最新 `2.x` 正式版或处于预发布版本（如 `beta` / `next`）时自动升级到最新 `2.x` 正式版；已是最新或更新的 `2.x` 正式版会保留。当前支持 `@touchine-ai/ojo` 2.x 和 server.v1 capabilities；已有 CLI 不兼容时会停止，`OJO_CLI_BIN` 可指定自定义可执行文件（不自动更新）。

Claude Code 和其他 agent 安装相同的四个 skills，包含引用文档、快照脚本及 CLI 检查脚本；运行时不依赖 npx 缓存。

| Skill | 用途 |
| --- | --- |
| `ojo-workspace` | 默认主入口：从零设计、视觉探索、已有项目多轮对话协作、同步 workspace 与授权发布 |
| `convert-to-ojo` | 检查、转换并按授权发布非 OJO 本地网站或应用；仅在同时要求优化、视觉探索或评审时再交棒给 `ojo-workspace` |
| `build-irise-prototype` | 显式本地工程任务：修改、修复、校验和构建 OJO 导出原型源码与门禁 |
| `generate-irise-snapshots` | 显式本地快照维护：生成和校验 `.snapshots.json` 与 `blueprint.json` |

## 环境与更新

- 需要 Node.js 20+、npm，以及访问 npm 的网络。Codex marketplace 和从 GitHub 运行安装器还需要 Git 和 GitHub 访问。
- 在任一安装命令后加 `--dry-run`，只检查并预览，不安装 CLI、不写入 skills 或 marketplace。`--help` 查看完整选项。
- 安装器不发起登录。远程操作需要有效账号和项目权限，需要时另行运行 `ojo auth login`。
- 重复运行相同命令会检查并将过旧或预发布的全局 CLI 升级到最新 `2.x` 正式版，同时刷新插件或更新本安装器管理的 skills。独立 skills 发生同名冲突或存在本地改动时会停止；先保留改动、移走冲突目录或选择其他 `--skills-dir` 后重试。其他 skills 不受影响。
- 若 npm 全局安装目录不在 `PATH`，安装器会停止。用 `npm prefix -g` 检查，将 macOS/Linux 的 `<prefix>/bin` 或 Windows 的 `<prefix>` 加入 `PATH` 后重试。
- `OJO_CLI_BIN` 可选择自定义 CLI；无效时需先修复或取消。Windows 仅支持官方 npm shim、JavaScript 入口或原生可执行文件，不支持任意批处理包装脚本。

## 仓库与发布

本仓库维护安装器、Codex marketplace 和共用 skills，不包含 OJO CLI 实现。Codex 插件资源由 Git marketplace 分发；Claude Code 和其他 agent 的 skills 随 GitHub 安装器一起分发。

```text
.agents/plugins/marketplace.json  # Codex marketplace
codex-plugin/                     # Codex 插件及共用 skills/辅助脚本
bin/ojo-plugin.mjs                # 安装器入口与参数
lib/install.mjs                   # CLI 检查及 agent 分流
lib/skills.mjs                    # 独立 skills 安装与冲突保护
```

维护者在 PR 中验证安装器和分发内容：

```bash
npm ci
npm test
npm pack --dry-run
```

合入 `main` 后，用户直接重新运行 GitHub 安装命令即可获取更新，无需发布独立 npm 安装器包。修改和 PR 不等于已合入；合入前可将 GitHub URL 中的 `#main` 换成待验证的分支或提交。安装器只有显式运行入口才执行安装。
