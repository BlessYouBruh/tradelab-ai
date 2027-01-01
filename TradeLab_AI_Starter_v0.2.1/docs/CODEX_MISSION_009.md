# Mission 009 · v0.11.0-beta

Local release candidate for review. Build 193630adc1a5108f. Baseline 2072f7b retained at checkpoint/mission009-v0100. The completion commit is the tip of checkpoint/mission009-v0110-beta. No remote push, public deployment, paid service or Mission 010 work.

## Release scope

The [38-row audit](REQUIREMENTS_MATRIX.md) covers Missions 001–009. Of these grouped requirements, 25 are implemented within the stated scope including two local-only results, eight are partial, two blocked, two planned and one unverified. The hosted candidate supports guided synthetic research, discovery, statistical comparisons, generic challenges, four-event synthetic MES practice, wealth scenarios, local backups and feedback. Advanced supports permitted local CSV research. There is no real-money execution or independently validated signal.

The Data Source Manager explains access limits. Direct Kraken and Bitstamp adapters remain local for permitted use. Hosted requests are blocked in both transport and connection policy. No live exchange was queried during final acceptance. The earlier Bitstamp 403 does not identify the cause. Regional, provider and network policy remain possible. A controlled 403 test verified no repeated requests or substitute source and restoration of 1,096 cached candles. Public access does not establish rights to store, analyze, display or redistribute data. See [provider and security review](PRIVACY.md).

## Changes and corrections

- Toronto display time uses IANA rules, explicit offsets and synchronized chart controls. Saved choices survive reload. UTC timestamps, fixed research periods, Chicago contract schedules and configurable challenge resets remain independent. The older chart selector had no persisted preference to migrate.
- Added onboarding, installation guidance, source status, About, diagnostic preview, scheduled update notices, chart spacing and annual and calendar-month tables. Fixed duplicate IDs for discovery and preview, numeric template restoration and confusing historical health text.
- Added repeatable wealth paths with monthly contributions, annual growth and volatility, target and stop hits, drawdown and losing streak distributions. With zero growth, 100 plus twelve deposits of 10 ends at 220. A 21% compound year on 100 without deposits ends at 121. Currency labels do not perform FX conversion.
- Unified local archive includes saved settings, versions, experiment records, exposure, review history, challenge preferences, accounts and journals. Import checks format, integrity, duplicate IDs, event continuity and state. No automatic reconnect or auto-execution consent transfers. Reset offers backup and confirmation. Unencrypted files, local eviction, 32 MB limit and non-atomicity across databases remain important limitations. Retry the same file after interruption.
- Application shell is packaged from an allowlist. It checks build-specific digests and waits for tabs to close. Invalid installs retain the working shell. Network redirects, unsafe settings keys and oversized imports are restricted. A checksum does not authenticate a file. Use a trusted origin and profile. No independent penetration test was performed.

## Executed verification

- Node full suite passed 76/76 with no skips. Deterministic tests include Toronto’s skipped and repeated hours, wealth paths, malformed archives, trade math, guardian, strategy, health, cost and market regressions. A sample of 10,000 synthetic paper ticks took about 12 ms in memory. This excludes rendering and persistence.
- Edge source suite passed Simple and Advanced, ten views at 390 and 1366 pixels, Toronto historical and live chart labels, health timestamps, guided reports, search and worker runs, paper recovery and duplicate-safe archive replay. Verified legacy cache migration, corruption rejection, interrupted downloads, simulated refusal and retained seconds across timeframe changes.
- Edge production-artifact suite passed at both root and /tradelab-ai/ on local TLS with a temporary pinned certificate. Verified worker scope, disabled provider access, onboarding, 14-candle template selection, guided research, paper trade and 50,050.50 ending balance, Toronto chart, decision, visual alert and journal offsets, UTC preference transfer, wealth action, diagnostic allowlist, escaped account name, isolated profiles, altered archive rejection, merge, reset cancellation, backup before reset, deletion and offline reopening. A deliberately inconsistent update failed safely. Switching cache versions and back at the project path preserved results. This was a same-schema fixture, not a public rollback.
- Packaging verified 49 public files. Parsed workflow YAML and asserted manual dispatch, concurrency, least-privilege job permissions, artifact path and job dependencies. No GitHub Actions run or live HTTPS publication occurred.

## Remaining decisions

Follow [publication and rollback](DEPLOYMENT.md) only after explicit authorization. The [user guide](BETA_USER_GUIDE.md) covers migration and troubleshooting. For Mission 010, prioritize host isolation, verified data scope, installation and update behavior, backup recovery and Toronto trader acceptance. Consolidated [device and account checks](ROADMAP.md#deferred-beta-checklist) are deferred. Licensed futures, firm-specific profiles and economic-event data remain unavailable.
