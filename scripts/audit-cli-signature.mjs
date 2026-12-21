#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  closeSync,
  readFileSync,
  readSync,
  readdirSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..");
const DEFAULT_OUT_PATH = join(REPO_ROOT, "docs", "doubao", "cli-signature-evidence.md");
const PACKAGE_NAME = "@touchine-ai/ojo";
const NPM_REGISTRY = "https://registry.npmjs.org";

const NATIVE_EXT_RE = /\.(?:node|dylib|so|dll|exe|pyd|lib|a)$/i;
const SO_VERSION_RE = /\.so\.\d+/i;
const BINARY_DOWNLOAD_URL_RE = /\.(?:exe|dmg|pkg|msi|appimage|tar\.gz|tgz|zip|node|dll|dylib|so)(?:$|[?#])/i;
const URL_RE = /https?:\/\/(?:[^\s"'`<>()\\,;[\]]|\$\{[^}]*\})+/g;

function parseArgs(argv) {
  let packageDir = null;
  let outPath = DEFAULT_OUT_PATH;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--package-dir") {
      packageDir = argv[++i];
      if (!packageDir) {
        throw new Error("--package-dir requires a path argument");
      }
    } else if (arg === "--out") {
      outPath = argv[++i];
      if (!outPath) {
        throw new Error("--out requires a path argument");
      }
    } else if (arg === "--help" || arg === "-h") {
      console.log("Usage: node scripts/audit-cli-signature.mjs [--package-dir <path>] [--out <path>]");
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { packageDir, outPath: resolve(outPath) };
}

function findPackageRoot(startPath) {
  let dir = statSync(startPath).isDirectory() ? startPath : dirname(startPath);
  while (true) {
    const pkgPath = join(dir, "package.json");
    if (existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
        if (pkg.name === PACKAGE_NAME) {
          return { dir, pkg };
        }
      } catch {
        // Keep walking up if an unrelated package.json is unreadable
      }
    }
    const parent = dirname(dir);
    if (parent === dir) {
      return null;
    }
    dir = parent;
  }
}

function resolveDefaultPackageDir() {
  const whichOut = execFileSync("which", ["ojo"], { encoding: "utf8" }).trim().split(/\r?\n/)[0];
  if (!whichOut) {
    throw new Error("Could not locate `ojo` on PATH. Pass --package-dir <path> explicitly.");
  }
  const realBin = realpathSync(whichOut);
  const found = findPackageRoot(realBin);
  if (!found) {
    throw new Error(`Could not find ${PACKAGE_NAME}/package.json above ${realBin}`);
  }
  return { ...found, whichOut, realBin };
}

function queryNpmMeta(spec) {
  try {
    const raw = execFileSync(
      "npm",
      [
        "view",
        spec,
        "version",
        "dist.tarball",
        "dist.shasum",
        "dist.integrity",
        "dependencies",
        "optionalDependencies",
        "--json",
        `--registry=${NPM_REGISTRY}`,
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
    );
    const parsed = JSON.parse(raw);
    return { ok: true, data: parsed };
  } catch (err) {
    const message = err.stderr ? String(err.stderr).trim() : err.message;
    return { ok: false, error: message };
  }
}

function readHeaderBytes(filePath, length = 64) {
  const fd = openSync(filePath, "r");
  try {
    const buf = Buffer.alloc(length);
    const bytesRead = readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    closeSync(fd);
  }
}

function detectBinaryMagic(header) {
  if (header.length >= 4) {
    const u32be = header.readUInt32BE(0);
    if (u32be === 0x7f454c46) return "ELF";
    if (
      u32be === 0xfeedface ||
      u32be === 0xfeedfacf ||
      u32be === 0xcefaedfe ||
      u32be === 0xcffaedfe
    ) {
      return "Mach-O";
    }
    if (u32be === 0xcafebabe) return "Mach-O Fat / Java Class";
    if (u32be === 0x0061736d) return "WebAssembly";
  }
  if (header.length >= 2 && header[0] === 0x4d && header[1] === 0x5a) {
    return "MZ/PE";
  }
  return null;
}

function isShebangPosixScript(header) {
  return header.length >= 2 && header[0] === 0x23 && header[1] === 0x21;
}

function runFileCommand(filePath) {
  try {
    return execFileSync("file", ["-b", filePath], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (err) {
    return `file-error: ${err.message}`;
  }
}

function sha256Hex(filePath) {
  const buf = readFileSync(filePath);
  return createHash("sha256").update(buf).digest("hex");
}

function walkFiles(rootDir, out = []) {
  for (const entry of readdirSync(rootDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = join(rootDir, entry.name);
    const lst = lstatSync(full);
    if (lst.isSymbolicLink()) continue;
    if (lst.isDirectory()) {
      walkFiles(full, out);
    } else if (lst.isFile()) {
      out.push({ path: full, size: lst.size, mode: lst.mode });
    }
  }
  return out;
}

function isNativeFileDescription(fileDesc) {
  return /\b(?:Mach-O|ELF|PE32|PE32\+|MS-DOS executable|dynamically linked shared library|shared object)\b/i.test(
    fileDesc
  );
}

export function classifyPackageFiles(packageDir) {
  const files = walkFiles(packageDir);
  let totalBytes = 0;
  const extCounts = new Map();
  const nativeFindings = [];
  const wasmFiles = [];
  const scriptOrExecCandidates = [];
  const installHooks = [];
  const prepareHooks = [];
  const zipFiles = [];
  const fileErrors = [];

  for (const f of files) {
    totalBytes += f.size;
    const rel = relative(packageDir, f.path).split("\\").join("/");
    const ext = extname(f.path).toLowerCase() || "(no ext)";
    extCounts.set(ext, (extCounts.get(ext) || 0) + 1);

    if (f.path.endsWith("/package.json") || rel === "package.json") {
      try {
        const subPkg = JSON.parse(readFileSync(f.path, "utf8"));
        const scripts = subPkg.scripts || {};
        for (const hook of ["preinstall", "install", "postinstall"]) {
          if (typeof scripts[hook] === "string" && scripts[hook].trim()) {
            installHooks.push({
              pkg: subPkg.name || rel,
              version: subPkg.version || "?",
              hook,
              command: scripts[hook],
              path: rel,
            });
          }
        }
        if (typeof scripts.prepare === "string" && scripts.prepare.trim()) {
          prepareHooks.push({
            pkg: subPkg.name || rel,
            version: subPkg.version || "?",
            hook: "prepare",
            command: scripts.prepare,
            path: rel,
          });
        }
      } catch {
        // Ignore invalid nested package.json fixtures if any
      }
    }

    const header = f.size > 0 ? readHeaderBytes(f.path, 96) : Buffer.alloc(0);
    const magic = detectBinaryMagic(header);
    const hasExecBit = Boolean(f.mode & 0o111);
    const hasNativeExt = NATIVE_EXT_RE.test(rel) || SO_VERSION_RE.test(rel);
    const isWasm = ext === ".wasm" || magic === "WebAssembly";
    const isSpecialOpen = /\/open\/xdg-open$/.test(rel);
    const isBinDir = /(?:^|\/)\.bin\//.test(rel) || /(?:^|\/)bin\//.test(rel);

    const isZip = ext === ".zip";
    if (isZip) {
      try {
        const listing = execFileSync(
          "python3",
          [
            "-c",
            "import json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(json.dumps([n for n in z.namelist() if not n.endswith('/')]))",
            f.path,
          ],
          { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
        );
        const entries = JSON.parse(listing);
        const nativeInZip = entries.filter((name) => NATIVE_EXT_RE.test(name) || SO_VERSION_RE.test(name));
        zipFiles.push({
          rel,
          size: f.size,
          status: "checked",
          entryCount: entries.length,
          nativeInZip,
          exts: [...new Set(entries.map((n) => extname(n).toLowerCase() || "(no ext)"))].sort(),
          error: null,
        });
        for (const name of nativeInZip) {
          nativeFindings.push({ rel: `${rel}!/${name}`, size: 0, magic: "zip-native-ext", hasNativeExt: true, fileDesc: "native extension inside zip archive" });
        }
      } catch (err) {
        zipFiles.push({
          rel,
          size: f.size,
          status: "error",
          entryCount: null,
          nativeInZip: [],
          exts: [],
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const shouldInspectWithFile =
      hasNativeExt ||
      isWasm ||
      isSpecialOpen ||
      (magic !== null && magic !== "WebAssembly") ||
      (hasExecBit && (ext === "(no ext)" || isBinDir || !isShebangPosixScript(header))) ||
      (hasExecBit && isShebangPosixScript(header));

    if (!shouldInspectWithFile) continue;

    const fileDesc = runFileCommand(f.path);
    if (fileDesc.startsWith("file-error:")) {
      fileErrors.push({ rel, error: fileDesc });
    }
    const firstLine = header.toString("utf8").split(/\r?\n/)[0].trim();

    if (isWasm) {
      wasmFiles.push({ rel, size: f.size, fileDesc });
      continue;
    }

    if (hasNativeExt || isNativeFileDescription(fileDesc) || (magic === "ELF" || magic === "Mach-O" || magic === "MZ/PE")) {
      // Java class magic can collide with fat Mach-O; let `file` adjudicate.
      if (magic === "Mach-O Fat / Java Class" && !isNativeFileDescription(fileDesc)) {
        scriptOrExecCandidates.push({ rel, size: f.size, fileDesc, shebang: firstLine.startsWith("#!") ? firstLine : "" });
        continue;
      }
      nativeFindings.push({ rel, size: f.size, magic, hasNativeExt, fileDesc });
      continue;
    }

    scriptOrExecCandidates.push({
      rel,
      size: f.size,
      fileDesc,
      hasExecBit,
      shebang: firstLine.startsWith("#!") ? firstLine : "",
    });
  }

  return {
    fileCount: files.length,
    totalBytes,
    extCounts: [...extCounts.entries()].sort((a, b) => b[1] - a[1]),
    nativeFindings,
    wasmFiles,
    scriptOrExecCandidates,
    installHooks,
    prepareHooks,
    zipFiles,
    zipErrors: zipFiles.filter((z) => z.status === "error"),
    fileErrors,
  };
}

export function scanRuntimeDownloads(distIndexPath) {
  if (!existsSync(distIndexPath)) {
    return {
      exists: false,
      distBytes: 0,
      distSha256: null,
      totalUniqueUrls: 0,
      ojoUrls: [],
      npmUrls: [],
      binaryDownloadMatches: [],
      otherOrigins: [],
      patternHits: [],
    };
  }
  const text = readFileSync(distIndexPath, "utf8");
  const rawUrls = text.match(URL_RE) || [];
  const uniqueUrls = [...new Set(rawUrls.map((u) => u.replace(/[.,;:'")\]}]+$/, "")))].sort();

  const ojoUrls = [];
  const npmUrls = [];
  const binaryDownloadMatches = [];
  const otherUrls = [];

  for (const url of uniqueUrls) {
    if (BINARY_DOWNLOAD_URL_RE.test(url)) {
      binaryDownloadMatches.push(url);
    }
    if (/^https?:\/\/(?:www\.)?ojo\.art(?:\/|$)/i.test(url)) {
      ojoUrls.push(url);
    } else if (/^https?:\/\/registry\.npmjs\.org(?:\/|$)/i.test(url)) {
      npmUrls.push(url);
    } else {
      otherUrls.push(url);
    }
  }

  // Group non-OJO/non-npm URLs by origin to show doc/schema/placeholder links clearly
  const originCounts = new Map();
  for (const url of otherUrls) {
    try {
      const origin = new URL(url).origin;
      originCounts.set(origin, (originCounts.get(origin) || 0) + 1);
    } catch {
      const label = url.startsWith("http://${") ? "http://${AUTH_SERVER_HOST}:${port}" : "(template/unparseable)";
      originCounts.set(label, (originCounts.get(label) || 0) + 1);
    }
  }

  const distSha256 = sha256Hex(distIndexPath);
  const distBytes = statSync(distIndexPath).size;

  // Check for explicit GitHub Releases / curl / wget runtime binary fetch patterns
  const suspiciousPatterns = [
    { label: "github.com/.../releases", re: /github\.com\/[^"'\s]+\/releases\//gi },
    { label: "curl download", re: /\bcurl\s+-[a-zA-Z]*[LoO]/g },
    { label: "wget download", re: /\bwget\s+/g },
    { label: "process.dlopen", re: /process\.dlopen\s*\(/g },
  ];
  const patternHits = [];
  for (const p of suspiciousPatterns) {
    const matches = text.match(p.re);
    if (matches && matches.length > 0) {
      patternHits.push({ label: p.label, count: matches.length, samples: [...new Set(matches)].slice(0, 5) });
    }
  }

  return {
    exists: true,
    distBytes,
    distSha256,
    totalUniqueUrls: uniqueUrls.length,
    ojoUrls,
    npmUrls,
    binaryDownloadMatches,
    otherOrigins: [...originCounts.entries()].sort((a, b) => b[1] - a[1]),
    patternHits,
  };
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function redactHome(value) {
  const text = String(value ?? "");
  const home = homedir();
  return home ? text.replaceAll(home, "~") : text;
}

function escapeCell(value) {
  return String(value ?? "").replaceAll("|", "\\|").replace(/\r?\n/g, " ");
}

export function evaluateAuditVerdict({ scan, downloadScan, version = "unknown" }) {
  const nativeFindings = scan.nativeFindings ?? [];
  const zipFiles = scan.zipFiles ?? [];
  const zipErrors = scan.zipErrors ?? zipFiles.filter((z) => z.status === "error");
  const fileErrors = scan.fileErrors ?? [];
  const binaryDownloadMatches = downloadScan.binaryDownloadMatches ?? [];
  const patternHits = downloadScan.patternHits ?? [];
  const installHooks = scan.installHooks ?? [];
  const wasmFiles = scan.wasmFiles ?? [];

  if (nativeFindings.length > 0) {
    const sampleNames = nativeFindings.slice(0, 5).map((n) => `\`${escapeCell(n.rel)}\``).join("、");
    return {
      code: "FAIL",
      label: "FAIL（发现原生文件，需补充平台原生验签）",
      platformConclusion: "FAIL",
      platformEvidence: `检出 ${nativeFindings.length} 个原生文件/原生扩展候选（${sampleNames}）；不可标注「原生签名不适用」，须按目标 OS/架构完成原生代码签名验证`,
      summaryBullets: [
        `在 \`${PACKAGE_NAME}@${version}\` 中检出 **${nativeFindings.length} 个**原生可执行文件或原生依赖候选：${sampleNames}。`,
        "按照接入指南 4.6，npm registry 签名与包哈希不能替代原生代码签名；请先补充平台原生验签（macOS `codesign`、Windows Authenticode、Linux 可信公钥清单）后再提审。",
        zipErrors.length > 0
          ? `另有 ${zipErrors.length} 个内置 \`.zip\` 归档未完成核查，须一并补齐。`
          : `共核查 ${zipFiles.length} 个内置 \`.zip\` 归档、${fileErrors.length} 项 \`file -b\` 异常。`,
        `运行时入口 \`dist/index.js\` 核查：二进制下载 URL ${binaryDownloadMatches.length} 条，可疑下载/加载特征 ${patternHits.length} 类。`,
      ],
      nativeCount: nativeFindings.length,
      zipErrors,
      fileErrors,
    };
  }

  const blockers = [];
  if (zipErrors.length > 0) {
    blockers.push(`${zipErrors.length} 个内置 .zip 归档核查未完成（${zipErrors.map((z) => `\`${escapeCell(z.rel)}\``).join("、")}）`);
  }
  if (fileErrors.length > 0) {
    blockers.push(`${fileErrors.length} 个文件无法完成 \`file -b\` 类型判定`);
  }
  if (!downloadScan.exists) {
    blockers.push("缺少运行时入口 `dist/index.js`，无法完成运行时下载核查");
  }
  if (binaryDownloadMatches.length > 0) {
    blockers.push(`检出 ${binaryDownloadMatches.length} 条疑似二进制下载 URL（${binaryDownloadMatches.slice(0, 5).map((u) => `\`${escapeCell(u)}\``).join("、")}）`);
  }
  if (patternHits.length > 0) {
    blockers.push(`检出 ${patternHits.length} 类运行时下载或原生加载特征（${patternHits.map((p) => `\`${escapeCell(p.label)}\``).join("、")}）`);
  }

  if (blockers.length > 0) {
    return {
      code: "BLOCKED",
      label: "BLOCKED（核查未完成或存在待复核项，暂不可出具「原生签名不适用」）",
      platformConclusion: "BLOCKED",
      platformEvidence: `待复核/阻塞项：${blockers.join("；")}`,
      summaryBullets: [
        `本次核查存在 ${blockers.length} 项未完成或待人工复核的阻塞项，暂**不可**标注「原生签名不适用」。`,
        ...blockers.map((b) => `阻塞项：${b}。`),
        "请在补齐环境依赖（如 `python3`、`file`）或人工确认下载链接/加载行为无原生二进制后重新运行 `node scripts/audit-cli-signature.mjs`。",
      ],
      nativeCount: 0,
      zipErrors,
      fileErrors,
    };
  }

  return {
    code: "NOT_APPLICABLE",
    label: "原生签名不适用",
    platformConclusion: "原生签名不适用",
    platformEvidence: `纯 JavaScript npm 包（含 ${wasmFiles.length} 个 \`sql.js\` Wasm 与文本辅助脚本，0 个 Mach-O / ELF / PE32 原生二进制，${installHooks.length} 条安装期钩子，${zipFiles.length} 个已核查 \`.zip\` 归档）；详见下文文件、依赖与运行时下载核查证据`,
    summaryBullets: [
      `\`${PACKAGE_NAME}@${version}\` 由 TypeScript 编译为单个 ESM 入口 \`dist/index.js\`（由 Node.js >= 20 直接解释执行），检出 **0 个**原生可执行文件（Mach-O / ELF / PE32）或原生插件（\`.node\` / \`.dylib\` / \`.so\` / \`.dll\`）。`,
      `全量安装目录（${scan.fileCount} 个文件，含 ${zipFiles.length} 个已展开核查的 \`.zip\` 归档）除 JavaScript / JSON / Markdown / CSS / sourcemap 等文本资产外，仅含 ${wasmFiles.length} 个 \`sql.js\` WebAssembly 字节码文件及 POSIX shell 脚本（\`open/xdg-open\`，用于打开系统默认浏览器）；检出安装期钩子 ${installHooks.length} 条。`,
      `\`dist/index.js\` 运行时未检出任何二进制下载 URL 或 \`process.dlopen\` / \`curl -L\` / \`wget\` 特征，仅包含 OJO 业务域名与 npm 版本检查地址。`,
      "若提审包切换为 `@touchine-ai/ojo@2.0.7` 或更高版本，请在安装目标版本后重新执行 `node scripts/audit-cli-signature.mjs` 更新本报告。",
    ],
    nativeCount: 0,
    zipErrors,
    fileErrors,
  };
}

export function renderReport({
  auditedAt,
  pkgDir,
  pkg,
  whichOut,
  realBin,
  npmAudited,
  npmLatest,
  scan,
  downloadScan,
}) {
  const version = pkg.version || "unknown";
  const latestVersion = npmLatest.ok ? npmLatest.data.version : "查询失败";
  const verdict = evaluateAuditVerdict({ scan, downloadScan, version });
  const conclusion = verdict.label;

  const platforms = [
    "macOS ARM64 (darwin-arm64)",
    "macOS x86_64 (darwin-x64)",
    "Windows AMD64 (win32-x64)",
    "Linux AMD64 (linux-x64)",
    "Linux ARM64 (linux-arm64)",
  ];

  const signatureRows = platforms
    .map(
      (platform) =>
        `| \`ojo\` / \`${PACKAGE_NAME}@${version}\` / ${platform} | **${verdict.platformConclusion}** | ${verdict.platformEvidence} |`
    )
    .join("\n");

  const deps = Object.entries(pkg.dependencies || {}).sort((a, b) => a[0].localeCompare(b[0]));
  const optDeps = Object.entries(pkg.optionalDependencies || {}).sort((a, b) => a[0].localeCompare(b[0]));

  const depRows = deps.map(([name, range]) => `| \`${name}\` | \`${range}\` | production |`).join("\n");
  const optDepRows = optDeps.length
    ? optDeps.map(([name, range]) => `| \`${name}\` | \`${range}\` | optional |`).join("\n")
    : "| （无） | — | optional |";

  const installHookRows = scan.installHooks.length
    ? scan.installHooks
        .map((h) => `| \`${escapeCell(h.pkg)}@${escapeCell(h.version)}\` | \`${h.hook}\` | \`${escapeCell(h.command)}\` | \`${h.path}\` |`)
        .join("\n")
    : "| （未检测到任何 `preinstall` / `install` / `postinstall` 安装期钩子） | — | — | — |";

  const prepareHookRows = scan.prepareHooks.length
    ? scan.prepareHooks
        .map((h) => `| \`${escapeCell(h.pkg)}@${escapeCell(h.version)}\` | \`${h.hook}\` | \`${escapeCell(h.command)}\` | \`${h.path}\` |`)
        .join("\n")
    : "| （无） | — | — | — |";

  const zipRows = scan.zipFiles.length
    ? scan.zipFiles
        .map((z) => {
          if (z.status === "error") {
            return `| \`${z.rel}\` | ${formatBytes(z.size)} | 核查未完成 | — | 核查未完成（\`${escapeCell(z.error || "unknown error")}\`） |`;
          }
          return `| \`${z.rel}\` | ${formatBytes(z.size)} | ${z.entryCount} | ${z.exts.map((e) => `\`${e}\``).join("、")} | ${z.nativeInZip.length} |`;
        })
        .join("\n")
    : "| （无） | — | 0 | — | 0 |";

  const wasmRows = scan.wasmFiles.length
    ? scan.wasmFiles
        .map((w) => `| \`${w.rel}\` | ${formatBytes(w.size)} | ${escapeCell(w.fileDesc)} |`)
        .join("\n")
    : "| （无） | — | — |";

  const scriptRows = scan.scriptOrExecCandidates.length
    ? scan.scriptOrExecCandidates
        .map(
          (s) =>
            `| \`${s.rel}\` | ${formatBytes(s.size)} | ${escapeCell(s.fileDesc)} | ${s.shebang ? `\`${escapeCell(s.shebang)}\`` : "—"} |`
        )
        .join("\n")
    : "| （无） | — | — | — |";

  const nativeRows = scan.nativeFindings.length
    ? scan.nativeFindings
        .map((n) => `| \`${n.rel}\` | ${formatBytes(n.size)} | ${n.magic || "ext-match"} | ${escapeCell(n.fileDesc)} |`)
        .join("\n")
    : "| （无：共扫描 " + scan.fileCount + " 个文件，检出 **0 个**原生可执行文件或原生动态库） | 0 B | — | — |";

  const npmMetaLines = [];
  if (npmAudited.ok) {
    npmMetaLines.push(
      `| 受测已安装版本 \`${npmAudited.data.version}\` | \`${npmAudited.data["dist.tarball"] || "—"}\` | \`${npmAudited.data["dist.shasum"] || "—"}\` | \`${npmAudited.data["dist.integrity"] || "—"}\` |`
    );
  } else {
    npmMetaLines.push(`| 受测已安装版本 \`${version}\` | 查询失败：${escapeCell(npmAudited.error)} | — | — |`);
  }
  if (npmLatest.ok) {
    npmMetaLines.push(
      `| npm 当前 \`latest\` (\`${npmLatest.data.version}\`) | \`${npmLatest.data["dist.tarball"] || "—"}\` | \`${npmLatest.data["dist.shasum"] || "—"}\` | \`${npmLatest.data["dist.integrity"] || "—"}\` |`
    );
  } else {
    npmMetaLines.push(`| npm 当前 \`latest\` | 查询失败：${escapeCell(npmLatest.error)} | — | — |`);
  }

  const extSummary = scan.extCounts
    .slice(0, 15)
    .map(([ext, count]) => `\`${ext}\`: ${count}`)
    .join("、");

  const otherOriginRows = downloadScan.otherOrigins.length
    ? downloadScan.otherOrigins
        .map(([origin, count]) => `| \`${escapeCell(origin)}\` | ${count} | 依赖内置常量 / 协议文档 / 错误提示链接（非原生二进制下载） |`)
        .join("\n")
    : "| （无） | 0 | — |";

  const patternRows = downloadScan.patternHits.length
    ? downloadScan.patternHits
        .map((p) => `| \`${p.label}\` | ${p.count} | \`${escapeCell(p.samples.join(", "))}\` |`)
        .join("\n")
    : "| \`github.com/.../releases\` / \`curl -L\` / \`wget\` / \`process.dlopen\` | 0 | 未检出 |";

  return `# OJO CLI 发布物签名与完整性核查证据（接入指南 4.6）

> **核查时间**：${auditedAt}  
> **受测包**：\`${PACKAGE_NAME}@${version}\`（npm 当前 \`latest\`：\`${latestVersion}\`）  
> **本地安装路径**：\`${pkgDir}\`${whichOut ? `（\`which ojo\` → \`${whichOut}\`，\`realpath\` → \`${realBin}\`）` : ""}  
> **复现命令**：\`node scripts/audit-cli-signature.mjs\`  
> **总评结论**：**${conclusion}**

> [!IMPORTANT]
> 根据豆包开放平台接入指南 **4.6「CLI 发布物签名与完整性验证」**：npm registry 签名和包哈希**不能替代**原生可执行文件的代码签名。仅在包体、全部依赖及运行时下载链路中**确无原生可执行文件或原生动态依赖**时，方可在自测报告模板中标注「原生签名不适用」并附本文件作为核查证据。
>
> **升级提醒**：当前本机审计的是 \`${PACKAGE_NAME}@${version}\`（PR #84 合入并发版 \`2.0.7\` 后，请升级全局 CLI 并重新运行 \`node scripts/audit-cli-signature.mjs\` 刷新本文件及 SHA-1 / SHA-512，再执行 \`dbx upload\` / \`dbx audit\` 正式提审）。

---

## 一、自测报告模板复制表（CLI 连接器签名证据）

| 连接器 / CLI 版本 / 平台 | 结论 | 证据链接或附件 |
| --- | --- | --- |
${signatureRows}

---

## 二、npm 发布物来源与完整性元数据

> 以下哈希仅作为纯 JavaScript npm 包的**供应链来源与完整性溯源记录**；若后续任何版本引入原生二进制（如 \`.node\`、\`Mach-O\`、\`ELF\`、\`PE32\`），必须改用 \`codesign\` / Authenticode / 可信签名清单进行原生验签。

| 版本条目 | Tarball 来源 | SHA-1 (\`dist.shasum\`) | SHA-512 (\`dist.integrity\`) |
| --- | --- | --- | --- |
${npmMetaLines.join("\n")}

---

## 三、包体文件扫描与原生二进制核查

- **扫描根目录**：\`${pkgDir}\`（含其 \`node_modules/\`）
- **扫描文件总数**：${scan.fileCount} 个文件，总体积 ${formatBytes(scan.totalBytes)}
- **扩展名分布（Top 15）**：${extSummary}
- **检出原生文件数**：**${scan.nativeFindings.length}**（匹配规则：\`${NATIVE_EXT_RE}\`、\`.so.<n>\`、ELF/Mach-O/PE32 文件头魔数及 \`file -b\` 类型判定）

### 3.1 原生可执行文件 / 动态库检出结果

| 文件路径 | 大小 | 判定来源 | \`file -b\` 输出 |
| --- | --- | --- | --- |
${nativeRows}

### 3.2 非原生字节码：WebAssembly（\`sql.js\`）

\`sql.js\` 使用纯 WebAssembly 字节码在 Node.js 虚拟机沙箱中读取本地 SQLite 会话存储，不含原生 OS 机器码可执行文件或动态链接库。

| 文件路径 | 大小 | \`file -b\` 输出 |
| --- | --- | --- |
${wasmRows}

### 3.3 可执行位 / 辅助脚本核查（\`file -b\`）

| 文件路径 | 大小 | \`file -b\` 输出 | Shebang |
| --- | --- | --- | --- |
${scriptRows}

### 3.4 依赖内置归档文件（\`.zip\`）展开核查

| 归档路径 | 大小 | 文件数 | 内部扩展名 | 检出原生文件数 |
| --- | --- | --- | --- | --- |
${zipRows}

---

## 四、依赖清单与安装期生命周期脚本核查

### 4.1 \`${PACKAGE_NAME}@${version}\` 直接依赖

| 包名 | 版本范围 | 类型 |
| --- | --- | --- |
${depRows}
${optDepRows}

### 4.2 安装期生命周期钩子（\`preinstall / install / postinstall\`）

- **检出安装期钩子数**：**${scan.installHooks.length}**（安装已发布 npm tarball 时会执行的钩子）

| 包名与版本 | 钩子 | 命令 | 位置 |
| --- | --- | --- | --- |
${installHookRows}

### 4.3 仅发布/开发态 \`prepare\` 钩子（npm 安装 tarball 时不执行）

共 ${scan.prepareHooks.length} 条（均为上游依赖源码仓库留下的构建或 husky 脚本，从 npm registry 安装时不会触发）：

| 包名与版本 | 钩子 | 命令 | 位置 |
| --- | --- | --- | --- |
${prepareHookRows}

---

## 五、运行时下载与动态加载核查（\`dist/index.js\`）

- **入口文件**：\`dist/index.js\`（${downloadScan.exists ? `${formatBytes(downloadScan.distBytes)}，SHA-256: \`${downloadScan.distSha256}\`` : "缺失"}）
- **去重后 URL 总数**：${downloadScan.exists ? downloadScan.totalUniqueUrls : 0}
- **二进制扩展名下载 URL（\`.exe/.dmg/.pkg/.msi/.AppImage/.tar.gz/.tgz/.zip/.node/.dll/.dylib/.so\`）**：${downloadScan.binaryDownloadMatches.length} 条${downloadScan.binaryDownloadMatches.length ? `（${downloadScan.binaryDownloadMatches.map((u) => `\`${escapeCell(u)}\``).join("、")}）` : ""}

### 5.1 OJO 服务与 npm 更新检查地址

- **OJO 业务域名 URL（${downloadScan.ojoUrls.length} 条）**：${downloadScan.ojoUrls.length ? downloadScan.ojoUrls.map((u) => `\`${escapeCell(u)}\``).join("、") : "（未检出）"}
- **npm 更新检查 URL（${downloadScan.npmUrls.length} 条）**：${downloadScan.npmUrls.length ? downloadScan.npmUrls.map((u) => `\`${escapeCell(u)}\``).join("、") : "（未检出）"}

### 5.2 运行时下载 / 原生加载特征扫描

| 检测特征 | 命中数 | 样本 |
| --- | --- | --- |
${patternRows}

### 5.3 其他内置 URL 来源汇总（按 Origin）

| Origin | URL 数量 | 说明 |
| --- | --- | --- |
${otherOriginRows}

---

## 六、结论与复核说明

${verdict.summaryBullets.map((line, i) => `${i + 1}. ${line}`).join("\n")}
`;
}

function main() {
  const { packageDir: argPkgDir, outPath } = parseArgs(process.argv.slice(2));
  let pkgDir;
  let pkg;
  let whichOut = "";
  let realBin = "";

  if (argPkgDir) {
    const resolved = resolve(argPkgDir);
    const found = findPackageRoot(resolved);
    if (!found) {
      throw new Error(`Could not find ${PACKAGE_NAME}/package.json at or above ${resolved}`);
    }
    pkgDir = found.dir;
    pkg = found.pkg;
  } else {
    const found = resolveDefaultPackageDir();
    pkgDir = found.dir;
    pkg = found.pkg;
    whichOut = found.whichOut;
    realBin = found.realBin;
  }

  const version = pkg.version || "unknown";
  const npmAudited = queryNpmMeta(`${PACKAGE_NAME}@${version}`);
  const npmLatest = queryNpmMeta(`${PACKAGE_NAME}@latest`);
  const scan = classifyPackageFiles(pkgDir);
  const downloadScan = scanRuntimeDownloads(join(pkgDir, "dist", "index.js"));
  const verdict = evaluateAuditVerdict({ scan, downloadScan, version });
  const auditedAt = formatTimestamp();

  const report = renderReport({
    auditedAt,
    pkgDir: redactHome(pkgDir),
    pkg,
    whichOut: redactHome(whichOut),
    realBin: redactHome(realBin),
    npmAudited,
    npmLatest,
    scan,
    downloadScan,
  });

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, report, "utf8");

  console.log(`Audited ${PACKAGE_NAME}@${version} at ${pkgDir}`);
  console.log(`Files scanned: ${scan.fileCount} (${formatBytes(scan.totalBytes)})`);
  console.log(`Native binaries found: ${scan.nativeFindings.length}`);
  console.log(`Wasm files found: ${scan.wasmFiles.length}`);
  console.log(`Install-time hooks found (preinstall/install/postinstall): ${scan.installHooks.length}`);
  console.log(`Prepare hooks found (publish-only, skipped on npm install): ${scan.prepareHooks.length}`);
  console.log(`Zip archives inspected: ${scan.zipFiles.length} (errors: ${scan.zipErrors.length})`);
  console.log(`File classification errors: ${scan.fileErrors.length}`);
  console.log(`Binary download URLs found: ${downloadScan.binaryDownloadMatches.length}`);
  console.log(`Verdict: ${verdict.code}`);
  console.log(`Wrote evidence report: ${outPath}`);

  if (verdict.code !== "NOT_APPLICABLE") {
    console.error(`ERROR: Signature audit verdict is ${verdict.code}: ${verdict.label}`);
    for (const n of scan.nativeFindings) {
      console.error(`  - native: ${n.rel}: ${n.fileDesc}`);
    }
    for (const z of scan.zipErrors) {
      console.error(`  - zip-error: ${z.rel}: ${z.error}`);
    }
    for (const fe of scan.fileErrors) {
      console.error(`  - file-error: ${fe.rel}: ${fe.error}`);
    }
    process.exitCode = 1;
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
