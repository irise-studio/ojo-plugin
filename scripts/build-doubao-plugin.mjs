#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..");
const CODEX_PLUGIN_ROOT = join(REPO_ROOT, "codex-plugin");
const DOUBAO_PLUGIN_ROOT = join(REPO_ROOT, "doubao-plugin");
const DOUBAO_SOURCE_ICON = join(REPO_ROOT, "assets", "doubao-logo.png");
const DIST_DIR = join(REPO_ROOT, "dist");
const ZIP_PATH = join(DIST_DIR, "ojo-doubao-plugin.zip");

const SUB_SKILLS = [
  "ojo-workspace",
  "convert-to-ojo",
  "build-irise-prototype",
  "generate-irise-snapshots",
];

const ENTRY_SKILL_MD = `---
name: ojo
description: 连接 OJO 服务完成从零设计、视觉探索、项目协作、本地网站接入转换与授权发布，并按需支持原型构建校验与页面状态快照维护。默认通过 OJO 远端对话推进设计与视觉探索。
metadata:
  display_name: OJO 设计原型助手
  display_description: 默认通过 OJO 远端对话推进设计与视觉探索，也支持本地网站接入转换、授权发布、原型校验与状态快照维护。
  icon: ./assets/icon.png
---

# OJO 设计原型助手

本技能是 OJO CLI 连接器与配套设计工作流的统一入口。所有远端与本地 OJO 操作均通过 \`ojo\` 命令行工具和受控本地脚本完成；禁止使用浏览器自动化替代登录、Team 设置、对话读取或画布校验。本地 Irise Web 画布预览当前已禁用，请勿执行 \`ojo workspace dev\` 或返回本地回环画布链接。

## 核心协作原则

1. **OJO 远端优先**：从零设计、视觉与风格方向探索、已有项目改版、完善页面加载 / 空态 / 错误 / 弹窗状态及设计评审，默认通过 \`ojo chat\` 交给 OJO 远端服务完成，不自动同步源码到本地开写。远端异常时诊断或报阻塞，未经用户同意不静默转为本地重写。
2. **简洁多轮对话**：发给 \`ojo chat\` 的消息保持 1 至 3 句目标、必要背景与硬约束，不塞内部检查清单、目录结构或微操指令，给 OJO 留足发挥空间并通过多轮对话推进。仅在用户要求先看方案或先别改时停在方案阶段。
3. **分清停止边界**：明确的从零设计或视觉探索诉求可按需新建 OJO 项目；纯工具咨询、未决定是否开做或只读预检不建项目。本地项目若仅要求本地转换，完成构建与默认快照校验后即结束、不上传；若要求发布但未要求优化、视觉探索或评审，完成授权发布与回读核验后即结束，不自动发送 \`ojo chat\`。

## 适用任务与子技能路由

开始处理具体任务前，先读取 [路由索引](references/activation-map.yaml)，再按当前所处阶段按需读取对应子技能；例如本地项目接入发布完成后，若用户还要求继续做设计优化，再切换到 \`ojo-workspace\` 通过远端对话推进：

| 场景 | 命中子技能 | 入口文档 |
| --- | --- | --- |
| 从零设计、视觉探索、已有项目改版、完善页面状态、查项目、同步、授权发布或远端对话 | \`ojo-workspace\` | [ojo-workspace](references/ojo-workspace/SKILL.md) |
| 检查、转换或发布非 OJO 本地网站/应用；仅在同时要求优化、视觉探索或设计评审时再交棒给 \`ojo-workspace\` | \`convert-to-ojo\` | [convert-to-ojo](references/convert-to-ojo/SKILL.md) |
| 仅限明确要求本地修改导出原型源码、离线开发、排查构建门禁或接入阶段构建 | \`build-irise-prototype\` | [build-irise-prototype](references/build-irise-prototype/SKILL.md) |
| 仅限明确要求本地生成、校验或修复 \`.snapshots.json\` 与 \`blueprint.json\`（或接入默认快照） | \`generate-irise-snapshots\` | [generate-irise-snapshots](references/generate-irise-snapshots/SKILL.md) |

## 环境与前置校验

1. 在执行依赖 OJO CLI 的业务流程前，先校验已安装 CLI 的版本与能力协议（要求 \`@touchine-ai/ojo\` 2.x 与 \`server.v1\`）：
   \`\`\`bash
   node scripts/check-ojo-cli.mjs
   \`\`\`
   若涉及显式创建空发布目标（\`project create\`）、设置 Team 或发布原型，追加 \`--import\`（通过不带 \`--project-id\` 的 \`ojo chat\` 开展从零设计或视觉探索只需基础校验）：
   \`\`\`bash
   node scripts/check-ojo-cli.mjs --import
   \`\`\`
2. 优先使用检查结果中返回的 \`command\` 字段作为可执行文件名，并使用 \`--json\` 参数获取结构化输出。
3. 缺少必填输入（如目标 \`projectId\`、本地源项目路径或是否需要上传/修改的授权）时，先向用户明确追问，不猜测项目 ID 或替用户编造设计变更。

## 核心业务命令、参数与示例

| 用途 | 命令示例 | 必要输入与说明 |
| --- | --- | --- |
| 检查版本与帮助 | \`ojo --version\` / \`ojo --help\` | 无副作用，用于核对安装与参数用法 |
| 查询服务代际与协议能力 | \`ojo capabilities --json\` | 核对 \`generation=next\`、\`serviceApi=server.v1\` |
| 查询账号项目列表 | \`ojo project list --page-size 20 [--favorite] --json\` | 需已登录；返回蛇形 \`projects[].project_id\` 与 \`next_page_token\` |
| 创建空项目 | \`ojo project create --name "项目名称" --json\` | 需用户明确授权新建目标；名称限 1 至 20 显示宽度（中文计 2、ASCII 计 1），返回驼峰 \`projectId\`，内置默认「原型设计团队」与 Skills |
| 查询/设置项目 Team | \`ojo project team list --json\` / \`ojo project team get <projectId> --json\` / \`ojo project team set <projectId> --name "原型设计团队" --sync-skills --json\` | 新项目先 \`team get\` 核验，不一致或指定其他 Team 时再 \`team set\`；若遇 \`PROJECT_DEFAULT_TEAM_SETUP_FAILED\` 须恢复已有项目 ID |
| 同步远端工作区 | \`ojo workspace sync <projectIdOrUrl> --path <freshParentDir> --json\` | **警告**：会清空并覆盖 \`<freshParentDir>/<project-name>/ojo-prototype\`，回读务必使用独立新父目录 |
| 校验/构建/发布原型 | \`ojo prototype validate <workspacePath> [--manifest-only|--prebuild] --json\` / \`ojo prototype build <workspacePath> --json\` / \`ojo prototype publish <workspacePath> --project-id <projectId> --json\` | 门禁失败时退出码 \`1\` 且结构化 JSON 输出到 \`stdout\`；Node 20 加载 \`rspack.config.ts\` 报扩展名错误时可加 \`NODE_OPTIONS="--import tsx"\` |
| 发起/查询/读取远端对话 | \`ojo chat --project-id <projectId> --message "<msg>" --json\` / \`ojo query --project-id <projectId> --json\` / \`ojo chat history --project-id <projectId> [--turn <n>] [--include-tools] --json\` | \`ojo chat history\` 的所有参数必须写在 \`history\` 之后；仅在明确新建设计或视觉探索项目时才省略 \`--project-id\` |
| 获取原型预览图 | \`ojo screen --project-id <projectId> --json\` | 按需查看视觉产出元数据（\`ready\` / \`generating\` / \`unavailable\`，\`url\` 可能为空） |
| 账号授权与退出 | \`ojo auth status [--local] --json\` / \`ojo auth login\` / \`ojo auth logout\` | 由豆包连接器授权流程或终端浏览器流程完成 |

## 标准输出、标准错误与退出码

- **常规 \`--json\` 命令**：退出码 \`0\` 时 \`stdout\` 输出单行合法 JSON；退出码 \`1\` 时 \`stderr\` 输出 JSON 错误信封（含 \`error.code\`、\`error.message\`、\`error.source\`）或参数用法文本。
- **鉴权状态（\`ojo auth status --json\`）**：已登录退出码 \`0\` 且 \`"logged_in":true\`；未登录或过期同样退出码 \`0\` 且 \`"logged_in":false\`（含 \`reason: "no_credentials"\` 或 \`"session_expired"\`）；网络或服务端异常退出码 \`1\`。
- **交互登录流（\`ojo auth login --json\`）**：输出多行 JSON 生命周期事件，而非单行 JSON。
- **原型门禁（\`ojo prototype validate/build --json\`）**：门禁失败时退出码为 \`1\`，但结构化阶段与错误 JSON 写在 \`stdout\`，解析时勿只读取 \`stderr\`。

## 异常处理边界

1. **未安装或不兼容**：提示通过 \`npm install -g @touchine-ai/ojo@latest --registry=https://registry.npmjs.org\` 安装或升级到最新 \`2.x\` 正式版，要求 Node.js 20+。
2. **未授权（\`AUTH_REQUIRED\`）**：
   - 明确向用户说明需要完成 OJO 账号登录，**不得将未授权误报为“工具未上线”或“能力不可用”**。
   - 引导用户在豆包插件详情页点击连接完成授权，或在受支持的本机终端执行 \`ojo auth login\`（无头环境使用 \`--mode device\`）完成登录后重试原操作一次。
   - **安全红线：严禁在对话中向用户索要 AccessKey、Access Token、Cookie 或账号密码，也不得将真实凭据写入文件或日志。**
3. **无网络或请求超时**：
   - 转换预检（只读分析）、本地原型构建与 \`node scripts/build-local-snapshots.mjs\` 快照校验可离线执行。
   - 远端操作失败时提示检查与 \`https://ojo.art\` 的网络连通性并保留已生成的本地产物；未经用户同意不得静默改为本地重写设计。
   - 对结果不确定的 \`ojo chat\` 发送请求或遇到 \`PROJECT_RUN_ACTIVE\`，先运行 \`ojo query --project-id <projectId> --json\` 核对最新运行状态，不要盲目重复发送消息。
4. **命令执行失败**：如实返回脱敏后的错误码、退出码和失败阶段，不编造输出或成功状态。

## 风险确认与禁止事项

- 未经授权不上传本地项目、不覆盖无关项目、不修改项目 Team、也不向非预期项目发送修改指令；本地项目仅要求发布时不得自动发送 \`ojo chat\`。
- 禁止调用 \`ojo workspace dev\`、请求内部前端源码仓库、启动本地画布服务，或使用浏览器自动化代替 CLI 操作。
`;

