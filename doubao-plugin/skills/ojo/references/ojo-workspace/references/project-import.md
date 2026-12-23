# Publish with the next CLI

Use only `@touchine-ai/ojo` 2.x. Run `node ../../../scripts/check-ojo-cli.mjs --import` and use its returned `command` for all steps. It requires capability schema `2`, generation `next`, `server.v1`, `localPrototypePublishProtocol === 1`, `project create`, `project team list/get/set`, `prototype validate`, `prototype build`, and `prototype publish`. If any required feature is missing, stop remote publication and report the gap; local analysis and conversion may continue.

Use the same explicit environment for authentication, creation, publication, and readback. For production set `OJO_SERVER_API_BASE=https://ojo.art/api/server/v1` and `OJO_AUTH_WEB_ORIGIN=https://ojo.art` for every CLI invocation. Keep credentials in the CLI.

## Validate before creation

Apply the [publication policy](../../convert-to-ojo/references/publication-policy.md) and validate the actual workspace with its native export scripts and the CLI gates:

```sh
ojo prototype validate /absolute/path/prepared-ojo --json
ojo prototype build /absolute/path/prepared-ojo --json
```

Both commands write structured JSON to `stdout` even when exiting `1` on gate failure. On **Node 20**, both `ojo prototype build` and `ojo prototype publish` (which rebuilds internally) may hit `ERR_UNKNOWN_FILE_EXTENSION` loading `rspack.config.ts`; set `NODE_OPTIONS="--import tsx"` (using the workspace's `tsx` dependency) or run under Node 22.18+/24. Only a passed build permits remote creation. If the user selected an existing project, use its exact ID; old-framework projects cannot be used as `server.v1` targets.

## Create and record the new target

For an explicitly authorized new project:

```sh
ojo project create --name "Project name" --json
```

Require `ok=true`, `serviceApi=server.v1`, and a nonempty `projectId` (camelCase). Keep `--name` within `server.v1`'s **1–20 display-width** limit (CJK counts as `2`, ASCII as `1`, roughly ≤10 Chinese characters) to avoid HTTP `400` rejections before creation. Immediately persist `projectId`, environment, source workspace, and user intent in `.ojo-next-import.json` beside the workspace before publishing.

- If the create response is interrupted or lacks an ID, inspect `ojo project list --json` (snake_case `projects[].project_id`) and resolve the exact target before creating again. Never guess from a name or create duplicates on retry.
- If create fails with `PROJECT_DEFAULT_TEAM_SETUP_FAILED`, **the project was already created**. Extract `projectId` from the error details (or `project list`), persist the receipt, and recover its Team with [Team configuration](upload-team.md) instead of calling `project create` again.
- Do not create a conversation just to obtain an empty import target. Do not reuse a legacy `.ojo-import.json` receipt as proof of a `server.v1` target.

## Verify Team before publication

Follow [Team configuration](upload-team.md). On newly created targets, `project create` already initializes **原型设计团队** and synced runtime Skills; verify via `project team get` against the catalog defaults and call `project team set --sync-skills` only if missing, mismatched, or another Team was requested. On existing targets with customized Skills, read `project team get` first and preserve the pre-existing `skillIds` unless the user asked to reset to Team defaults. Record the verified Team ID and expected runtime Skill IDs in `.ojo-next-import.json`.

## Publish and read back

```sh
ojo prototype publish /absolute/path/prepared-ojo --project-id <recordedProjectId> --json
```

This rebuilds through the CLI gates, reads the target canvas-export, uploads artifacts, and commits them to the target project. Record `projectId`, `publishId`, `workspaceHash`, and `newVersion` in the receipt. On failure, keep the recorded target and inspect its current state before retrying an uncertain commit.

Read back into a **fresh, isolated parent directory** (`workspace sync` clears `<parentDir>/<project-name>/ojo-prototype`):

```sh
ojo workspace sync <recordedProjectId> --path /absolute/path/fresh-readback-dir --json
```

Verify the returned `projectId` and downloaded workspace, pages, and snapshots against the validated input. Run `ojo project team get <recordedProjectId> --json` again to confirm Team and Skill selections survived publication. Preserving verified source workspace and Team/Skill context is required so subsequent `ojo chat` runs can operate on the published prototype.

Report publication acceptance, artifact readback, and Team verification separately from unavailable canvas verification. **Do not** send `ojo chat` automatically unless the user also asked for optimization, visual exploration, or design review.
