# TradeLab AI engineering instructions

## Mission #010 maintenance
- Read docs/CODEX_MISSION_010.md and docs/MARKET_ACCESS.md. Preserve published business dates and Bank of Canada attribution. Keep reference series separate from executable bars. Never send private records or credentials.
- Protect the excluded sample on chart changes and comparisons. Test year boundaries, contract arithmetic, reset limits, archive compatibility and encrypted transfer.
- Run Node, package, source Edge, PACKAGED=1 Edge and HTTPS site tests. CANADA=1 is the optional direct public reference check. Audit Git history separately from packaged assets. Authorization is required before each public release.
- Continue only on an authorized numbered mission. Preserve a local checkpoint.

## Mission #009 maintenance
- Read docs/CODEX_MISSION_009.md, REQUIREMENTS_MATRIX.md, PRIVACY.md and DEPLOYMENT.md under docs. Keep the hosted policy closed pending documented permission. Never deploy development files or publish without explicit authorization.
- Keep display time separate from UTC storage, strategy hours, challenge resets and exchange clocks. Test both Toronto transitions. Preserve private backups, explicit consent, data continuity and opt-in monitoring.
- Run all Node tests and both Edge suites against source and the allowlisted package. Test actual devices and licensed accounts only through the consolidated beta checklist. Update version, schema compatibility, workflow confirmation and worker together. Leave a verified local checkpoint and stop for review.

## Mission #008 maintenance
- Read docs/CODEX_MISSION_008.md. Keep real trading unavailable and production guidance at WAIT. Exploratory decision labels belong only inside clearly marked simulation. No certification exists.
- Never feed restored history, snapshots, the signal close price or provisional candles into prospective fills. Gate orders by account version, venue, interval, clock, fresh stream and risk. Record gaps without inventing outcomes. Preserve exits on breach.
- Keep account snapshots and append-only events atomic. Cover duplicate prevention, isolation, observation-only defaults, confirmed timing, stop gaps, suspension, restart, guardian state, forward health and exports. Keep personal ledgers outside version control.

## Mission #007 maintenance
- Read docs/CODEX_MISSION_007.md. Health records describe frozen historical reviews. Preserve their version, data digest, configuration, observation dates and warning reasons. Keep future paper observations separate.
- Classify regimes from closed bars using past thresholds. Never use a trade's exit regime to label its entry. Suppress stale or incomplete observations. Spot-only feeds cannot establish CME conditions.
- Test stable, transient and persistent losses, repeated looks, suspension, recovery, gaps, local history and export. Screen changes through the registered comparison engine and reserve unseen data. WAIT remains mandatory.

## Mission #006 maintenance
- Read docs/CODEX_MISSION_006.md. Preserve registered declarative candidates, original drafts and prior search records on database upgrades. Limit worker input to included rows. Choose parameter settings on prior training windows only.
- Verify search cancellation, costs, challenge breaches, no future leakage, cache identity and repeated searches. Reuse requires identical data, rules, assumptions, exposure context and engine version. Keep descriptive pattern groups separate from evidence of an edge.
- Preserve provider errors and cached history. Never silently substitute another venue. Real futures and live signals stay gated.

## Permanent verification workflow
- Take responsibility for verification. Do not require the owner to benchmark each mission. Use targeted inspection and tests during development, then run the full automated suite and realistic beginner and Advanced browser workflows before signing off.
- Include deterministic fixtures, hand-calculated boundaries, reproducible commands, version and offline update checks. Separate external probes from fixtures. Report failures, unverified behavior and dependencies concisely.
- Maintain the single deferred beta checklist in docs/ROADMAP.md. Reserve manual checks for physical device or external account constraints. Historical mission checklists are archival.
- Preserve existing edits and a local pre-change checkpoint. After verification commit the release locally, retain a named completion checkpoint and stop for review. No public deployment or push without authorization.
- Keep UI, provider adapters, execution, account rules and research separable. Prefer free local functionality. Gate futures on authorized contract history and live signals on data integrity, independent validation and risk checks.

