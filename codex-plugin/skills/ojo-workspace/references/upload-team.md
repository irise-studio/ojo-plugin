# Set and verify the upload Team

Use the same CLI verified by `node ../../../scripts/check-ojo-cli.mjs --import` and the same explicit `server.v1` environment as project creation and publication.

Default new upload targets to **原型设计团队** unless the user selects another Team. Preserve explicit Team choices on existing projects. Resolve the exact name or catalog ID from the current catalog; never reuse a legacy Team ID.

```sh
ojo project team get <recordedProjectId> --json
ojo project team list --json
ojo project team set <recordedProjectId> --name "原型设计团队" --sync-skills --json
```

## Verify first, mutate only when needed

1. **New `project create` targets (or explicit reset to Team defaults)**: `ojo project create` resolves and initializes **原型设计团队** with synced runtime `skillIds` during creation. Run `project team get` first. Compare `workspaceContext.teamId` and `workspaceContext.skillIds` against the catalog-resolved defaults for the requested/default Team. If they already match, skip redundant writes; if `project create` returned `PROJECT_DEFAULT_TEAM_SETUP_FAILED`, if readback is missing/mismatched, or if the user chose another Team, resolve via `project team list --json`, run `project team set` with `--sync-skills`, require `skillsSynced=true`, and re-verify against the catalog-resolved defaults.
2. **Existing targets preserving user-customized Skills**: run `project team get` before making changes and record the project's pre-existing `workspaceContext.teamId` and `workspaceContext.skillIds`. If the user did not request changing the Team or resetting Skills, make no Team write; if the user requested changing only the Team while keeping customized Skills, run `project team set` **without** `--sync-skills`. Never reset customized `skillIds` or fail verification merely because they differ from the Team catalog's default set—verify against the expected Team ID and the preserved pre-existing `skillIds`.
3. **Receipt and post-publish check**: other workspace context fields (such as Profile configuration) must remain intact. Record Team name/ID, the expected runtime `skillIds` (catalog defaults for new/reset targets, or preserved `skillIds` for customized existing targets), `verified=true`, and `verificationScope=project-workspace-context` in `.ojo-next-import.json` before publishing.

A denied request or readback mismatch keeps the same target pending and stops publication without creating a duplicate project.

After prototype publication, run `project team get` once more to confirm Team and Skill selections survived publication. Subsequent remote `ojo chat` turns read the project's Team, Skills, and workspace context; API readback proves durable project configuration, separately from agent execution or visual verification.
