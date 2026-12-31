# TradeLab AI v0.2.1 — shareable research app

A dependency-free static web app adapted from the v0.2 research prototype. No account, paid API, server-side storage or live trading integration. This is not a trading recommendation engine.

## Run locally
From the project directory run `python -m http.server 8000` (or `py -m http.server 8000` on Windows), then open http://localhost:8000. Local HTTPS/localhost enables the optional service worker. The website itself needs only static hosting; Python is not needed by visitors.

## Publish for friends (no additional hosting subscription)
Create a public GitHub repository named `tradelab-ai`. Upload the contents of this folder (index.html must be at repository root). In Settings > Pages > Build and deployment, select Deploy from a branch, main, / (root). After GitHub reports deployment success, use the actual published URL. This is a public website, not private authentication. Do not upload private strategies, real trade logs, personal datasets, API credentials or tokens. Verify hosting terms before commercial use. Share the URL, not passwords.

## Use
Start in Overview. Choose Strategy & data, load a synthetic demo or an authorized OHLCV CSV, set rules and run. Research shows chronological results; Prop firm lets you edit generic challenge constraints and export/import settings. Local settings save only when explicitly requested. Each browser is separate; datasets and results are not persisted. Live monitor currently shows historical rule state only, always WAIT. No live data or trades. Imported timestamps without timezone are interpreted as UTC; verify the original source.

## Known limitations
Original v0.2 long-only baseline engine, maximum 500,000 candles, next-open fills and simplified candle-based prop-firm screening. No exact firm presets, stops, leverage, shorts, funding, news restrictions, account synchronization, formal statistical edge verification, prediction model or real-time feed. No claims of challenge passing or future returns. Synthetic demo is not evidence. Hosting and market data access have not been verified on users' devices.

## Development
Read AGENTS.md, docs/ROADMAP.md, CHANGELOG.md and docs/CODEX_MISSION_001.md. Keep research and live decisions separate. Increment version and service-worker cache on releases. Use branches, tests, review and checkpoints. Never publish private inputs.
