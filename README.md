# AU Navigator AI
Independent AUReka 2026 UC1 prototype by doomslord, Aditya Goel and Manthan Duggar. Public information only. Do not enter personal information. Development build with a bounded sample.

## Snapshot 8 and full-scope recovery

Run `node coverage.mjs` to check current counts and expiry. The local snapshot at review held 14 unique documents with 487 embedded passages, including one linked PDF. The paused full job remains separate. See [coverage, approved import and evaluation](docs/COVERAGE.md) for the worker, provenance checks and limitations. Do not launch another crawl while the worker is active. Unindexed pages can appear as official navigation links only. The optional `navigation` array on an unknown /v1/ask response contains URL and label fields, separate from citations. Clone setup requires fresh authorized content.

## Current local AI mode

Use Node 24, Docker Desktop with Linux containers, Ollama and installed Chrome. A fresh validated SQLite snapshot is required. No customer corpus ships with Git. For this existing installation the images, packages and models are already present. On first setup run npm.cmd ci --ignore-scripts, ollama pull qwen3:1.7b and ollama pull qwen3-embedding:0.6b. Start Docker and Ollama. Build the permitted snapshot only after restrictions clear as described below.

    $env:AUTO_REFRESH='off'
    $env:EMBEDDINGS='on'
    $env:GENERATION='on'
    node local-db.mjs
    node index-pg.mjs
    node server.mjs

Wait for PostgreSQL readiness after first container creation. The loopback port is 55432. Keep data/postgres.env and the named Docker volume private. Rebuild the mirror after manual activation or rollback. Missing vectors or Postgres degrade to lexical search. The API loads the current SQLite evidence and matches version-specific references from the mirror. Run node index-pg.mjs "explain tenure diversification" for an operator-only local trace. Use synthetic queries only. Traces include bank excerpts. Never publish them.

The customer endpoint is http://127.0.0.1:3210/. Keep port 3210 free before running scripts that start their own server. Use node browser-ai.mjs for the local generated path and node load-ai.mjs for model bursts. The model can abstain or return different drafts. Read docs/REMEDIATION_AUDIT.md and docs/EVALUATION.md for run boundaries and failures.

## Original constrained demo

With a fresh local snapshot and installed dependencies, use the following PowerShell commands. No bank crawl or model service is needed for these constrained examples.

    $env:AUTO_REFRESH = 'off'
    $env:EMBEDDINGS = 'off'
    $env:GENERATION = 'off'
    node verify-live.mjs
    node server.mjs

See [the demonstration guide](submission/DEMO.md) for exact prompts. Auto detects Hindi and common Roman Hindi patterns. Explicit language selection takes precedence. The tab retains its topic and language for follow-ups. Clear chat erases the conversation, and the visible history expires after 15 minutes of inactivity. A new turn checks current evidence again. No conversation is persisted by the server.

## Fresh Windows setup after crawl restrictions are cleared
Node 24.13, npm, curl.exe and Chrome. Run from repository root in PowerShell.

    npm.cmd ci --ignore-scripts
    node crawl.mjs
    node verify-live.mjs
    node gate-eval.mjs
    node --test
    node smoke.mjs
    node browser.mjs
    node evaluate.mjs
    node server.mjs

Visit http://127.0.0.1:3210/ and try AU Royale PAN, then Documents? Use /demo for the widget, /lab for a synthetic disagreement and /admin for operations. Stop with Ctrl+C. Each smoke, browser or benchmark script starts its own listener and needs port 3210 free. Browser tests use installed Chrome. First database open applies the SQLite schema automatically. Data lives under ignored data/. Live checks depend on fresh matching pages. Never publish the database.

For admin testing before starting the server set $env:ADMIN_TOKEN to a unique random local secret of at least 32 characters from a password manager. Enter it only in the local administration view. No admin access by default. No .env loader. Running the server enables a sample sweep on startup when due, then checks every ten minutes for active evidence older than 22 hours subject to backoff, worker locks and cooldown. AUTO_REFRESH=off disables this. Sleeping machines miss checks. Every excerpt expires after 24 hours.

## Optional local vectors
With Ollama running, reserve about 640 MB for Qwen3 Embedding 0.6B plus runtime memory.

    ollama pull qwen3-embedding:0.6b
    node embed.mjs
    $env:EMBEDDINGS='on'
    node evaluate.mjs
    node server.mjs

The original benchmark uses GENERATION=off and optional reranking of constrained responses. The current general path retrieves up to six passages using BM25-style lexical scores, multilingual vector distance and reciprocal rank fusion. Ollama drafts structured claims. A separate assessment and deterministic checks control release. Unsupported claims may leave only related source links. Model output is not independently certified.