const ACTIVATION_MAP_YAML = `version: 1
entrypoint: SKILL.md
subskills:
  - id: ojo-workspace
    path: references/ojo-workspace/SKILL.md
    triggers:
      - 使用 OJO 从零设计产品或生成可交互原型
      - 视觉方向、风格方案探索与设计评审
      - 迭代改版已有 OJO 项目或完善加载、空态、错误、弹窗状态
      - 检查登录态、查询 OJO 项目列表、获取原型预览图
      - 同步远端 workspace、设置项目 Team、授权发布或开展多轮 ojo chat 对话
  - id: convert-to-ojo
    path: references/convert-to-ojo/SKILL.md
    triggers:
      - 对本地非 OJO 网站或应用做兼容性只读预检
      - 将本地 React + Vite 或其他前端项目转换并（按授权）发布为 OJO 原型
      - 用 OJO 优化、探索或评审本地现有项目（接入发布并回读后再按需交棒 ojo-workspace）
  - id: build-irise-prototype
    path: references/build-irise-prototype/SKILL.md
    triggers:
      - 仅限明确要求在本地修改或修复已符合 OJO 契约的 prototype 源码
      - 离线校验页面 manifest、TypeScript 与 Rspack 构建门禁，或执行接入阶段构建
  - id: generate-irise-snapshots
    path: references/generate-irise-snapshots/SKILL.md
    triggers:
      - 仅限明确要求本地提取、生成或校验页面状态快照（.snapshots.json）
      - 本地构建和核验 blueprint.json，或为接入转换生成默认快照
`;

