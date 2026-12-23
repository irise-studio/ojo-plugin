# OJO optimization handoff

## Trigger and four stopping boundaries

Match execution strictly to what the user asked for:

| User request | Stopping boundary |
| --- | --- |
| Analysis only / do not modify or upload | Run read-only preflight and report findings. Do not create an output workspace, emit telemetry, or upload. |
| Convert locally only | Run preflight, behavior-preserving conversion, native + CLI gate validation, and default snapshots. Stop without uploading. |
| **Convert and publish to OJO only** (no optimization/review request) | Complete conversion, validation, authorized upload, Team verification, and separate-directory readback. Return the project link and verification evidence, then **stop—never send `ojo chat` automatically**. |
| **Use OJO to optimize / explore / review a local project** | Complete conversion, validation, authorized upload, and verified readback, then **hand off to [ojo-workspace](../../ojo-workspace/SKILL.md)** so OJO Agent drives visual exploration, proposals, or design optimization via concise multi-turn `ojo chat`—do not keep editing the design locally. |

“Use OJO to optimize this local project” selects conversion preflight first for a non-OJO source; do not wait for the user to name a framework or supply a project ID before inspecting read-only. If an authoritative remote OJO project already exists for the source, check whether it should be iterated directly in `ojo-workspace` instead of re-converting.

## Preparation versus design approval

Honor the user's approval boundaries:

- Explicit upload requests or an established user preference authorize converting and uploading a behavior-preserving copy (see [publication policy](publication-policy.md)). Production (`ojo.art`) alone does not add a second confirmation.
- “Analysis only,” “do not change files,” “do not upload,” or “confirm before any execution” gates preparation too.
- When the approval boundary is ambiguous, finish read-only preflight and clarify whether preparation/upload is included before writing files or uploading.
- Do not treat an example preference or plugin installation as standing upload authorization.

## Target, Team, and remote handoff

- Follow [project import](../../ojo-workspace/references/project-import.md) for `project create`, `.ojo-next-import.json`, Team verification, `prototype publish`, and isolated-directory `workspace sync` readback.
- When the user also asked for design optimization, visual exploration, or review, hand off the verified project ID to [remote collaboration](../../ojo-workspace/references/remote-chat.md). Send a concise 1–3 sentence goal message (proposal-only only when the user asked to see a proposal before changes), retrieve the real answer via `ojo chat history`, and iterate conversationally.
- Never present agent-authored prose as OJO output. If upload or remote chat fails, report the exact blocker—do not silently rewrite the design locally without user consent.

## Routing examples

- “只给方案，不改文件，不上传” → read-only preflight only; no output directory or telemetry.
- “把这个本地站点转成 OJO 原型，别上传” → local conversion, build, and default snapshots only.
- “把这个本地项目转换并发布到 OJO（<目标或新建>）” → convert, validate, publish, verify Team and readback, and **stop** (no `ojo chat`).
- “用 OJO 优化当前本地网站” → preflight non-OJO source; once authorized upload and readback pass, hand off to `ojo-workspace` for OJO Agent dialogue.
- Existing conforming OJO workspace synced from a remote project → iterate design changes via `ojo-workspace`; use `build-irise-prototype` only for explicit local source/build work.