## Same-origin integration
Serve the versioned script and style sheet under the same origin. The host example is demo.html.

    <link rel="stylesheet" href="/style.css">
    <script src="/v1/widget.js" data-side="right" data-label="Ask Navigator"></script>

Use left for alternate placement. Set WIDGET=off and restart to disable new launchers. Host CSS is shared and needs scoping before integration with another site. The iframe loads on first click. Voice uses browser SpeechRecognition after consent, may transmit audio externally and requires user review before sending. Type when unavailable.

## HTTP contract
GET /health returns ready. GET /v1/config returns enabled and version. POST /v1/ask accepts application/json with question (1–250 characters), optional locale (en, hi, mixed) and optional context (savings, deposit, royale, dbu, aadhaar, norms). Returns status extracts, secure, refused or unknown, optional context, mode and results. Each result carries text, scope URL, id, snapshot job, hash and checked epoch milliseconds. Display answer as text and retain text for the original evidence. A locator can specify page. The language field identifies the answer locale. messages contains localized limitations with code, heading and body. Use official as the next-step link, never as proof of a withheld amount. The legacy hold field remains for fee and conflict checks. GET /v1/admin requires Bearer authentication and returns jobs, active, sources and outcomes. POST also requires matching Origin and X-Action refresh, pause, resume or rollback-N. GET /v1/lab/clear and /v1/lab/conflict return synthetic decisions only. Errors include 400 invalid, 401 missing token, 403 origin, 409 busy, 413 size, 415 content type and 429 shared budget.

Run node deck.mjs to rebuild the editable draft from submission assets. See docs/BUILD_STATUS.md before any release.

## Scope and recovery
The bank returned HTTP 429 on 19 December. No further requests were sent in that run. Do not retry while restrictions apply. Local job history enforces a 24-hour cooldown for recorded 403, 429 and 503 outcomes. During the cooldown use existing fresh evidence, or run node --test on a clean checkout. The checkout intentionally has no bank content and cannot reconstruct the demo offline. Live validation requires the specific pages and public PDF to remain retrievable. When the last successful check is older than a day, expect abstentions.

Default discovery follows public robots sitemaps on www.au.bank.in, limits HTML to a sample and follows the linked education PDF if available. To process the broader filtered queue only when permitted, set CRAWL_SCOPE=full and STAGE_ONLY=on in the environment before running node crawl.mjs. CRAWL_BATCH limits the number of URL outcomes per invocation. Ctrl+C requests a pause between pages. Run node crawl.mjs --resume to continue the latest paused queue after reviewing scope. Resume reads robots again. Stop on a new restriction. Admin status exposes pending counts and recent URL outcomes. The default automatic cadence applies only to the configured scope.

Use node verify-live.mjs N to check a ready version before activating it in /admin. The local maintenance command node curate.mjs A B accepts reviewed job IDs. It builds a separate selection from ready records and three explicitly selected public service paths in a paused job. Review the source rows first. It excludes failed jobs, preserves source timestamps, checks content digests, runs live validation and leaves publication to the operator. Job IDs are machine-specific. Never treat a curated selection as a completed sweep.

Try AU Royale PAN and monthly fee, NPA, Digital Banking Unit and Aadhaar services. node gate-eval.mjs records a mutation test, separate from the 90 routing examples. PDF.js provides isolated text extraction, pdf-lib creates synthetic test documents. See package-lock.json for versions and licences.

## Phase 3 demo assets
See [the Teams guide](submission/DEMO.md), [silent Chrome walkthrough](submission/demo.webm) and [PowerPoint](submission/AU-Navigator-AI.pptx). The walkthrough uses the 19 December selection and synthetic conflict lab. It works offline when the live source window has expired. To regenerate with fresh evidence and Chrome installed, use node_modules\.bin\playwright.cmd install ffmpeg once, then node record.mjs with port 3210 free. No microphone is used. Browser checks cover synthetic voice events and denied permission. They do not measure recognition quality.

Try “Who can visit a DBU and can staff help?” or “Aadhaar mobile update, biometric and charges?” Expand each evidence row separately. Numeric financial rows remain restricted to administrative review. The crawler needs curl with %header support and waits at least a day on 403, 429 or 503, longer for a later valid Retry-After.
## December quality checkpoint

See [measured gates and failure analysis](docs/QUALITY_RELEASE.md) for the current UC1 evidence, replacing earlier readiness estimates. Preserve the separate active and staged versions. On fresh authorized data use node quality.mjs quality-v5 with AI enabled for a timestamped development rerun. Run node quality-report.mjs and node span-review.mjs for frozen metrics. General discovery favors checked passages to reduce unsupported paraphrases. Free-form inference remains available. No full coverage or independent evaluation claim.