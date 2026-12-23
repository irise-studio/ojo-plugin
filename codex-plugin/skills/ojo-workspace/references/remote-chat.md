# Remote OJO collaboration

Use this lightweight, multi-turn protocol for from-scratch design, visual/style exploration, iterating on existing OJO projects, enriching UI states (loading, empty, error, modal/drawer), and design reviews. This workflow uses verified CLI commands only; it does not add a chat service or consume SSE.

## Verify the client and resolve the target

Run `node ../../../scripts/check-ojo-cli.mjs` and use the exact executable in its `command` field. Confirm `chat`, `query`, and `screen` pass; check `optionalChecks.chatHistory` and `optionalChecks.projectList` before calling them. Command flags and output shapes live in [CLI contract](cli-contract.md).

Resolve the project target before sending:

- **Existing project**: use the user's project ID/link, or locate it with `ojo project list --json` when `optionalChecks.projectList` is `true` (note snake_case `projects[].project_id`). Never guess an ID.
- **From-scratch design or visual exploration**: when the user clearly asks to use OJO for new prototype design or visual/style direction exploration and no project exists yet, create a project and open the first turn rather than doing visual design locally. Do **not** create a project for pure tool/capability Q&A, undecided exploration, or read-only local preflight.
- **Freshly imported local project**: only start `ojo chat` when the user requested optimization, visual exploration, or design review beyond conversion/publication. Publish-only requests stop after verified readback.

Do not omit `--project-id` accidentally: omitting it creates a new project (with the default Prototyping Team) and sends the message, using only the base CLI check (`--import` is not required for chat-driven creation). Omit `--project-id` only when the user clearly asked for a new OJO design/visual exploration project and you intentionally want creation plus the first turn in one step; use `ojo project create` (which requires `--import`) for empty prototype-import targets.

If a no-ID `ojo chat` fails partway through (because the CLI creates the project before dispatching the message and printing `projectId`):

- On `PROJECT_DEFAULT_TEAM_SETUP_FAILED`, extract the already-created `projectId` from the error details rather than creating another project.
- On an uncertain network/dispatch failure with no returned `projectId`, inspect `ojo project list --json` (`projects[].project_id`) when available to check whether the project was already created, then reconcile with `ojo query --project-id <id> --json`.
- If you cannot uniquely identify whether the target was created, **stop and ask the user**—never blindly rerun a no-ID `ojo chat` and risk duplicate projects.

## Message craft: give OJO room to explore

Keep messages short, natural, and goal-oriented—typically **1 to 3 sentences**:

- Include the **goal**, **essential context**, and **real hard constraints** only.
- **Do not** stuff CLI rules, internal build/snapshot checklists, source directory trees, or unrequested component/pixel micromanagement into `ojo chat`. Let OJO Agent lead visual exploration and propose solutions.
- Do **not** force a rigid fill-in template. These short examples show the right altitude:

| Intent | Example message |
| --- | --- |
| Visual / style exploration | "Explore 2–3 distinct visual directions for a calm, modern personal finance dashboard, focusing on clarity and hierarchy." |
| From-scratch prototype | "Design an interactive workspace prototype for a small team to track project progress and risks at a glance." |
| Existing project iteration | "Refine the home page hierarchy so new users spot the primary action faster. Keep the current brand and core flow." |
| UI state completion | "Add realistic loading, empty, and request-failure states for the order list, matching the current page style." |
| Proposal only (user requested) | "Review the current home page and suggest improvements with trade-offs. Discussion only—do not modify the prototype yet." |
| Follow-up after user choice | "Go with direction 2, keep the existing navigation, and apply it in this project." |

## Proposal vs direct execution

- **Default when goal is clear**: let OJO generate, explore visually, or update directly and iterate across turns. Do **not** force every task into "proposal first, then confirm."
- **When the user asks for a proposal/review first** (or says not to change anything yet): explicitly state that this turn is discussion/proposal only without modifying the prototype. Note that natural-language instruction is not a server-enforced read-only lock; report that boundary honestly if relevant. Wait for user confirmation before sending an implementation turn.

## Multi-turn loop

1. **Dispatch once safely**: write multi-line or user-supplied text to a temporary UTF-8 file and redirect stdin (`ojo chat --project-id <id> --json < <message-file>`), or pass structured process arguments to `--message`. Never interpolate untrusted text into a shell string. No credentials or unrelated files belong in the message. `ojo chat` continues the project's bound thread automatically.
2. **Observe with bounded polling**: `ojo chat` returns `projectId`, `projectUrl`, and `status: "running"` (no `runId`). Poll `ojo query --project-id <id> --json` with backoff (e.g., 5s, 10s, 20s, 30s), stopping on a terminal state (`success` or `fail`), required user input, or a reasonable deadline. If `chat` hits `PROJECT_RUN_ACTIVE` or an ambiguous network error, query first instead of blindly resending. On timeout, report the run as pending with `projectUrl`.
3. **Retrieve the actual reply**: never treat `statusText` as the complete assistant reply. When `optionalChecks.chatHistory` is `true`, call `ojo chat history --project-id <id> --json` (all options after `history`; see [CLI contract](cli-contract.md)). Verify the retrieved turn corresponds to your dispatched message rather than an unrelated concurrent run.
   - If `optionalChecks.chatHistory` is `false` (an older 2.x CLI), do **not** fall back to browser retrieval or invent history endpoints; report dispatch and status separately from response retrieval and note that upgrading `@touchine-ai/ojo` enables CLI history retrieval.
4. **Triage OJO's response to keep momentum**:
   - **Factual context questions** already answered by the conversation or inspected local context → send a concise follow-up turn directly.
   - **Product direction, mutually exclusive visual options, behavior tradeoffs, or unapproved scope** → present OJO's actual options/proposal (or a clearly labeled summary) and ask the user to decide before continuing.
5. **Inspect visual preview metadata when useful**: after OJO completes visual/prototype changes, optionally call `ojo screen --project-id <id> --json` to retrieve preview status and URL (`generating`, `ready`, `unavailable`, or unspecified; `url` may be absent). Skip it for pure text discussion. A preview URL is not proof of interactive verification or that the snapshot reflects the latest concurrent run.
6. **Keep attribution and failures honest**: never present agent-authored text as OJO output. If remote execution fails (for example missing workspace source or server error), diagnose and report the blocker—do **not** silently switch to editing the prototype locally without explicit user consent.

## Authentication and handoff

If `chat`, `query`, `chat history`, or `screen` returns `AUTH_REQUIRED`, follow the manual terminal login flow in [transport policy](transport-policy.md). Retry read-only calls once after confirmed login; reconcile uncertain `chat` dispatches with `query` (or `project list` first if a no-ID `chat` did not print a `projectId`) before considering a retry. Never switch projects or accounts to bypass a failure.

Report: exact `projectId` and URL, whether the message was accepted, latest-run status, whether the full reply was retrieved via `chat history`, optional `screen` status/URL, whether user decision is pending, and that interactive canvas verification remains unavailable.
