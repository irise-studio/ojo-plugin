---
name: convert-to-ojo
description: Check, convert, and publish local non-OJO websites or apps into editable OJO prototypes, or prepare them before OJO optimization, visual exploration, or design review (用 OJO 优化、美化、改版、评审或转换发布本地项目). Preflight read-only first, preserve behavior using a real OJO export, validate and publish when authorized, and hand off to ojo-workspace only if optimization, visual exploration, or review was also requested.
---

# Convert a local project to OJO

Follow [CLI and API only](../ojo-workspace/references/transport-policy.md). Browser automation and local canvas preview (`ojo workspace dev`) are prohibited. Resolve sibling links relative to this file; no production scaffold is bundled.

## 1. Determine intent and stopping boundary

Read [optimization handoff](references/optimization-handoff.md) before mutating files or uploading. Stop cleanly at what the user asked for:

- **Analysis / preflight only**: read-only inspection; no output directory, telemetry event, or upload.
- **Local conversion only**: convert, validate, and build baseline snapshots; do not upload.
- **Convert and publish only**: complete authorized publication, Team verification, and isolated-directory readback, then **stop—never send `ojo chat` automatically**.
- **Use OJO to optimize, visually explore, or review a local project**: after authorized publication and readback, hand off to [ojo-workspace](../ojo-workspace/SKILL.md) so OJO Agent leads visual exploration, design review, or optimization via concise remote chat rather than editing design locally.

If an authoritative remote OJO project already exists for this app, confirm whether to iterate directly via `ojo-workspace` instead of re-converting.

## 2. Read-only preflight and telemetry

Run [conversion preflight](references/preflight.md) before creating `<source-name>-ojo`, installing dependencies, or editing source. Classify the project as **ready**, **adaptation_required**, or **unsupported** based on real source evidence (never dependency names alone).

- `ready`: proceed within the authorized request.
- `adaptation_required`: proceed with understood, behavior-preserving adaptations; stop only dependent work when required facts or lossy choices need user input.
- `unsupported`: stop conversion and publication; explain the exact blocker without generating placeholders or dropping behavior.

For an actual conversion attempt (including `unsupported` before stopping), send one non-blocking initial event via [preflight telemetry](references/preflight-telemetry.md), honoring opt-outs. Analysis-only questions emit no event.

## 3. Obtain a working scaffold and inventory

Read [export compatibility](references/export-compatibility.md), [React + Vite adaptation](references/react-vite.md), and [build gate checklist](../build-irise-prototype/references/generate-prototype-build-gate.md).

- A user-supplied real OJO export takes precedence over cached workspaces. If an explicit OJO project supplies the scaffold, sync it via [ojo-workspace](../ojo-workspace/SKILL.md) into a separate staging folder (never over source or output).
- Default output is a sibling directory `<source-name>-ojo` with `conversion-report.md` (provenance, route-to-page map, adaptations, unresolved items, validation evidence). Never overwrite a nonempty destination or modify source unless authorized.
- If no usable export/runtime contract exists, finish the inventory and report conversion as incomplete; never fabricate a dummy template.

## 4. Convert, validate, and build default snapshots

- **Preserve behavior and contracts**: copy only required source/config/assets (exclude secrets, `.git`, caches, `node_modules`). Keep root workspace package names/lockfile and add only needed dependencies. Map distinct primary routes and state-driven sidebar destinations to stable lowercase page IDs with one flat `prototype/src/pages/<page_id>.page.tsx` entry per page, aligned manifests, and `app.json.entryPage` (plus `pages` when required by the gate). Reuse the export's theme source (generating any gate copy deterministically) and Zustand wrapper `set` protection (never bypass via external `store.setState`).
- **Validate with native scripts and CLI gates**: run the export's own checked-in package-manager typecheck, build, manifest/template tests, and `build:bundle` (confirm every declared page emitted—zero-exit skips are failures). Also run `node ../../scripts/check-ojo-cli.mjs`; when `prototypeValidate` / `prototypeBuild` are available (2.0.7+), run `ojo prototype validate <output> --json` and `ojo prototype build <output> --json` (structured failure JSON prints to `stdout` on exit `1`; on **Node 20**, if `rspack.config.ts` hits `ERR_UNKNOWN_FILE_EXTENSION`, retry with `NODE_OPTIONS="--import tsx"` or use Node 22.18+/24). Rebuild after changes; never patch `dist`.
- **Default page snapshots**: unless the user explicitly asked to omit snapshots, invoke [generate-irise-snapshots](../generate-irise-snapshots/SKILL.md) to add at least one source-backed default snapshot per declared page, reconcile with the export's snapshot consumer, run the snapshot gate, and rebuild once more to verify blueprint survival.

## 5. Authorized publication and optional handoff

Follow [publication policy](references/publication-policy.md), [project import](../ojo-workspace/references/project-import.md), and [Team configuration](../ojo-workspace/references/upload-team.md) when upload is authorized (run `node ../../scripts/check-ojo-cli.mjs --import`, verify Team, publish, and read back into a fresh isolated directory).

- **Publish-only request**: return the output path, page mapping, validation/snapshot evidence, `projectId`/URL, and readback/Team verification—then stop.
- **Optimization, visual exploration, or review request**: hand off the verified `projectId` to [ojo-workspace](../ojo-workspace/SKILL.md) for concise multi-turn OJO Agent collaboration.

Keep export alignment, local build/snapshot checks, publication/Team readback, and unavailable canvas verification strictly separate in the final report and `conversion-report.md`.
