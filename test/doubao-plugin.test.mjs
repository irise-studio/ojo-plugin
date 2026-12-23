import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { evaluateAuditVerdict, renderReport } from "../scripts/audit-cli-signature.mjs";
import { buildDoubaoPlugin, transformSkillMarkdown } from "../scripts/build-doubao-plugin.mjs";
import { validateDoubaoPlugin } from "../scripts/validate-doubao-plugin.mjs";

const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const CODEX_PLUGIN_ROOT = join(REPO_ROOT, "codex-plugin");
const SOURCE_ICON = join(REPO_ROOT, "assets", "doubao-logo.png");

function withTempDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), "ojo-doubao-test-"));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function hasPython3() {
  try {
    execFileSync("python3", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function writePythonZip(sourceRoot, outputZip) {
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
            full = os.path.join(root, fname)
            arc = fname if rel_root == "." else os.path.join(rel_root, fname).replace(os.sep, "/")
            zf.write(full, arc)
`;
  execFileSync("python3", ["-c", pyScript, sourceRoot, outputZip], { stdio: "pipe" });
}

test("buildDoubaoPlugin preserves .dbx state and existing files when icon generation fails", () => {
  withTempDir((tmp) => {
    const outDir = join(tmp, "doubao-plugin");
    const zipPath = join(tmp, "dist", "ojo-doubao-plugin.zip");
    mkdirSync(join(outDir, ".dbx"), { recursive: true });
    writeFileSync(join(outDir, ".dbx", "state.json"), '{"token":"local-marker"}', "utf8");
    writeFileSync(join(outDir, ".gitignore"), "/.dbx/\n!/project.json\n", "utf8");
    writeFileSync(
      join(outDir, "project.json"),
      JSON.stringify({ publicationType: "PUBLIC", resourceType: "plugin", resourceId: "123" }),
      "utf8"
    );
    writeFileSync(
      join(outDir, "plugin.json"),
      JSON.stringify({ name: "ojo", id: "123" }),
      "utf8"
    );

    assert.throws(
      () =>
        buildDoubaoPlugin({
          codexPluginRoot: CODEX_PLUGIN_ROOT,
          doubaoPluginRoot: outDir,
          zipPath,
          resizeIcon: () => {
            throw new Error("sips unavailable");
          },
          buildZip: (_src, dest) => writeFileSync(dest, "dummy"),
        }),
      /sips unavailable/
    );

    assert.equal(readFileSync(join(outDir, ".dbx", "state.json"), "utf8"), '{"token":"local-marker"}');
    assert.equal(JSON.parse(readFileSync(join(outDir, "project.json"), "utf8")).resourceId, "123");
    assert.equal(JSON.parse(readFileSync(join(outDir, "plugin.json"), "utf8")).id, "123");
    assert.equal(existsSync(zipPath), false);
  });
});

test("buildDoubaoPlugin preserves bound plugin id & resourceId and rejects mismatch", () => {
  withTempDir((tmp) => {
    const outDir = join(tmp, "doubao-plugin");
    const zipPath = join(tmp, "dist", "ojo-doubao-plugin.zip");
    mkdirSync(join(outDir, ".dbx"), { recursive: true });
    writeFileSync(join(outDir, ".dbx", "keep.txt"), "ok", "utf8");
    writeFileSync(join(outDir, ".gitignore"), "/.dbx/\n!/project.json\n", "utf8");
    writeFileSync(
      join(outDir, "project.json"),
      JSON.stringify({ publicationType: "PUBLIC", resourceType: "plugin", resourceId: "7721714244906994994" }),
      "utf8"
    );
    writeFileSync(
      join(outDir, "plugin.json"),
      JSON.stringify({ name: "ojo", id: "7721714244906994994" }),
      "utf8"
    );

    const seenIconSources = [];
    const result = buildDoubaoPlugin({
      codexPluginRoot: CODEX_PLUGIN_ROOT,
      doubaoPluginRoot: outDir,
      zipPath,
      resizeIcon: (src, dest) => {
        seenIconSources.push(src);
        mkdirSync(join(dest, ".."), { recursive: true });
        copyFileSync(SOURCE_ICON, dest);
      },
      buildZip: (_src, dest) => writeFileSync(dest, "stub-zip"),
    });

    assert.deepEqual(seenIconSources, [SOURCE_ICON, SOURCE_ICON, SOURCE_ICON]);
    assert.equal(result.boundId, "7721714244906994994");
    assert.equal(JSON.parse(readFileSync(join(outDir, "plugin.json"), "utf8")).id, "7721714244906994994");
    assert.equal(JSON.parse(readFileSync(join(outDir, "project.json"), "utf8")).resourceId, "7721714244906994994");
    assert.equal(readFileSync(join(outDir, ".dbx", "keep.txt"), "utf8"), "ok");
    assert.equal(readFileSync(join(outDir, ".gitignore"), "utf8"), "/.dbx/\n!/project.json\n");

    // Mutate plugin.json id to mismatch project.json resourceId and ensure build refuses
    writeFileSync(
      join(outDir, "plugin.json"),
      JSON.stringify({ name: "ojo", id: "999" }),
      "utf8"
    );
    assert.throws(
      () =>
        buildDoubaoPlugin({
          codexPluginRoot: CODEX_PLUGIN_ROOT,
          doubaoPluginRoot: outDir,
          zipPath,
          resizeIcon: (_src, dest) => copyFileSync(SOURCE_ICON, dest),
          buildZip: (_src, dest) => writeFileSync(dest, "stub-zip"),
        }),
      /Bound plugin ID mismatch/
    );
  });
});

test("validateDoubaoPlugin detects stale/missing-file ZIP and ID mismatch", { skip: !hasPython3() }, () => {
  withTempDir((tmp) => {
    const pluginDir = join(tmp, "doubao-plugin");
    const zipPath = join(tmp, "dist", "ojo-doubao-plugin.zip");

    buildDoubaoPlugin({
      codexPluginRoot: CODEX_PLUGIN_ROOT,
      doubaoPluginRoot: pluginDir,
      zipPath,
      resizeIcon: (_src, dest) => {
        mkdirSync(join(dest, ".."), { recursive: true });
        copyFileSync(SOURCE_ICON, dest);
      },
      buildZip: writePythonZip,
    });

    // Inject a brand new script into skills/ojo/scripts without rebuilding the ZIP
    const extraScript = join(pluginDir, "skills", "ojo", "scripts", "extra-new.mjs");
    writeFileSync(extraScript, "export const added = true;\n", "utf8");
    // Modify plugin.json content so hash also diverges
    const manifestPath = join(pluginDir, "plugin.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    manifest.id = "123456";
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");

    const { failures } = validateDoubaoPlugin({ pluginRoot: pluginDir, zipPath });
    assert.ok(failures.some((msg) => msg.includes("ZIP missing publishable file: skills/ojo/scripts/extra-new.mjs")));
    assert.ok(failures.some((msg) => msg.includes("ZIP entry content out of date (hash mismatch): plugin.json")));
    assert.ok(failures.some((msg) => msg.includes("Bound plugin ID mismatch")));
  });
});

function makeBaseScan(overrides = {}) {
  return {
    fileCount: 100,
    totalBytes: 1024,
    extCounts: [[".js", 100]],
    nativeFindings: [],
    wasmFiles: [{ rel: "node_modules/sql.js/dist/sql-wasm.wasm", size: 100, fileDesc: "WebAssembly" }],
    scriptOrExecCandidates: [],
    installHooks: [],
    prepareHooks: [],
    zipFiles: [{ rel: "node_modules/sql.js/dist/sqljs-wasm.zip", size: 200, status: "checked", entryCount: 2, nativeInZip: [], exts: [".js", ".wasm"], error: null }],
    zipErrors: [],
    fileErrors: [],
    ...overrides,
  };
}

function makeBaseDownloadScan(overrides = {}) {
  return {
    exists: true,
    distBytes: 1024,
    distSha256: "abc",
    totalUniqueUrls: 2,
    ojoUrls: ["https://ojo.art"],
    npmUrls: ["https://registry.npmjs.org/@touchine-ai/ojo/latest"],
    binaryDownloadMatches: [],
    otherOrigins: [],
    patternHits: [],
    ...overrides,
  };
}

function renderFixture(scan, downloadScan) {
  return renderReport({
    auditedAt: "2026-12-21 16:00",
    pkgDir: "~/lib/node_modules/@touchine-ai/ojo",
    pkg: { version: "2.0.7", dependencies: {}, optionalDependencies: {} },
    whichOut: "~/bin/ojo",
    realBin: "~/lib/node_modules/@touchine-ai/ojo/dist/index.js",
    npmAudited: { ok: false, error: "offline" },
    npmLatest: { ok: false, error: "offline" },
    scan,
    downloadScan,
  });
}

test("signature audit verdict and rendered report stay consistent across NOT_APPLICABLE, FAIL, and BLOCKED", () => {
  // 1. Clean scan -> NOT_APPLICABLE
  const cleanScan = makeBaseScan();
  const cleanDownload = makeBaseDownloadScan();
  const cleanVerdict = evaluateAuditVerdict({ scan: cleanScan, downloadScan: cleanDownload, version: "2.0.7" });
  assert.equal(cleanVerdict.code, "NOT_APPLICABLE");
  const cleanReport = renderFixture(cleanScan, cleanDownload);
  assert.match(cleanReport, /\*\*原生签名不适用\*\*/);

  // 2. Native binary detected -> FAIL (never claims 0 native binaries or N/A)
  const nativeScan = makeBaseScan({
    nativeFindings: [{ rel: "node_modules/foo/addon.node", size: 4096, magic: "Mach-O", hasNativeExt: true, fileDesc: "Mach-O 64-bit bundle" }],
  });
  const nativeVerdict = evaluateAuditVerdict({ scan: nativeScan, downloadScan: cleanDownload, version: "2.0.7" });
  assert.equal(nativeVerdict.code, "FAIL");
  const nativeReport = renderFixture(nativeScan, cleanDownload);
  assert.match(nativeReport, /addon\.node/);
  assert.doesNotMatch(nativeReport, /0 个 Mach-O \/ ELF \/ PE32/);
  assert.doesNotMatch(nativeReport, /\|\s*\*\*原生签名不适用\*\*\s*\|/);

  // 3. Unreadable ZIP archive -> BLOCKED (never reports 0 native files inside archive or N/A)
  const zipErrScan = makeBaseScan({
    zipFiles: [{ rel: "node_modules/sql.js/dist/sqljs-wasm.zip", size: 200, status: "error", entryCount: null, nativeInZip: [], exts: [], error: "python3 ENOENT" }],
    zipErrors: [{ rel: "node_modules/sql.js/dist/sqljs-wasm.zip", size: 200, status: "error", entryCount: null, nativeInZip: [], exts: [], error: "python3 ENOENT" }],
  });
  const zipErrVerdict = evaluateAuditVerdict({ scan: zipErrScan, downloadScan: cleanDownload, version: "2.0.7" });
  assert.equal(zipErrVerdict.code, "BLOCKED");
  const zipErrReport = renderFixture(zipErrScan, cleanDownload);
  assert.match(zipErrReport, /核查未完成/);
  assert.doesNotMatch(zipErrReport, /\|\s*\*\*原生签名不适用\*\*\s*\|/);

  // 4. Runtime binary download URL -> BLOCKED
  const binDlScan = makeBaseDownloadScan({ binaryDownloadMatches: ["https://example.com/tool.exe"] });
  const binDlVerdict = evaluateAuditVerdict({ scan: cleanScan, downloadScan: binDlScan, version: "2.0.7" });
  assert.equal(binDlVerdict.code, "BLOCKED");
  const binDlReport = renderFixture(cleanScan, binDlScan);
  assert.match(binDlReport, /tool\.exe/);
  assert.doesNotMatch(binDlReport, /\|\s*\*\*原生签名不适用\*\*\s*\|/);
});

test("transformSkillMarkdown rewrites OJO-AUTH-FLOW markers and fails closed when anchors are missing", () => {
  const transportPath = join(CODEX_PLUGIN_ROOT, "skills", "ojo-workspace", "references", "transport-policy.md");
  const transformed = transformSkillMarkdown(
    "ojo-workspace/references/transport-policy.md",
    readFileSync(transportPath, "utf8")
  );
  assert.match(transformed, /Doubao CLI connector authorization/);
  assert.doesNotMatch(transformed, /OJO-AUTH-FLOW:START|OJO-AUTH-FLOW:END/);
  assert.throws(
    () => transformSkillMarkdown("ojo-workspace/references/transport-policy.md", "missing markers"),
    /OJO-AUTH-FLOW/
  );
  assert.throws(
    () => transformSkillMarkdown("generate-irise-snapshots/SKILL.md", "missing script ref"),
    /build-local-snapshots\.mjs/
  );
});

test("audit-cli-signature executes when invoked through a symlink", (t) => {
  withTempDir((tmp) => {
    const linkPath = join(tmp, "audit-cli-signature-link.mjs");
    try {
      symlinkSync(join(REPO_ROOT, "scripts", "audit-cli-signature.mjs"), linkPath);
    } catch (err) {
      if (err && (err.code === "EPERM" || err.code === "EACCES")) {
        t.skip("symlink creation not permitted in this environment");
        return;
      }
      throw err;
    }
    const output = execFileSync(process.execPath, [linkPath, "--help"], { encoding: "utf8" });
    assert.match(output, /Usage: node scripts\/audit-cli-signature\.mjs/);
  });
});
