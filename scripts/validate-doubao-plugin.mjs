#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..");
const DEFAULT_PLUGIN_ROOT = join(REPO_ROOT, "doubao-plugin");
const DEFAULT_ZIP_PATH = join(REPO_ROOT, "dist", "ojo-doubao-plugin.zip");

const TECH_NAME_RE = /^[a-z0-9-]+$/;
const BANNED_DISPLAY_WORDS_RE = /\b(?:mcp|cli|agent)\b|连接器|智能体/i;
const CJK_ENG_BOUNDARY_RE = /([A-Za-z0-9][\u4e00-\u9fff]|[\u4e00-\u9fff][A-Za-z0-9])/;
const EXCLUDED_TOP_ENTRIES = new Set(["project.json", ".dbx", ".agents", ".git", "node_modules", ".gitignore"]);
const EXCLUDED_NAMES = new Set([".DS_Store", "__MACOSX"]);

function utf8Bytes(str) {
  return Buffer.byteLength(str, "utf8");
}

function sha256File(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function stripAllowedInlineTokens(text) {
  return text
    .replace(/`[^`]+`/g, " ")
    .replace(/https?:\/\/[^\s)>"']+/g, " ")
    .replace(/(?:\.?\.?\/)+[^\s)>"']+/g, " ");
}

function readPngDimensions(filePath) {
  const buf = readFileSync(filePath);
  const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_SIG)) {
    return null;
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bytes: buf.length,
  };
}

function nonEmptyTrimmed(value) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function collectFiles(dir, result = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === ".dbx") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, result);
    } else if (entry.isFile()) {
      result.push(full);
    }
  }
  return result;
}

function collectPublishableFiles(rootDir, currentDir = rootDir, result = new Map()) {
  const relRoot = relative(rootDir, currentDir);
  const atRoot = relRoot === "";
  for (const entry of readdirSync(currentDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (EXCLUDED_NAMES.has(entry.name) || entry.name.startsWith("._")) continue;
    if (atRoot && EXCLUDED_TOP_ENTRIES.has(entry.name)) continue;
    const full = join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collectPublishableFiles(rootDir, full, result);
    } else if (entry.isFile()) {
      const arcName = relative(rootDir, full).split("\\").join("/");
      result.set(arcName, { path: full, size: statSync(full).size, sha256: sha256File(full) });
    }
  }
  return result;
}

export function validateDoubaoPlugin({ pluginRoot = DEFAULT_PLUGIN_ROOT, zipPath = DEFAULT_ZIP_PATH } = {}) {
  const failures = [];
  const passes = [];

  const fail = (message) => failures.push(message);
  const pass = (message) => passes.push(message);

  function assertCjkSpacing(label, text) {
    const cleaned = stripAllowedInlineTokens(text);
    const match = cleaned.match(CJK_ENG_BOUNDARY_RE);
    if (match) {
      fail(`${label}: missing half-width space between CJK and ASCII near "${match[1]}" in "${text}"`);
    }
  }

  function resolveInside(baseDir, relPath, label) {
    if (typeof relPath !== "string" || !relPath.startsWith("./")) {
      fail(`${label}: path must start with "./" (got ${JSON.stringify(relPath)})`);
      return null;
    }
    if (isAbsolute(relPath)) {
      fail(`${label}: absolute path is forbidden (${relPath})`);
      return null;
    }
    const resolved = resolve(baseDir, relPath);
    const rel = relative(baseDir, resolved);
    if (rel.startsWith("..") || isAbsolute(rel)) {
      fail(`${label}: path escapes base directory (${relPath})`);
      return null;
    }
    if (!existsSync(resolved)) {
      fail(`${label}: referenced file does not exist (${relPath} -> ${resolved})`);
      return null;
    }
    return resolved;
  }

  function validateIcon(baseDir, relPath, label) {
    const resolved = resolveInside(baseDir, relPath, label);
    if (!resolved) return;
    const dims = readPngDimensions(resolved);
    if (!dims) {
      fail(`${label}: icon is not a valid PNG (${relPath})`);
      return;
    }
    if (dims.width !== 512 || dims.height !== 512) {
      fail(`${label}: icon must be 512x512 PNG, got ${dims.width}x${dims.height} (${relPath})`);
      return;
    }
    if (dims.bytes > 500 * 1024) {
      fail(`${label}: icon exceeds 500 KB (${dims.bytes} bytes)`);
      return;
    }
    pass(`${label}: 512x512 PNG (${dims.bytes} bytes)`);
  }

  function parseSimpleFrontMatter(markdown) {
    const m = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
    if (!m) return null;
    const raw = m[1];
    const lines = raw.split(/\r?\n/);
    const data = {};
    let currentSection = null;
    for (const line of lines) {
      if (!line.trim() || line.trim().startsWith("#")) continue;
      const nested = line.match(/^  ([A-Za-z0-9_]+):\s*(.+)$/);
      if (nested && currentSection) {
        if (typeof data[currentSection] !== "object" || data[currentSection] === null) {
          data[currentSection] = {};
        }
        if (nested[1] in data[currentSection]) {
          fail(`SKILL.md front matter: duplicate key "${currentSection}.${nested[1]}"`);
        }
        data[currentSection][nested[1]] = nested[2].replace(/^['"]|['"]$/g, "");
        continue;
      }
      const top = line.match(/^([A-Za-z0-9_]+):(.*)$/);
      if (!top) {
        fail(`SKILL.md front matter: unsupported line "${line}"`);
        return null;
      }
      const key = top[1];
      const value = top[2].trim();
      if (key in data) {
        fail(`SKILL.md front matter: duplicate key "${key}"`);
      }
      if (value === "") {
        currentSection = key;
        data[key] = {};
      } else {
        currentSection = null;
        data[key] = value.replace(/^['"]|['"]$/g, "");
      }
    }
    return data;
  }

  function validateManifest() {
    const manifestPath = join(pluginRoot, "plugin.json");
    if (!existsSync(manifestPath)) {
      fail("plugin.json missing at doubao-plugin root");
      return;
    }
    let manifest;
    try {
      manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    } catch (err) {
      fail(`plugin.json is invalid JSON: ${err.message}`);
      return;
    }

    if (typeof manifest.name !== "string" || !TECH_NAME_RE.test(manifest.name) || utf8Bytes(manifest.name) >= 64) {
      fail(`plugin.json name invalid: ${JSON.stringify(manifest.name)}`);
    }
    if ("keywords" in manifest) {
      fail("plugin.json must not declare keywords");
    }
    if ("client_id" in manifest || "client_secret" in manifest) {
      fail("plugin.json must not declare fixed OAuth client credentials");
    }
    if (manifest.description !== undefined) {
      if (typeof manifest.description !== "string" || manifest.description.length > 300 || utf8Bytes(manifest.description) > 1024) {
        fail("plugin.json description exceeds limits");
      }
      assertCjkSpacing("plugin.json description", manifest.description);
    }

    const projectPath = join(pluginRoot, "project.json");
    const manifestId = nonEmptyTrimmed(manifest.id);
    if (existsSync(projectPath)) {
      try {
        const project = JSON.parse(readFileSync(projectPath, "utf8"));
        const resourceId = nonEmptyTrimmed(project?.resourceId);
        if (manifestId && resourceId && manifestId !== resourceId) {
          fail(`Bound plugin ID mismatch: plugin.json id (${manifestId}) !== project.json resourceId (${resourceId})`);
        } else if (resourceId && !manifestId) {
          fail(`Bound plugin ID mismatch: project.json has resourceId (${resourceId}) but plugin.json is missing id`);
        } else if (manifestId && !resourceId) {
          fail(`Bound plugin ID mismatch: plugin.json has id (${manifestId}) but project.json is missing resourceId`);
        }
      } catch (err) {
        fail(`project.json is invalid JSON: ${err.message}`);
      }
    }

    const ext = manifest.extensions?.["com.doubao"];
    if (!ext || typeof ext !== "object") {
      fail('plugin.json missing extensions["com.doubao"]');
      return;
    }
    if ("keywords" in ext) {
      fail('extensions["com.doubao"] must not declare keywords');
    }
    const displayNameZh = ext.displayName?.zh;
    if (typeof displayNameZh !== "string" || !displayNameZh.trim() || utf8Bytes(displayNameZh) >= 64) {
      fail("extensions['com.doubao'].displayName.zh invalid");
    } else {
      if (BANNED_DISPLAY_WORDS_RE.test(displayNameZh)) {
        fail(`plugin displayName contains banned term: ${displayNameZh}`);
      }
      assertCjkSpacing("plugin.json displayName.zh", displayNameZh);
    }

    const displayDescZh = ext.displayDescription?.zh;
    if (typeof displayDescZh !== "string" || !displayDescZh.trim() || utf8Bytes(displayDescZh) > 1024) {
      fail("extensions['com.doubao'].displayDescription.zh invalid");
    } else {
      assertCjkSpacing("plugin.json displayDescription.zh", displayDescZh);
    }

    if (typeof ext.privacyPolicyUrl !== "string" || !/^https:\/\/\S+$/.test(ext.privacyPolicyUrl)) {
      fail(`privacyPolicyUrl must be HTTPS absolute URL (got ${JSON.stringify(ext.privacyPolicyUrl)})`);
    }

    if (ext.isMinorIncluded !== "true" && ext.isMinorIncluded !== "false") {
      fail(`extensions['com.doubao'].isMinorIncluded must be "true" or "false" (got ${JSON.stringify(ext.isMinorIncluded)})`);
    }

    if (ext.pluginVisiblePlatforms !== undefined) {
      const allowedPlatforms = new Set(["pc", "web", "mobile"]);
      if (
        !Array.isArray(ext.pluginVisiblePlatforms) ||
        ext.pluginVisiblePlatforms.some((p) => typeof p !== "string" || !allowedPlatforms.has(p))
      ) {
        fail(`extensions['com.doubao'].pluginVisiblePlatforms invalid: ${JSON.stringify(ext.pluginVisiblePlatforms)}`);
      }
    }

    validateIcon(pluginRoot, ext.icon, "plugin.json icon");
    validateIcon(pluginRoot, ext.chatIcon, "plugin.json chatIcon");
    pass("plugin.json manifest & display fields valid");
  }

  function validateCliJson() {
    const cliPath = join(pluginRoot, "com.doubao", "cli.json");
    if (!existsSync(cliPath)) {
      fail("com.doubao/cli.json missing");
      return;
    }
    let cli;
    try {
      cli = JSON.parse(readFileSync(cliPath, "utf8"));
    } catch (err) {
      fail(`com.doubao/cli.json invalid JSON: ${err.message}`);
      return;
    }

    const connectors = cli?.connectors;
    if (!connectors || typeof connectors !== "object" || Array.isArray(connectors)) {
      fail("com.doubao/cli.json missing connectors object");
      return;
    }
    const keys = Object.keys(connectors);
    if (keys.length !== 1 || !TECH_NAME_RE.test(keys[0])) {
      fail(`com.doubao/cli.json must have exactly 1 valid connector key, got ${JSON.stringify(keys)}`);
      return;
    }

    const cfg = connectors[keys[0]];
    for (const field of ["install", "versionCheck", "auth", "unAuth", "status", "help"]) {
      const map = cfg[field];
      if (!map || typeof map !== "object" || Array.isArray(map)) {
        fail(`cli.json connector.${field} must be an object`);
        continue;
      }
      if (!Array.isArray(map.linux) && !Array.isArray(map.default)) {
        fail(`cli.json connector.${field} must define linux or default`);
      }
      for (const [platform, cmds] of Object.entries(map)) {
        if (!["linux", "darwin", "win32", "default"].includes(platform)) {
          fail(`cli.json connector.${field} has invalid platform key "${platform}"`);
        }
        if (!Array.isArray(cmds) || cmds.length === 0 || cmds.some((c) => typeof c !== "string" || !c.trim())) {
          fail(`cli.json connector.${field}.${platform} must be a non-empty string array`);
        }
      }
    }

    const linuxInstall = cfg.install?.linux ?? cfg.install?.default ?? [];
    if (!linuxInstall.some((cmd) => /\bnpm\s+install\s+-g\b/.test(cmd))) {
      fail("cli.json Linux/default install command must use npm install -g");
    }

    if (typeof cfg.statusMatchRegex !== "string" || !cfg.statusMatchRegex.trim()) {
      fail("cli.json statusMatchRegex missing");
    } else {
      try {
        const re = new RegExp(cfg.statusMatchRegex);
        if (!re.test('{"logged_in":true,"authenticated":true,"origin":"https://ojo.art"}')) {
          fail("cli.json statusMatchRegex failed positive sample match");
        }
        if (re.test('{"logged_in":false,"authenticated":false,"origin":"https://ojo.art","reason":"no_credentials"}')) {
          fail("cli.json statusMatchRegex matched logged_in:false negative sample");
        }
        if (re.test("")) {
          fail("cli.json statusMatchRegex matched empty string");
        }
      } catch (err) {
        fail(`cli.json statusMatchRegex invalid RegExp: ${err.message}`);
      }
    }

    pass(`com.doubao/cli.json (${keys[0]}) valid`);
  }

  function validateSkills() {
    const skillsDir = join(pluginRoot, "skills");
    if (!existsSync(skillsDir)) {
      fail("skills/ directory missing");
      return;
    }
    const topDirs = readdirSync(skillsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    if (topDirs.length < 1 || topDirs.length > 5) {
      fail(`skills/ must contain 1..5 top-level skills, found ${topDirs.length}`);
      return;
    }

    for (const dirName of topDirs) {
      const skillRoot = join(skillsDir, dirName);
      const skillMdPath = join(skillRoot, "SKILL.md");
      if (!existsSync(skillMdPath)) {
        fail(`skills/${dirName}/SKILL.md missing`);
        continue;
      }
      const content = readFileSync(skillMdPath, "utf8");
      const fm = parseSimpleFrontMatter(content);
      if (!fm) {
        fail(`skills/${dirName}/SKILL.md missing valid YAML front matter`);
        continue;
      }

      if (fm.name !== dirName || !TECH_NAME_RE.test(fm.name) || utf8Bytes(fm.name) >= 64) {
        fail(`skills/${dirName}/SKILL.md front matter name mismatch or invalid: ${fm.name}`);
      }
      if (typeof fm.description !== "string" || !fm.description.trim() || fm.description.length > 300 || utf8Bytes(fm.description) > 1024) {
        fail(`skills/${dirName}/SKILL.md description invalid or exceeds 300 chars / 1024 bytes`);
      } else {
        assertCjkSpacing(`skills/${dirName} description`, fm.description);
      }

      const md = fm.metadata;
      if (!md || typeof md !== "object") {
        fail(`skills/${dirName}/SKILL.md metadata missing`);
        continue;
      }
      if (typeof md.display_name !== "string" || !md.display_name.trim() || utf8Bytes(md.display_name) >= 64) {
        fail(`skills/${dirName} metadata.display_name invalid`);
      } else {
        if (BANNED_DISPLAY_WORDS_RE.test(md.display_name)) {
          fail(`skills/${dirName} metadata.display_name contains banned term: ${md.display_name}`);
        }
        assertCjkSpacing(`skills/${dirName} metadata.display_name`, md.display_name);
      }
      if (typeof md.display_description !== "string" || !md.display_description.trim() || utf8Bytes(md.display_description) > 1024) {
        fail(`skills/${dirName} metadata.display_description invalid`);
      } else {
        assertCjkSpacing(`skills/${dirName} metadata.display_description`, md.display_description);
      }
      validateIcon(skillRoot, md.icon, `skills/${dirName} metadata.icon`);

      const allFiles = collectFiles(skillRoot);
      let linkCount = 0;
      for (const filePath of allFiles) {
        const rel = relative(skillRoot, filePath).split("\\").join("/");
        if (rel !== "SKILL.md" && rel.endsWith("/SKILL.md")) {
          const subContent = readFileSync(filePath, "utf8");
          if (/^---\r?\n/.test(subContent)) {
            fail(`Nested sub-skill ${rel} must not contain YAML front matter`);
          }
        }
        if (extname(filePath) === ".md") {
          const mdText = readFileSync(filePath, "utf8");
          for (const match of mdText.matchAll(/\[[^\]]+\]\(([^)#\s]+)(?:#[^)\s]*)?\)/g)) {
            const target = match[1];
            if (/^[a-z]+:/i.test(target)) continue;
            linkCount += 1;
            const resolved = resolve(dirname(filePath), target);
            const relFromSkill = relative(skillRoot, resolved);
            if (relFromSkill.startsWith("..") || isAbsolute(relFromSkill)) {
              fail(`${rel}: link escapes skill root (${target})`);
            } else if (!existsSync(resolved)) {
              fail(`${rel}: broken relative link (${target})`);
            }
          }
          for (const match of mdText.matchAll(/\bnode\s+([^\s`"']+\.mjs)\b/g)) {
            const scriptRef = match[1];
            const resolved = resolve(dirname(filePath), scriptRef);
            const relFromSkill = relative(skillRoot, resolved);
            if (relFromSkill.startsWith("..") || isAbsolute(relFromSkill) || !existsSync(resolved)) {
              fail(`${rel}: broken script reference (${scriptRef})`);
            }
          }
        }
      }
      pass(`skills/${dirName} front matter, sub-skills & ${linkCount} relative links valid`);
    }
  }

  function validateSecurityHygiene() {
    const files = collectFiles(pluginRoot);
    const badPatterns = [
      { name: "localhost URL", re: /localhost:/i },
      { name: "127.0.0.1", re: /127\.0\.0\.1/ },
      { name: "client_secret", re: /\bclient_secret\b/ },
      { name: "client_id", re: /\bclient_id\b/ },
      { name: "Codex branding", re: /\bCodex\b/ },
      { name: "access-key prompt", re: /--access-key/i },
    ];

    for (const filePath of files) {
      const ext = extname(filePath);
      if (![".md", ".json", ".yaml", ".yml", ".mjs", ".js"].includes(ext)) continue;
      const rel = relative(pluginRoot, filePath).split("\\").join("/");
      const text = readFileSync(filePath, "utf8");
      for (const pattern of badPatterns) {
        if (pattern.re.test(text)) {
          fail(`Security/hygiene match (${pattern.name}) in ${rel}`);
        }
      }
    }
    pass(`Security hygiene scan clean across ${files.length} files`);
  }

  function validateZip() {
    if (!existsSync(zipPath)) {
      fail(`ZIP missing at ${zipPath}`);
      return;
    }
    const zipStat = statSync(zipPath);
    if (zipStat.size > 16 * 1024 * 1024) {
      fail(`ZIP exceeds 16 MB (${zipStat.size} bytes)`);
    }

    const pyInspect = `
import hashlib, json, sys, zipfile

zip_path = sys.argv[1]
with zipfile.ZipFile(zip_path, "r") as zf:
    bad = zf.testzip()
    if bad is not None:
        print(json.dumps({"error": f"CRC error at {bad}"}))
        sys.exit(0)
    infos = zf.infolist()
    entries = []
    for info in infos:
        sha256 = None if info.is_dir() else hashlib.sha256(zf.read(info)).hexdigest()
        entries.append({
            "name": info.filename,
            "size": info.file_size,
            "encrypted": bool(info.flag_bits & 0x1),
            "is_dir": info.is_dir(),
            "sha256": sha256,
        })
    print(json.dumps({
        "entries": entries,
        "has_plugin_json": "plugin.json" in zf.namelist(),
        "has_cli_json": "com.doubao/cli.json" in zf.namelist(),
        "has_skill_md": "skills/ojo/SKILL.md" in zf.namelist(),
    }))
`;

    const raw = execFileSync("python3", ["-c", pyInspect, zipPath], { encoding: "utf8" });
    const report = JSON.parse(raw);
    if (report.error) {
      fail(`ZIP integrity check failed: ${report.error}`);
      return;
    }

    const fileEntries = report.entries.filter((e) => !e.is_dir);
    if (report.entries.length > 1024) {
      fail(`ZIP entry count exceeds 1024 (${report.entries.length})`);
    }

    let totalUncompressed = 0;
    const seenNormalized = new Set();
    const zipFileMap = new Map();
    for (const entry of report.entries) {
      if (entry.encrypted) {
        fail(`ZIP contains encrypted entry: ${entry.name}`);
      }
      if (entry.name.startsWith("/") || entry.name.includes("..")) {
        fail(`ZIP contains unsafe path: ${entry.name}`);
      }
      if (/(?:^|\/)(?:__MACOSX|\.DS_Store|\._[^/]*|\.dbx|project\.json|\.gitignore)(?:\/|$)/.test(entry.name)) {
        fail(`ZIP contains excluded/system entry: ${entry.name}`);
      }
      const norm = entry.name.normalize("NFC").toLowerCase();
      if (seenNormalized.has(norm)) {
        fail(`ZIP contains duplicate normalized path: ${entry.name}`);
      }
      seenNormalized.add(norm);
      if (!entry.is_dir) {
        if (entry.size > 2 * 1024 * 1024) {
          fail(`ZIP entry exceeds 2 MB: ${entry.name} (${entry.size} bytes)`);
        }
        totalUncompressed += entry.size;
        zipFileMap.set(entry.name, entry);
      }
    }

    if (totalUncompressed > 8 * 1024 * 1024) {
      fail(`ZIP total uncompressed size exceeds 8 MB (${totalUncompressed} bytes)`);
    }
    if (!report.has_plugin_json) fail("ZIP root missing plugin.json");
    if (!report.has_cli_json) fail("ZIP missing com.doubao/cli.json");
    if (!report.has_skill_md) fail("ZIP missing skills/ojo/SKILL.md");

    // Verify 1:1 publishable manifest and SHA-256 content parity with pluginRoot
    const expectedFiles = collectPublishableFiles(pluginRoot);
    let parityFailures = 0;
    for (const [arcName, expected] of expectedFiles.entries()) {
      const actual = zipFileMap.get(arcName);
      if (!actual) {
        fail(`ZIP missing publishable file: ${arcName}`);
        parityFailures += 1;
      } else if (actual.sha256 !== expected.sha256) {
        fail(`ZIP entry content out of date (hash mismatch): ${arcName}`);
        parityFailures += 1;
      }
    }
    for (const arcName of zipFileMap.keys()) {
      if (!expectedFiles.has(arcName)) {
        fail(`ZIP contains stale/extra file not in pluginRoot: ${arcName}`);
        parityFailures += 1;
      }
    }

    if (parityFailures === 0) {
      pass(
        `ZIP valid & matches pluginRoot 1:1 (SHA-256): ${fileEntries.length} files, ${zipStat.size} bytes compressed, ${totalUncompressed} bytes uncompressed`
      );
    }
  }

  validateManifest();
  validateCliJson();
  validateSkills();
  validateSecurityHygiene();
  validateZip();

  return { passes, failures };
}

function main() {
  const { passes, failures } = validateDoubaoPlugin();
  for (const msg of passes) {
    console.log(`PASS: ${msg}`);
  }
  if (failures.length > 0) {
    for (const msg of failures) {
      console.error(`FAIL: ${msg}`);
    }
    process.exitCode = 1;
    return;
  }
  console.log("ALL DOUBAO PLUGIN CHECKS PASSED");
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
