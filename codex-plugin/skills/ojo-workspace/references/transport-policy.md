# CLI and API only

This policy applies to every skill and reference in the OJO plugin. Do not use
Browser/CUA, browser automation, Playwright, browser-side fetch/evaluate, shell
browser openers, or a UI fallback for authentication, Team selection, upload,
conversation retrieval, or canvas verification. Older descriptions of the local
canvas's browser runtime describe the product, not permission to operate it.

Use the installed, user-selected CLI and verified authenticated API clients.
Keep credentials inside their existing authentication provider; never extract
tokens or cookies to compose curl commands. Do not invent commands or endpoints.
If the installed client lacks an operation, report that capability gap instead
of opening a browser or silently switching CLI generations.

When `optionalChecks.authStatus` is `true`, you can preflight session state
without side effects using `ojo auth status --json` (or `--local` to inspect
only local credentials). It exits `0` with `logged_in: true` or
`logged_in: false` (including `reason: "no_credentials"` or
`"session_expired"`). Network or server errors exit `1`.

<!-- OJO-AUTH-FLOW:START -->
On `AUTH_REQUIRED`, ask the user to authenticate before retrying once. Note
that in `@touchine-ai/ojo` 2.0.7, `--no-open` cannot be relied upon alone to
suppress automatic browser launching. To avoid unexpected browser spawning from
an agent subprocess, instruct the user to run `ojo auth login` in their own
terminal (or `ojo auth login --mode device` on headless/remote machines). Never
ask the user to paste credentials, tokens, or cookies into chat. Wait for
confirmed authentication before retrying the original operation once; for an
uncertain `chat` dispatch, reconcile with `query` before resending.
<!-- OJO-AUTH-FLOW:END -->

Local Irise Web canvas services are temporarily disabled for this plugin. Do not
run `ojo workspace dev`, request an `irise-web` checkout, or return a localhost
canvas URL. Validate local artifacts and supported APIs; report visual and
interactive checks as unavailable unless the user independently supplies
evidence. Do not treat this policy as permission to fabricate visual
verification, weaken conversion eligibility, or use undocumented canvas mutation
endpoints.
