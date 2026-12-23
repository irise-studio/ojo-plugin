# Next CLI contract

Run `node ../../../scripts/check-ojo-cli.mjs` and use the exact executable in its `command` field, selected by `OJO_CLI_BIN` or `PATH`. Only `@touchine-ai/ojo` 2.x with capability schema `2`, generation `next`, and service API `server.v1` is supported. There is no legacy fallback.

Add `--import` before empty import-target creation (`ojo project create`), Team updates (`ojo project team`), or prototype publication (`ojo prototype publish`). Pure chat-driven creation (omitting `--project-id` on `ojo chat` for from-scratch design or visual exploration) requires only the base check. `--import` additionally requires `localPrototypePublishProtocol === 1` and help output for `project create`, `project team list/get/set`, `prototype validate`, `prototype build`, and `prototype publish`. A missing required command stops publication.

Base checks require `workspace sync`, `auth login`, `chat`, `query`, and `screen`. Optional capabilities are probed without failing older 2.x releases and reported under `optionalChecks`:

- `chatHistory`: `ojo chat history` (conversation history and full replies)
- `authStatus`: `ojo auth status` (side-effect-free session check)
- `projectList`: `ojo project list` (project discovery)
- `conversionReport`: `ojo conversion report` (non-blocking preflight telemetry)
- `prototypeValidate` / `prototypeBuild`: local server-gate validation and build (required in `--import` mode)

## Command families

- **Authentication**:
  - `ojo auth status [--local] --json` — inspect current login state (`--local` checks local credentials only).
  - `ojo auth login [--mode web|device] --json` — sign in (see [transport policy](transport-policy.md) for the `--no-open` caveat in 2.0.7).
  - `ojo auth logout --json` — clear stored local credentials.
- **Project discovery**:
  - `ojo project list [--page-size <n>] [--page-token <token>] [--favorite] --json` — list projects for the signed-in account. Note field casing: `projects[].project_id` and `next_page_token` (snake_case), whereas `project create --json` returns camelCase `projectId`.
- **Remote collaboration**:
  - `ojo chat [--project-id <id>] --message <msg> --json` (or UTF-8 stdin) — send one turn to the project's bound thread and return `projectId`, `projectUrl`, and `status: "running"`. Omitting `--project-id` creates a new project initialized with the default Prototyping Team and sends the message.
  - `ojo query --project-id <id> --json` — read the project's latest run status (`running`, `success`, `fail`, optional `statusText` and `failure`).
  - `ojo chat history --project-id <id> [--thread-id <id>] [--run-id <id> | --turn <n>] [--threads <n>] [--message-limit <n>] [--include-tools] --json` — read-only conversation retrieval. Place **all** options after `history`. `--turn <n>` selects the 1-based nth assistant turn on a single thread (cannot combine with `--run-id` or `--threads > 1`). `--message-limit 0` disables truncation.
  - `ojo screen --project-id <id> --json` — read preview image metadata (`projectId`, `projectUrl`, `status`, optional `resourceId`, optional `url`). `status` may be `generating`, `ready`, `unavailable`, or unspecified; `url` may be absent.
- **Workspace synchronization**:
  - `ojo workspace sync <projectRef> --path <parentDir> --json` — downloads the project into `<parentDir>/<project-name>/ojo-prototype`. **Warning:** sync clears/overwrites its target directory. Always use a fresh isolated parent directory for post-publish readback and never point it at unpublished local edits.
- **Publication and prototype gates (`--import`)**:
  - `ojo project create --name <name> --json` — create an empty `server.v1` project (initializes the default **原型设计团队** and synced runtime Skills; see [Team configuration](upload-team.md)). Note: `server.v1` enforces a **1–20 display-width** limit on `--name` (CJK characters count as `2`, ASCII as `1`, roughly ≤10 Chinese characters; longer names fail pre-creation with HTTP `400`).
  - `ojo project team list --json`, `ojo project team get <projectId> --json`, `ojo project team set <projectId> (--name <name> | --team-id <id>) [--sync-skills] --json`.
  - `ojo prototype validate [<workspacePath>] [--manifest-only | --prebuild] [--dist <path>] --json` — deterministic manifest/source/dist gate check.
  - `ojo prototype build [<workspacePath>] [--dist <path>] --json` — concurrent TypeScript and Rspack gate build with atomic `dist` promotion. On **Node 20**, if loading `rspack.config.ts` fails with `ERR_UNKNOWN_FILE_EXTENSION` (the gate runs `pnpm exec rspack build` without `tsx`), retry with `NODE_OPTIONS="--import tsx"` (when `tsx` is installed in the workspace) or use Node 22.18+/24.
  - `ojo prototype publish [<workspacePath>] --project-id <id> [--dist <path>] --json` — rebuild, validate, upload, and commit prototype artifacts (see [publication](project-import.md)); on Node 20 the internal rebuild may need `NODE_OPTIONS="--import tsx"` for `rspack.config.ts`.
- **Preflight telemetry (optional, non-blocking)**:
  - `ojo conversion report <eventFile> --json` — sends the bounded preflight schema; disabled by `OJO_CONVERSION_TELEMETRY=off` or `DO_NOT_TRACK=1`.

## Output and exit-code contract

Most `--json` commands write one JSON object to `stdout` on exit `0`, and on failure exit `1` with either a JSON error envelope (`error.code`, `error.message`, `error.source`) or a CLI usage error on `stderr`.

Important exceptions:

- `ojo auth status --json` exits `0` even when unauthenticated (`{"logged_in":false,"authenticated":false,"origin":"...","reason":"no_credentials"|"session_expired"}`); network/server failures exit `1`.
- `ojo auth login --json` streams multi-line JSON lifecycle events during login.
- `ojo prototype validate --json` and `ojo prototype build --json` exit `1` on gate failure while writing the structured phase/error JSON result (`ok: false`, `status: "failed"`, `phases: [...]`) to **`stdout`**. Parse `stdout` rather than assuming all failures are on `stderr`.
