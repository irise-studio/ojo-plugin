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

On `AUTH_REQUIRED`, guide the user through the Doubao CLI connector authorization
flow (which runs `ojo auth login` and opens the system default browser until
callback completion) or instruct the user to run `ojo auth login` in their own
terminal (`--mode device` on headless hosts). Never ask the user to paste an
AccessKey, Token, or Cookie into chat. Wait for confirmed authentication before
retrying the original operation once.

Local Irise Web canvas services are temporarily disabled for this plugin. Do not
run `ojo workspace dev`, request an `irise-web` checkout, or return a localhost
canvas URL. Validate local artifacts and supported APIs; report visual/interactive
checks as unavailable unless the user independently supplies evidence. Do not
treat this policy as permission to fabricate visual verification, weaken conversion
eligibility, or use undocumented canvas mutation endpoints.