function ensureDir(dirPath) {
  mkdirSync(dirPath, { recursive: true });
}

function resizeIconTo512(sourcePng, destPng) {
  ensureDir(dirname(destPng));
  execFileSync("sips", ["-z", "512", "512", sourcePng, "--out", destPng], { stdio: "pipe" });
}

function stripFrontMatter(markdown) {
  return markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, "");
}

export function transformSkillMarkdown(relativePath, content) {
  let updated = content;

  // Nested SKILL.md files under references/ must not look like top-level Skills.
  if (/^[^/]+\/SKILL\.md$/.test(relativePath)) {
    updated = stripFrontMatter(updated);
  }

  if (relativePath === "generate-irise-snapshots/SKILL.md") {
    const marker = "node scripts/build-local-snapshots.mjs";
    if (!updated.includes(marker)) {
      throw new Error(`Expected "${marker}" in ${relativePath} for Doubao path rewrite`);
    }
    updated = updated.replaceAll(marker, "node ../../scripts/build-local-snapshots.mjs");
  }

  if (relativePath === "ojo-workspace/references/transport-policy.md") {
    const authBlockPattern = /<!-- OJO-AUTH-FLOW:START -->[\s\S]*?<!-- OJO-AUTH-FLOW:END -->/;
    if (!authBlockPattern.test(updated)) {
      throw new Error(`Expected OJO-AUTH-FLOW markers in ${relativePath} for Doubao auth rewrite`);
    }
    updated = updated.replace(
      authBlockPattern,
      [
        "On `AUTH_REQUIRED`, guide the user through the Doubao CLI connector authorization",
        "flow (which runs `ojo auth login` and opens the system default browser until",
        "callback completion) or instruct the user to run `ojo auth login` in their own",
        "terminal (`--mode device` on headless hosts; note that in `@touchine-ai/ojo` 2.0.7,",
        "`--no-open` alone cannot be relied upon to suppress browser launch). Never ask the",
        "user to paste an AccessKey, Token, or Cookie into chat. Wait for confirmed",
        "authentication before retrying the original operation once; reconcile uncertain",
        "`chat` dispatches with `query` before resending.",
      ].join("\n")
    );
  }

  return updated;
}

