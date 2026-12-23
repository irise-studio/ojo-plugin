<p align="right">
  <a href="README.md">简体中文</a> | <strong>English</strong>
</p>

# OJO Codex Plugin

This page covers the Codex plugin. Claude Code and other agents install CLI + standalone skills; see [installation by agent](../README.en.md).

## Features

The OJO plugin works directly with remote projects and can also prepare and validate prototypes locally.

- read-only compatibility preflight for non-OJO projects;
- behavior-preserving conversion of local projects based on a real OJO export;
- synchronization of a specified project's prototype workspace followed by manifest validation;
- local prototype validation and builds through the OJO export's own scripts, plus state snapshot generation and checks;
- publication of validated content to a specified OJO project only after explicit user authorization;
- Team setup and API verification for authorized imports, using the Prototyping Team by default or the Team the user specifies;
- project discovery for the current account when the installed CLI provides `ojo project list`;
- reviews or authorized work directly in the selected project via `ojo chat`, with `ojo query` reporting the latest run status. Remote reviews require no workspace sync. When the installed CLI supports it, `ojo chat history` retrieves project conversation history and the full reply; otherwise check the project conversation.

The plugin includes these skills:

| Skill | Purpose |
| --- | --- |
| `ojo-workspace` | Default entrypoint: from-scratch design, visual exploration, multi-turn remote OJO chat, workspace sync, and authorized publication |
| `convert-to-ojo` | Inspect, convert, and publish non-OJO local websites or apps; hand off to `ojo-workspace` only if optimization, visual exploration, or review is also requested |
| `build-irise-prototype` | Explicit local engineering: edit, repair, validate, and build exported OJO prototype workspaces |
| `generate-irise-snapshots` | Explicit local snapshot maintenance: generate and validate `.snapshots.json` and `blueprint.json` |

The plugin is displayed as **OJO**. Local Irise Web canvas preview is temporarily unavailable. Remote operations use verified CLI or API operations.

## Requirements

- Read access to the `irise-studio/ojo-plugin` repository;
- Node.js 20 or newer;
- automatic installation also requires npm, Git, npm/GitHub network access, and an official Codex CLI supporting `codex plugin add` (verified with `0.163.0`);
- `@touchine-ai/ojo` 2.x with server.v1 capabilities, available as `ojo` on `PATH` or selected with `OJO_CLI_BIN`;
- a valid OJO login and the relevant project permissions for synchronization, publication, remote chat, and query operations.

Install the currently verified CLI release:

```bash
npm install -g @touchine-ai/ojo@latest
```

Then verify its version and command signatures with the bundled checker:

```bash
node codex-plugin/scripts/check-ojo-cli.mjs
```

Remote workflows require the next `@touchine-ai/ojo` 2.x CLI. Import preflight (`check-ojo-cli.mjs --import`) requires server.v1 `project create` and `prototype publish` on the same executable. Missing features stop publication. Before publication the next CLI sets and verifies the requested/default Prototyping Team.

## Installation

### Automatic installation

Run:

```bash
npx -y github:irise-studio/ojo-plugin#main install --agent codex
```

The installer checks Node/Codex, installs `@touchine-ai/ojo@latest` when missing, and updates an outdated or prerelease (`beta`/`next`) global `2.x` CLI to the latest `2.x` stable release on reinstall while preserving up-to-date or newer compatible `2.x` stable releases. It then registers or refreshes this repository's marketplace, runs `codex plugin add ojo@irise-studio`, and reads back installed/enabled state. Rerunning refreshes the same source and verifies again.

Append `--dry-run` to check prerequisites and preview commands without running npm installs or marketplace writes. Login is separate. Start a new Codex task after installation; run `ojo auth login` when remote project access needs authentication.

- `OJO_CLI_BIN` selects a custom executable. Fix or unset an invalid value; the installer never overwrites it.
- Implicit CLI lookup excludes npm-injected cache and `node_modules/.bin` directories. To intentionally use a project-local CLI, set its full path in `OJO_CLI_BIN` and ensure later Codex tasks inherit that variable.
- An incompatible existing CLI requires an explicit decision to install a compatible version; the installer never silently downgrades it.
- If npm reports a permission error, fix the user's global npm directory permissions and retry. A CLI available only inside the current npx process is insufficient.
- If `ojo` is missing after npm installation, inspect `npm prefix -g` and add `<prefix>/bin` on macOS/Linux or `<prefix>` on Windows to `PATH`, then retry.
- If an existing `irise-studio` marketplace points elsewhere, installation stops before changes. Inspect `codex plugin marketplace list`. Only remove the old source manually after confirming it and its plugins are no longer needed; the installer never replaces it automatically.
- Windows, macOS, and Linux use the same installation entrypoint. Windows CI verifies first/repeat installation and the standalone checker with real Codex/OJO npm releases; isolated installation acceptance has also passed on macOS.
- On Windows, the OJO npm `.cmd` shim only locates the JavaScript bin declared by the installed OJO npm package. The checker and installer run that bin directly with Node, without interpreting batch text. Custom `OJO_CLI_BIN` values may select a JavaScript file or native executable; arbitrary `.cmd`/`.bat` wrappers are unsupported.

### Manual installation

Install and check the OJO CLI as described above, then:

1. Add this repository's marketplace from a terminal:

   ```bash
   codex plugin marketplace add irise-studio/ojo-plugin --ref main
   ```

2. With a Codex CLI supporting command-line installation, run:

   ```bash
   codex plugin add ojo@irise-studio
   ```

   Alternatively, start Codex, enter `/plugins`, select **Irise Studio**, open **OJO**, and install it.
3. Start a new task after installation so that the plugin skills are loaded.

Optional: inspect the configured marketplaces:

```bash
codex plugin marketplace list
```

To fetch a newer version from the repository, refresh the marketplace:

```bash
codex plugin marketplace upgrade irise-studio
```

## Example prompts

```text
Use OJO to inspect and convert this local website, then validate its build and state snapshots. Upload only after I confirm the target project.
```

```text
Download the prototype workspace for project <projectId> and validate its manifests without starting a local canvas.
```

```text
Ask OJO to review the current prototype directly in <project link or ID> and give me optimization suggestions only.
```

For the underlying marketplace installation model, see the [official OpenAI plugin packaging documentation](https://developers.openai.com/plugins/build/plugins).
