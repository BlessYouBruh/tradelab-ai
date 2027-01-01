# Deploying v0.11.0-beta

Status is local preparation only. The provisional address [blessyoubruh.github.io/tradelab-ai/](https://blessyoubruh.github.io/tradelab-ai/) is unverified. No public site, hosted account or access authorization is assumed.

## Reproduce the local release

From TradeLab_AI_Starter_v0.2.1 use Node 24 or newer. Run `node --test tests/*.test.mjs`, then `node package-site.mjs`. The ignored public-beta directory contains 49 allowlisted files. The script normalizes text line endings, checks the manifest and module references, rejects unexpected output files and symlinks, stamps a content-derived build ID and pins shell assets to SHA-256 digests. A changed artifact requires new verification. Never serve the repository as a substitute.

For Edge tests, install playwright-core outside the repository and set PW_CORE to the absolute package directory. Set OPENSSL to a local OpenSSL executable if absent from PATH. Run `node tests/browser.cjs` with PROBE unset, then `node tests/site.cjs`. The latter uses the actual packaged directory with an ephemeral pinned certificate at / and /tradelab-ai/. Each script manages its temporary server. No owner benchmarking is required.

## Publication only after explicit owner approval

1. Confirm the approved commit and audit all pending commits and repository history before allowing remote access. Confirm plan eligibility and [Pages restrictions](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). Limit use to a noncommercial research demo. No commercial SaaS, transactions, passwords or sensitive submissions. Do not change repository visibility without separate authorization. Use a dedicated origin if sibling projects are untrusted.
2. With explicit push approval, verify origin is BlessYouBruh/tradelab-ai and main still points at the tested commit. Push only main with `git push origin main`. Stop on divergence. Local checkpoints stay local unless separately authorized.
3. With publication approval, select Settings → Pages → GitHub Actions. Configure the github-pages environment to allow main only and use required reviewers where available. Restrict write access. Enforce HTTPS when available.
4. In Actions → TradeLab beta publication → Run workflow, select main and enter `v0.11.0-beta`. Verify the run SHA. The version prompt is a confirmation, not identity verification. Approve the environment only for the reviewed run. No push triggers deployment. Builds read contents only. The publish job receives Pages write and OIDC token permissions only, after tests and [artifact upload](https://github.com/actions/upload-pages-artifact/releases/tag/v5.0.1). [Deployment](https://github.com/actions/deploy-pages/releases/tag/v5.0.1) is serialized.
5. Check the returned URL, HTTPS, correct JavaScript MIME, manifest, PWA scope, build ID, licensed asset attribution, blocked market access, private profile separation, research worker, offline reload and update behavior before inviting testers. If a job fails, inspect the failed step, correct and rerun the reviewed build. Preserve the released commit, build ID and artifact privately.

## Rollback

Use checkpoint/mission009-v0110-beta as the first packaged candidate. checkpoint/mission009-v0100 is the development baseline, which lacks the hosted feed restrictions. Never deploy that baseline directly.

- Pause paper runs, finish research and export on the affected release. Record the last good build and schema versions. This release leaves tradelab.market, tape, paper, experiments and research at version 1 and tradelab.guided at version 3. Backups use format 1 and require a matching application version. Future incompatible migrations require a tested adapter or forward fix before rollback. Never delete or downgrade an IndexedDB store to force compatibility.
- Rebuild the approved known-good revision in an isolated worktree. Reproduce its build ID and verify current provider policy and storage compatibility on a disposable profile. Prepare a reviewed revert commit on main restoring the approved files and version, without rewriting history. Rerun local suites, obtain push and publication approval, then repeat publication for that version. If no safe release exists, suspend distribution with owner approval.
- Waiting workers activate after every client closes. Incomplete or mixed packaged shells fail installation. Old caches are retired only after activation for the matching scope. Close and reopen online and check the previous build plus saved records. Same-schema cache rollback was exercised locally. GitHub delivery, certificate issuance and incompatible migrations were not tested.
