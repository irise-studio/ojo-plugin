---
name: build-irise-prototype
description: Local engineering workflow for OJO-conforming prototype workspaces. Use only when the user explicitly asks to edit exported prototype source locally, run offline builds, troubleshoot manifest/TypeScript/Rspack gate failures, or during convert-to-ojo onboarding (本地校验、构建或按明确要求修改 OJO 导出原型源码与门禁). Route ordinary design/page iterations on OJO projects to ojo-workspace.
---

# Build an OJO prototype

Follow [CLI and API only](../ojo-workspace/references/transport-policy.md). Browser automation and local canvas preview (`ojo workspace dev`) are prohibited.

Use this skill only for explicit local engineering, build troubleshooting, offline edits, or `convert-to-ojo` onboarding. For ordinary design changes, visual exploration, or page iteration on an OJO project, route to [ojo-workspace](../ojo-workspace/SKILL.md) so OJO Agent drives the work remotely.

Read [generate_prototype gate contract](references/generate-prototype-build-gate.md) before editing. This skill ends with validated build artifacts; when local state-page snapshot files are explicitly in scope, hand off to [generate-irise-snapshots](../generate-irise-snapshots/SKILL.md).

## Bootstrap

1. Resolve an existing workspace containing `prototype/package.json` or a prototype root with its build configuration.
2. Inspect root and prototype `package.json`, lockfile, workspace config, and scripts before selecting commands.
3. If asked to download a project first, run `node ../../scripts/check-ojo-cli.mjs` and sync into a fresh isolated parent directory (`ojo workspace sync <projectId> --path <freshParentDir> --json`; note `sync` clears its target directory). Handle `AUTH_REQUIRED` via [transport policy](../ojo-workspace/references/transport-policy.md).

## Manifest and source checks

Verify agreement across separate authorities before editing: page manifests under `prototype/delivery/artifacts/page-manifests/`, shared component requirements, page entries/source under `prototype/src/pages/`, `prototype/src/data/app.json` (`entryPage`), and export-defined theme, store, snapshot, and blueprint artifacts.

Preserve the export's source layout and build pipeline. Keep meaningful business state in real stores, wire working navigation, and never ship empty handlers, placeholders, fabricated URLs, TODO markers, or hand-edited `dist` files.

## Validate and build

1. Install dependencies from the checked-in lockfile with the matching package manager. Do not upgrade packages just to silence errors.
2. Run every applicable export script (typecheck, tests, manifest/template checks, prototype build, and `build:bundle`), using staging output such as `IRISE_BUILD_OUTPUT_DIR` when supported before promoting stable `dist`.
3. When supported by the verified CLI (`node ../../scripts/check-ojo-cli.mjs`), also run the deterministic CLI gates:
   - `ojo prototype validate <workspacePath> [--manifest-only | --prebuild] [--dist <path>] --json`
   - `ojo prototype build <workspacePath> [--dist <path>] --json` (on **Node 20**, if `rspack.config.ts` hits `ERR_UNKNOWN_FILE_EXTENSION`, retry with `NODE_OPTIONS="--import tsx"` or use Node 22.18+/24)
   Both emit structured phase/error JSON to **`stdout`** even when exiting `1` on failure (see [CLI contract](../ojo-workspace/references/cli-contract.md)).
4. Verify actual outputs—not exit codes alone: one compiled entry per declared page, resolved manifest/theme/store/snapshot refs, no source-only or root-absolute package imports, expected HTML frames and `dist/data/app.json`, and no silently skipped page-bundle entries.
5. Rerun applicable checks after any source, metadata, or snapshot change.

## Authorized upload

For an explicitly authorized upload, run `node ../../scripts/check-ojo-cli.mjs --import` and follow [project import](../ojo-workspace/references/project-import.md) and [Team configuration](../ojo-workspace/references/upload-team.md). Keep local build evidence, remote publication/readback evidence, and unavailable canvas verification separate.
