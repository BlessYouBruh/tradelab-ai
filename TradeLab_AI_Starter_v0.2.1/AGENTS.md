# TradeLab AI engineering instructions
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
