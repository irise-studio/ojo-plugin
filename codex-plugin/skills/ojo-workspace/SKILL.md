---
name: ojo-workspace
description: Default entrypoint for OJO design collaboration and project management. Use for from-scratch prototyping, visual/style exploration, iterating on existing OJO projects, enriching UI states (loading/empty/error/modals), design reviews, listing projects, fetching preview screens, syncing workspaces, and authorized publication (用 OJO 从零设计、视觉探索、改版优化项目、完善页面状态、查看项目列表与预览图、同步或发布原型). Browser automation and local canvas preview are disabled.
---

# OJO Workspace

Follow [CLI and API only](references/transport-policy.md) for all operations. Browser automation and local Irise Web canvas startup (`ojo workspace dev`) are prohibited.

## Core principles

1. **OJO-first remote collaboration**: From-scratch design, visual/style direction exploration, existing project iteration, UI state enrichment, and design reviews default to collaborating with the remote OJO Agent via `ojo chat`. Do **not** auto-sync source or edit prototype code locally for design tasks. If a remote call fails, diagnose and report the blocker—never silently fall back to local rewriting without user consent.
2. **Project creation boundary**: Clear requests to design from scratch or explore visual/style directions with OJO authorize creating a project when no target exists yet. Do **not** create a project for pure tool/capability Q&A, undecided exploration, or read-only local preflight.
3. **Lightweight multi-turn dialogue**: Keep `ojo chat` messages short, natural, and goal-oriented (typically 1–3 sentences). Do not stuff CLI instructions, internal checklists, or unrequested micromanagement into OJO; iterate across turns and escalate direction tradeoffs to the user. See [remote collaboration](references/remote-chat.md).

## Task routing

| User intent | Workflow |
| --- | --- |
| From-scratch design, visual/style exploration, iterating on an OJO project, enriching UI states, design review | Stay here: [remote collaboration](references/remote-chat.md) |
| Check, convert, publish, or optimize a non-OJO local website/app | Route to [convert-to-ojo](../convert-to-ojo/SKILL.md) (hand back here after publish only if optimization, visual exploration, or review was also requested) |
| Explicit local edits to an OJO export's source, manifest, or build errors | Route to [build-irise-prototype](../build-irise-prototype/SKILL.md) |
| Explicit local `.snapshots.json` / `blueprint.json` generation or repair | Route to [generate-irise-snapshots](../generate-irise-snapshots/SKILL.md) |

## Supported CLI

Run `node ../../scripts/check-ojo-cli.mjs` and use the exact executable in its `command` field (`@touchine-ai/ojo` 2.x, `server.v1`; override via `OJO_CLI_BIN`). Pure remote chat (including omitting `--project-id` on `ojo chat` for new design/visual exploration) uses this base check; add `--import` before empty import-target creation (`project create`), Team changes, or prototype publication. Install a missing CLI with `npm install -g @touchine-ai/ojo@latest`.

| Task | Command | Reference |
| --- | --- | --- |
| Check login / sign in | `ojo auth status [--local] --json` / `ojo auth login [--mode web\|device] --json` | [transport policy](references/transport-policy.md) |
| Find projects | `ojo project list [--page-size <n>] [--favorite] --json` (`projects[].project_id`) | [CLI contract](references/cli-contract.md) |
| Send turn / poll / read reply | `ojo chat [--project-id <id>] --message <msg> --json` / `ojo query --project-id <id> --json` / `ojo chat history --project-id <id> --json` | [remote collaboration](references/remote-chat.md) |
| Fetch preview metadata | `ojo screen --project-id <id> --json` | [CLI contract](references/cli-contract.md) |
| Sync workspace (overwrites target!) | `ojo workspace sync <projectRef> --path <freshParentDir> --json` | [CLI contract](references/cli-contract.md) |
| Create, verify Team, publish | `ojo project create` / `ojo project team get\|set` / `ojo prototype publish` | [project import](references/project-import.md), [Team config](references/upload-team.md) |

See [CLI contract](references/cli-contract.md) for optional capability checks (`chatHistory`, `authStatus`, `projectList`, `conversionReport`, `prototypeValidate`, `prototypeBuild`), flags, and stdout/stderr exit-code exceptions (`auth status` exit `0` when logged out; `prototype validate/build` failure JSON on `stdout`).

## Disabled canvas and handoff

Do not request an `irise-web` checkout, run `ojo workspace dev`, or return localhost canvas URLs. Always keep remote dispatch/reply status, preview metadata (`screen`), local build/snapshot checks, publish/Team readback, and unavailable interactive canvas verification separate.

Report: CLI version, environment, exact `projectId` and URL, remote run/history/`screen` results (or sync/publish/Team readback when applicable), and any pending user decision.
