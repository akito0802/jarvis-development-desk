# Continuous connection — public development observations

The five allowlisted public projects share an observation endpoint on branch `jdd-live-status`, file `live-status.json`. A GitHub Actions schedule requests updates approximately every 30 minutes and initially on the main merge containing the workflow. Schedule delays, rate limiting, and failures are possible. The workflow reads public main HEADs, up to ten open PRs and up to ten workflow runs per repository. It never publishes raw conversation, task prompts, credentials, local records, logs, or PR descriptions. It writes only the separate status branch; main and Pages approval are unchanged. No paid service or Supabase is required.

The existing append-only evidence ledger is retained separately. Automated observations are not formally approved decisions, implementation reports or independent acceptance evidence. The browser reads the status on opening the bridge, on explicit refresh, every five minutes while visible, and on foreground return. Missing and old data are visibly distinguished. Failed observations never imply success or zero PRs. The local handoff includes a project observation when available, without sending it automatically.

ChatGPT-side access: use the GitHub connector to read the latest status and verify current HEAD/PR/CI directly before answering relevant development requests. This does not connect to a chat session in the background, automatically send messages, or synchronize IndexedDB. Those functions require a separate authenticated integration and explicit permission; do not expose private data on this public repository.

## Endpoints
- `https://akito0802.github.io/jarvis-development-desk/tools/chat-bridge/index.html`
- `https://raw.githubusercontent.com/akito0802/jarvis-development-desk/jdd-live-status/live-status.json`
- Existing reviewed ledger: `public/tools/chat-bridge/records.json`

The status endpoint will exist only after the first successful workflow run. Verify scheduled workflow and Pages before marking this feature operational.