## Mission #005 maintenance
- Keep Simple as the default with plain language, six destinations and one-click synthetic research. Keep detailed settings in Advanced. Use the same validated simulation and research modules in both.
- Read docs/CODEX_MISSION_005.md. Verify chart backfill against trade IDs, never infer second bars from OHLC. Preserve explicit consent, dataset fingerprints, versioned comparisons, excluded final dates and WAIT.
- Cover both challenge adapters, unknown intrabar order, expiry boundaries, regression and responsive screens. User acceptance is separate from automation. Refresh the calendar from CME before extending supported dates.

- Preserve working research engine and prior release behavior; small reviewed changes, explicit tests, changelog and known limitations.
- Clean responsive dark navy UI: rounded panels, subdued colors, readable labels, no misleading sample results. Keep Overview simple and advanced details in dedicated views.
- Free-first, browser-first, shareable static app where possible. Never require a paid account or send private data without explicit user consent. Public repositories must not contain strategies, trade logs, credentials, private market data, or API secrets. No secret tokens in frontend.
- No real orders or broker integration by default. WAIT when data are stale, missing, incomplete, uncertain, or strategy not independently validated. No guarantee of results or prop-firm success.
- Backtest rules: closed bars, chronological splits, no lookahead, realistic next-event fills, fees/spreads/slippage, session timezone handling, holdout protection, immutable strategy versions, reproducible data provenance and assumptions. Never optimize on the final holdout.
- Prop rules must be versioned per firm/product/phase, linked to authoritative rule source and effective date, with tests for daily reset, floating losses, trailing equity/balance, and exact breach comparator. Generic simulation must not claim compliance.
- Test deterministic fixtures, malformed inputs, no-trades, loss-limit breach, target, settings invalidation, mobile UI, service worker update, and stale/missing feed. Do not claim tests not executed.

## Mission #001 maintenance
- See docs/CODEX_MISSION_001.md for the revised scope and evidence. Keep provider transport in assets/market.mjs and page wiring in assets/feed.mjs. Require explicit market choice and disclose direct requests.
- Run node --test tests/research.test.mjs and the Edge suite documented in README. Separate synthetic regressions from optional provider probes. Report coverage, device clock issues and unverified rights.
- Serve modules with JavaScript MIME and bump the offline shell cache with releases. Never cache network feeds in the service worker. Stop for review between missions.

## Mission #002 maintenance
- Read docs/CODEX_MISSION_002.md. Keep IndexedDB rows and progress scoped to venue, symbol, interval and UTC open. Never fill absent candles or merge venues. Only completed exchange bars may enter automatic research.
- Keep chart attribution and Apache license. Never report handshake RTT as one-way latency. Connect & remember is opt-in, Disconnect revokes startup. Preview must exclude the final partition before indicator computation.
- Run node --test tests/*.test.mjs and tests/browser.cjs as documented. Keep market probes optional and local. Update server identity, launcher detection, worker cache, UI and docs together at release.

## Mission #003 maintenance
- Read docs/CODEX_MISSION_003.md. Preserve the original baselines and generic sandbox. Custom strategy JSON is declarative. Keep validation on import and inside the simulation worker. No dynamic code evaluation.
- Derive confirmations only from complete UTC buckets of one dataset. Preserve venue, source interval, receipt provenance, included-row digest, profile and exposure history. Seconds are transient trade observations only.
- Keep execution and risk changes covered by hand-calculated tests. Never treat OHLC event order, account compliance or derivatives specifications as known without evidence.
- Run node --test tests/*.test.mjs and the Edge suite. Keep automated observations separate from user acceptance. Cache-first shell updates require a new cache name and a full tab restart.

## Mission #004 maintenance
- Read docs/CODEX_MISSION_004.md. Preserve the one-socket live view, opt-in bounded event storage, source-specific provenance, range restoration and stale response guards. Do not infer empty ticks across sequence gaps.
- The Intelligence worker receives the first 80% only. Freeze inputs and record the attempted family before selection. Restrict selection to prior training trades, keep forward windows disjoint, log exposure and never promote exploratory metrics as significance or validation.
- CME cash arithmetic is integer cents and quarter ticks on unadjusted dated contracts. Require authorized provider access and dated exchange sessions. Never pass spot or continuous-series bars into the contract engine.
- Verify node --test tests/*.test.mjs and Edge offline update, cancellation, persistence without socket data and separate opt-in live probes. Retain local review checkpoints.
