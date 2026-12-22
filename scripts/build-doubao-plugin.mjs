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
  "convert-to-ojo",
  "ojo-workspace",
  "build-irise-prototype",
  "generate-irise-snapshots",
];

const ENTRY_SKILL_MD = `---
name: ojo
description: 连接 OJO 服务完成项目列表查询、工作区同步、本地网站转换预检与适配、原型构建校验、页面状态快照生成、授权发布与远端设计优化协作。当用户需要使用 OJO 优化、美化、改版本地项目，或同步、构建、评审和发布 OJO 原型项目时使用。
metadata:
  display_name: OJO 设计原型助手
  display_description: 支持本地网站转 OJO 原型、项目同步、构建校验、状态快照生成与远端设计优化协作。
  icon: ./assets/icon.png
---

# OJO 设计原型助手

本技能是 OJO CLI 连接器与配套设计工作流的统一入口。所有远端与本地 OJO 操作均通过 \`ojo\` 命令行工具和受控本地脚本完成；禁止使用浏览器自动化替代登录、Team 设置、对话读取或画布校验。本地 Irise Web 画布预览当前已禁用，请勿执行 \`ojo workspace dev\` 或返回本地回环画布链接。

## 适用任务与子技能路由

开始处理具体任务前，先读取 [路由索引](references/activation-map.yaml)，再**仅读取当前任务命中的单个子技能**：

| 场景 | 命中子技能 | 入口文档 |
| --- | --- | --- |
| 用 OJO 优化、美化、改版或转换非 OJO 本地网站/应用 | \`convert-to-ojo\` | [convert-to-ojo](references/convert-to-ojo/SKILL.md) |
| 查询项目、同步远端 workspace、设置 Team、发布原型或发起/查看远端 OJO 对话 | \`ojo-workspace\` | [ojo-workspace](references/ojo-workspace/SKILL.md) |
| 实现、修改、校验和构建符合 OJO 契约的本地原型工程 | \`build-irise-prototype\` | [build-irise-prototype](references/build-irise-prototype/SKILL.md) |
| 为已构建原型提取、校验并生成页面状态快照（\`blueprint.json\`） | \`generate-irise-snapshots\` | [generate-irise-snapshots](references/generate-irise-snapshots/SKILL.md) |

## 环境与前置校验

1. 在执行依赖 OJO CLI 的业务流程前，先校验已安装 CLI 的版本与能力协议（要求 \`@touchine-ai/ojo\` 2.x 与 \`server.v1\`）：
   \`\`\`bash
   node scripts/check-ojo-cli.mjs
   \`\`\`
   若涉及创建项目、设置 Team 或发布原型，追加 \`--import\`：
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
| 查询账号项目列表 | \`ojo project list --page-size 20 --json\` | 需已登录；可用于定位 \`project_id\` |
| 创建空项目 | \`ojo project create --name "项目名称" --json\` | 需用户明确授权新建目标；保存返回的 \`projectId\` |
| 查询/设置项目 Team | \`ojo project team list --json\` / \`ojo project team get <projectId> --json\` / \`ojo project team set <projectId> --name "原型设计团队" --sync-skills --json\` | 新项目默认使用「原型设计团队」并执行 \`--sync-skills\` 回读核验 |
| 同步远端工作区 | \`ojo workspace sync <projectIdOrUrl> --path <localParentDir> --json\` | 仅做只读下载，输出到独立目录，不覆盖本地源码 |
| 校验/构建/发布原型 | \`ojo prototype validate <workspacePath> --json\` / \`ojo prototype build <workspacePath> --json\` / \`ojo prototype publish <workspacePath> --project-id <projectId> --json\` | 校验、构建与发布前须核对工程自身脚本与门禁 |
| 发起/查询/读取远端对话 | \`ojo chat --project-id <projectId> --message "<msg>" --json\` / \`ojo query --project-id <projectId> --json\` / \`ojo chat history --project-id <projectId> --json\` | 注意 \`ojo chat history\` 的所有参数必须写在 \`history\` 之后；仅在用户明确要求新建会话项目时才省略 \`--project-id\` |
| 获取原型预览图 | \`ojo screen --project-id <projectId> --json\` | 需已登录且项目具备可截图结果 |
| 账号授权与退出 | \`ojo auth login\` / \`ojo auth status --json\` / \`ojo auth logout\` | 由豆包连接器授权流程或终端浏览器流程完成 |

## 标准输出、标准错误与退出码

- **退出码 \`0\`**：命令执行成功。带 \`--json\` 时，\`stdout\` 输出单行合法 JSON；不带 \`--json\` 时输出人类可读文本或表格。
- **退出码非 \`0\`（通常为 \`1\`）**：命令执行失败。\`stderr\` 输出 JSON 错误信封（包含 \`error.code\`、\`error.message\`、\`error.source\` 等字段）；部分参数错误由 CLI 框架直接向 \`stderr\` 打印 \`error: ...\` 文本。
- **鉴权状态判定**：使用 \`ojo auth status --json\` 检查当前会话；已登录时退出码为 \`0\` 且 \`stdout\` 包含 \`"logged_in":true\`，未登录或会话过期时退出码为 \`0\` 且 \`stdout\` 返回 \`"logged_in":false\`（含 \`reason: "no_credentials"\` 或 \`"session_expired"\`）；网络或服务端检查异常时退出码为 \`1\`。

## 异常处理边界

1. **未安装或不兼容**：提示通过 \`npm install -g @touchine-ai/ojo@latest --registry=https://registry.npmjs.org\` 安装或升级到最新 \`2.x\` 正式版，要求 Node.js 20+。
2. **未授权（\`AUTH_REQUIRED\`）**：
   - 明确向用户说明需要完成 OJO 账号登录，**不得将未授权误报为“工具未上线”或“能力不可用”**。
   - 引导用户在豆包插件详情页点击连接完成授权，或在受支持的本机环境执行 \`ojo auth login\`，在打开的系统默认浏览器中完成登录回调后重试原操作一次。
   - **安全红线：严禁在对话中向用户索要 AccessKey、Access Token、Cookie 或账号密码，也不得将真实凭据写入文件或日志。**
3. **无网络或请求超时**：
   - 转换预检（只读分析）、本地原型构建与 \`node scripts/build-local-snapshots.mjs\` 快照校验可离线执行。
   - 远端操作失败时提示检查与 \`https://ojo.art\` 的网络连通性并保留已生成的本地产物。
   - 对结果不确定的 \`ojo chat\` 发送请求，先运行 \`ojo query --project-id <projectId> --json\` 核对最新运行状态，不要盲目重复发送消息。
4. **命令执行失败**：如实返回脱敏后的错误码、退出码和失败阶段，不编造输出或成功状态。

## 风险确认与禁止事项

- 创建新项目、修改项目 Team、发布原型到远端项目以及向远端 OJO 发起实质修改前，必须确认对应操作已获用户明确授权。
- 禁止调用 \`ojo workspace dev\`、请求内部前端源码仓库、启动本地画布服务，或使用浏览器自动化代替 CLI 操作。
`;

