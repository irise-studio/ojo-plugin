---
name: generate-irise-snapshots
description: Generate, validate, and materialize local Irise state-page snapshot JSON (.snapshots.json) and blueprint.json from an already built prototype. Use only for explicit local snapshot/blueprint file maintenance or convert-to-ojo baseline snapshots (本地生成、校验或修复页面状态快照 .snapshots.json 与 blueprint.json). Route ordinary UI state design requests (loading/empty/error/modals) to ojo-workspace.
---

# Generate Irise Snapshots

Follow [CLI and API only](../ojo-workspace/references/transport-policy.md). Browser automation and local canvas preview (`ojo workspace dev`) are prohibited.

Use this skill only for explicit local `.snapshots.json` / `blueprint.json` maintenance or when `convert-to-ojo` generates baseline snapshots after its initial build. Ordinary requests to design or improve loading, empty, error, or modal UI states in an OJO project belong in [ojo-workspace](../ojo-workspace/SKILL.md) (remote OJO Agent).

Read [generate_state_page contract](references/generate-state-page-contract.md) before editing snapshot files.

## Boundary

- Require an already implemented, compiled prototype. Run [build-irise-prototype](../build-irise-prototype/SKILL.md) first if source or `dist` is missing or stale.
- Owns renderable UI state JSON only—not screenshots, canvas exports, page planning, or remote publishing.
- Keep source read-only during extraction unless a required visible state has no real store/query field; after a focused page-local repair, rebuild before continuing.

## Discover and extract

1. Read the ordered page set from `prototype/delivery/artifacts/page-manifests/<page_id>.json` (never infer from existing snapshot files) and inspect `prototype/delivery/artifacts/page-stages/<page_id>.json` when present (`state_contract.expected_states` with `required != false` are mandatory).
2. Process independent pages concurrently when parallel work is available.
3. For each page, inspect its source, page-local store, selectors, actions, and query-param bridge:
   - Keep only meaningful visible branches (normal content, empty/error/loading/success, page-level modal/drawer, material expansion/selection/filter/tab states).
   - Exclude scroll/viewport position, hover/focus/animation, timers, lifecycle/debug flags, no-op drafts, and marker-only fields.
   - Collapse duplicates/aliases; do not emit a Cartesian product.
   - Write one complete file: `prototype/src/pages/<page_id>/states/<page_id>.snapshots.json`.
   - Preserve required expected-state labels exactly in `name` (or as exact substring) without inventing unsupported keys.
   - Put the data-rich normal render at `snapshots[0]`; if any snapshot sets a blocking flag `true`, set that same field `false` in every normal snapshot.

## Validate and materialize

Resolve the script relative to this `SKILL.md` and run the read-only gate first:

```bash
node scripts/build-local-snapshots.mjs <workspacePath> --validate-only --json
```

Require `protocol=generate-state-page-build-gate.v1`, `protocolVersion=1`, and `status=passed`. Fix structured errors in the named page snapshot rather than parsing prose or bypassing checks.

Once stable `dist` is current, materialize the blueprint atomically:

```bash
node scripts/build-local-snapshots.mjs <workspacePath> --dist <stableDistPath> --json
```

This requires one compiled `<page_id>.html` per declared page and writes only `<stableDistPath>/data/blueprint.json` in manifest stage order. A failed gate leaves the prior blueprint untouched.

## Failure handling and preview restriction

- Missing/stale frame: return to `build-irise-prototype`; do not edit `dist` HTML.
- Unknown `state` key or unimplemented required state: map to a real page-consumed field or surface the gap instead of fabricating markers or duplicate `{}`.
- Duplicate id/name/state or blocking interlock error: collapse duplicates and explicitly set blocking flags `false` in normal snapshots.
- Do not run `ojo workspace dev`, call `state-page-revision`, emit remote `set_prototype`, or upload snapshots from this skill. Report the passing snapshot gate and materialized blueprint separately from unavailable interactive canvas verification.