function copyFilteredTree(codexPluginRoot, srcDir, destDir, rootSubSkillPrefix) {
  ensureDir(destDir);
  for (const entry of readdirSync(srcDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === ".DS_Store" || entry.name === "agents" || (rootSubSkillPrefix === "generate-irise-snapshots" && entry.name === "scripts")) {
      continue;
    }
    const srcPath = join(srcDir, entry.name);
    const destPath = join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyFilteredTree(codexPluginRoot, srcPath, destPath, rootSubSkillPrefix);
    } else if (entry.isFile()) {
      const rel = relative(codexPluginRoot, srcPath).split("\\").join("/");
      const skillRel = rel.replace(/^skills\//, "");
      if (entry.name.endsWith(".md")) {
        const raw = readFileSync(srcPath, "utf8");
        writeFileSync(destPath, transformSkillMarkdown(skillRel, raw), "utf8");
      } else {
        cpSync(srcPath, destPath);
      }
    }
  }
}

function writeJson(filePath, data) {
  ensureDir(dirname(filePath));
  writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function buildZipArchive(sourceRoot, outputZip) {
  ensureDir(dirname(outputZip));
  rmSync(outputZip, { force: true });

  const pyScript = `
import os, sys, zipfile

src_root = os.path.abspath(sys.argv[1])
out_zip = os.path.abspath(sys.argv[2])
excluded_top = {"project.json", ".dbx", ".agents", ".git", "node_modules", ".gitignore"}
excluded_names = {".DS_Store", "__MACOSX"}

with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for root, dirs, files in os.walk(src_root):
        rel_root = os.path.relpath(root, src_root)
        dirs[:] = sorted(
            d for d in dirs
            if d not in excluded_names and not d.startswith("._")
            and not (rel_root == "." and d in excluded_top)
        )
        for fname in sorted(files):
            if fname in excluded_names or fname.startswith("._"):
                continue
            if rel_root == "." and fname in excluded_top:
                continue
            full_path = os.path.join(root, fname)
            arc_name = fname if rel_root == "." else os.path.join(rel_root, fname).replace(os.sep, "/")
            zf.write(full_path, arc_name)
`;

  execFileSync("python3", ["-c", pyScript, sourceRoot, outputZip], { stdio: "pipe" });
}

function readJsonIfExists(filePath) {
  if (!existsSync(filePath)) return {};
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function nonEmptyTrimmed(value) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function buildDoubaoPlugin(options = {}) {
  const codexPluginRoot = options.codexPluginRoot ?? CODEX_PLUGIN_ROOT;
  const doubaoPluginRoot = options.doubaoPluginRoot ?? DOUBAO_PLUGIN_ROOT;
  const sourceIcon = options.sourceIcon ?? DOUBAO_SOURCE_ICON;
  const zipPath = options.zipPath ?? ZIP_PATH;
  const resizeIcon = options.resizeIcon ?? resizeIconTo512;
  const buildZip = options.buildZip ?? buildZipArchive;

  // Read existing bindings without touching doubaoPluginRoot or .dbx/.
  const existingProject = readJsonIfExists(join(doubaoPluginRoot, "project.json"));
  const existingPlugin = readJsonIfExists(join(doubaoPluginRoot, "plugin.json"));

  const existingManifestId = nonEmptyTrimmed(existingPlugin.id);
  const existingResourceId = nonEmptyTrimmed(existingProject.resourceId);
  if (existingManifestId && existingResourceId && existingManifestId !== existingResourceId) {
    throw new Error(
      `Bound plugin ID mismatch: plugin.json id (${existingManifestId}) !== project.json resourceId (${existingResourceId})`
    );
  }
  const boundId = existingManifestId ?? existingResourceId;

  const stageParent = mkdtempSync(join(tmpdir(), "ojo-doubao-stage-"));
  const stageDir = join(stageParent, "plugin");
  const stageZip = join(stageParent, "ojo-doubao-plugin.zip");

  try {
    ensureDir(stageDir);

    // 1. dbx project binding config (excluded from Plugin ZIP and dbx upload packs)
    writeJson(join(stageDir, "project.json"), {
      ...existingProject,
      publicationType: "PUBLIC",
      resourceType: "plugin",
      ...(boundId ? { resourceId: boundId } : {}),
    });

    // 2. Root plugin.json
    writeJson(join(stageDir, "plugin.json"), {
      $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
      name: "ojo",
      ...(boundId ? { id: boundId } : {}),
      description: "连接 OJO 服务进行项目同步、本地网站转换、原型构建校验、页面状态快照生成与远端设计优化协作。",
      extensions: {
        "com.doubao": {
          displayName: {
            zh: "OJO Design",
            en: "OJO Design",
          },
          displayDescription: {
            zh: "将本地网站与应用转换为可编辑的 OJO 原型，同步项目工作区，校验构建与状态快照，并向 OJO 发起设计优化协作。",
          },
          icon: "./com.doubao/assets/plugin-icon.png",
          chatIcon: "./com.doubao/assets/plugin-chat-icon.png",
          privacyPolicyUrl: "https://ojo.art/privacy-policy/",
          isMinorIncluded: "false",
        },
      },
    });

    // 3. CLI connector config
    writeJson(join(stageDir, "com.doubao", "cli.json"), {
      connectors: {
        ojo: {
          install: {
            default: [
              "npm install -g @touchine-ai/ojo@latest --registry=https://registry.npmjs.org",
            ],
          },
          versionCheck: {
            default: ["ojo --version"],
          },
          statusMatchRegex: "\"logged_in\"\\s*:\\s*true",
          auth: {
            default: ["ojo auth login"],
          },
          unAuth: {
            default: ["ojo auth logout"],
          },
          status: {
            default: ["ojo auth status --json"],
          },
          help: {
            default: ["ojo --help"],
          },
        },
      },
    });

    // 4. 512x512 PNG icons
    resizeIcon(sourceIcon, join(stageDir, "com.doubao", "assets", "plugin-icon.png"));
    resizeIcon(sourceIcon, join(stageDir, "com.doubao", "assets", "plugin-chat-icon.png"));

    // 5. Single top-level Skill: skills/ojo/
    const skillRoot = join(stageDir, "skills", "ojo");
    ensureDir(skillRoot);
    writeFileSync(join(skillRoot, "SKILL.md"), ENTRY_SKILL_MD, "utf8");
    resizeIcon(sourceIcon, join(skillRoot, "assets", "icon.png"));
    ensureDir(join(skillRoot, "references"));
    writeFileSync(join(skillRoot, "references", "activation-map.yaml"), ACTIVATION_MAP_YAML, "utf8");

    // 6. Bundled scripts inside skills/ojo/scripts/
    const scriptsDest = join(skillRoot, "scripts");
    ensureDir(scriptsDest);
    for (const helper of ["check-ojo-cli.mjs", "cli-contract.mjs", "run-cli.mjs"]) {
      cpSync(join(codexPluginRoot, "scripts", helper), join(scriptsDest, helper));
    }
    cpSync(
      join(codexPluginRoot, "skills", "generate-irise-snapshots", "scripts", "build-local-snapshots.mjs"),
      join(scriptsDest, "build-local-snapshots.mjs")
    );

    // 7. Sub-skills copied into skills/ojo/references/
    for (const subSkill of SUB_SKILLS) {
      copyFilteredTree(
        codexPluginRoot,
        join(codexPluginRoot, "skills", subSkill),
        join(skillRoot, "references", subSkill),
        subSkill
      );
    }

    // 8. Package clean Doubao Plugin ZIP inside staging dir before touching targets
    buildZip(stageDir, stageZip);

    // 9. Commit staged tree into doubaoPluginRoot while leaving .dbx/ and .gitignore untouched
    ensureDir(doubaoPluginRoot);
    ensureDir(dirname(zipPath));

    for (const entry of readdirSync(doubaoPluginRoot, { withFileTypes: true })) {
      if (entry.name === ".dbx" || entry.name === ".gitignore") continue;
      rmSync(join(doubaoPluginRoot, entry.name), { recursive: true, force: true });
    }
    for (const entry of readdirSync(stageDir, { withFileTypes: true })) {
      cpSync(join(stageDir, entry.name), join(doubaoPluginRoot, entry.name), { recursive: true });
    }

    // 10. Atomically replace output ZIP
    const tempZipTarget = `${zipPath}.tmp-${process.pid}-${Date.now()}`;
    copyFileSync(stageZip, tempZipTarget);
    renameSync(tempZipTarget, zipPath);

    return { doubaoPluginRoot, zipPath, boundId: boundId ?? null };
  } finally {
    rmSync(stageParent, { recursive: true, force: true });
  }
}

function main() {
  const result = buildDoubaoPlugin();
  console.log(`Built Doubao plugin directory: ${result.doubaoPluginRoot}`);
  console.log(`Built Doubao plugin ZIP: ${result.zipPath}`);
  if (result.boundId) {
    console.log(`Preserved bound plugin ID: ${result.boundId}`);
  }
}

function isDirectExecution(metaUrl) {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(metaUrl));
  } catch {
    return false;
  }
}

if (isDirectExecution(import.meta.url)) {
  main();
}