const ACTIVATION_MAP_YAML = `version: 1
entrypoint: SKILL.md
subskills:
  - id: convert-to-ojo
    path: references/convert-to-ojo/SKILL.md
    triggers:
      - 优化、美化、改版或重构本地网站/应用
      - 将 React + Vite 或其他前端项目转换为 OJO 原型
      - 对本地项目做 OJO 兼容性只读预检
  - id: ojo-workspace
    path: references/ojo-workspace/SKILL.md
    triggers:
      - 查询 OJO 项目列表
      - 同步远端 OJO 项目 workspace 到本地
      - 查询或设置项目 Team、授权发布原型到 OJO
      - 通过 ojo chat / query / chat history 与远端 OJO 协作
  - id: build-irise-prototype
    path: references/build-irise-prototype/SKILL.md
    triggers:
      - 修改或修复已符合 OJO 契约的本地 prototype 源码
      - 校验页面 manifest、TypeScript 与 Rspack 构建产物
  - id: generate-irise-snapshots
    path: references/generate-irise-snapshots/SKILL.md
    triggers:
      - 提取、生成或校验页面状态快照（.snapshots.json）
      - 构建和核验 blueprint.json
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

function transformSkillMarkdown(relativePath, content) {
  let updated = content;

  // Nested SKILL.md files under references/ must not look like top-level Skills.
  if (/^[^/]+\/SKILL\.md$/.test(relativePath)) {
    updated = stripFrontMatter(updated);
  }

  updated = updated
    .replaceAll("This skill ships in the OJO Codex plugin.", "This skill ships in the OJO plugin.")
    .replaceAll("Codex-authored", "Agent-authored")
    .replaceAll("asks Codex", "asks the agent")
    .replaceAll("local Codex authoring", "local agent authoring");

  if (relativePath === "generate-irise-snapshots/SKILL.md") {
    updated = updated.replaceAll("node scripts/build-local-snapshots.mjs", "node ../../scripts/build-local-snapshots.mjs");
  }

  if (relativePath === "ojo-workspace/references/project-import.md" || relativePath === "ojo-workspace/references/cli-contract.md") {
    updated = updated.replaceAll("<plugin>/scripts/check-ojo-cli.mjs", "../../../scripts/check-ojo-cli.mjs");
  }

  if (relativePath === "convert-to-ojo/references/preflight-telemetry.md") {
    updated = updated.replace(
      " Local testing may explicitly use `IRISE_AGENT_ENGINE_BASE=http://localhost:50052`.",
      ""
    );
  }

  if (relativePath === "ojo-workspace/references/transport-policy.md") {
    updated = updated.replace(
      /On AUTH_REQUIRED, use the selected CLI's supported no-auto-open login flow and\r?\ngive the user its exact login instructions for manual completion\. If that CLI\r?\ncannot suppress auto-opening, ask the user to run login in their own terminal\.\r?\nWait for confirmed authentication before retrying the original operation once\./,
      [
        "On `AUTH_REQUIRED`, guide the user through the Doubao CLI connector authorization",
        "flow (which runs `ojo auth login` and opens the system default browser until",
        "callback completion) or instruct the user to run `ojo auth login` in their own",
        "terminal (`--mode device` on headless hosts). Never ask the user to paste an",
        "AccessKey, Token, or Cookie into chat. Wait for confirmed authentication before",
        "retrying the original operation once.",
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
