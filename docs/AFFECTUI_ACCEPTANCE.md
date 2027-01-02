# affectUI integration acceptance — Phase 10

Scope: all nine implementation phases combined on the acceptance branch. The existing 16 room controls, data schema and 2,950 official reference IDs are retained. No paid dependency, external AI execution or new Supabase resource is introduced.

## Required gates

| Gate | Evidence to inspect |
|---|---|
| Reference catalogue | 2,950 unique IDs and reference titles, exact meeting order; combined backup round-trip test preserves every reference |
| Local records | Meeting decisions, linked tasks, release tests, command chain, handoffs, change notes and milestone records survive validation and restoration together |
| Browser | Existing suite and phase-specific tests, all 16 rooms, Chromium/WebKit, desktop/mobile, light/dark, keyboard and reduced motion |
| Build and security | Strict TypeScript, Vite, dependency lockfile and high/critical audit |
| Workload | Existing synthetic 20,000-project benchmark |
| Deployment | Existing gated Pages workflow, deployment result and public-ledger verification |

All results are pending until the exact candidate commit's CI completes. Passing the reference catalogue checks does not mean 2,950 independent functional acceptance tests passed. Historical initial-plan partial evidence (100 IDs) is not formal acceptance at the new SHA. Device-browser emulation is not physical-device certification; keyboard/focus and existing contrast checks are not full accessibility certification. Actual external AI execution and data sync remain outside this scope.

Before merging this PR, first merge phase 8 and phase 9 individually after their mandatory CI succeeds, then reconcile the final candidate if either head changed. Inspect the final diff and all required checks before merging. The publication workflow must itself pass before reporting public availability.
