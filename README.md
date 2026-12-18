# AU Navigator AI
Independent AUReka 2026 UC1 prototype by doomslord, Aditya Goel and Manthan Duggar. Public information only. Do not enter personal information. Development build with a bounded sample.

## Local Windows setup
Node 24.13, npm, curl.exe and Chrome. Run from repository root in PowerShell.

    npm.cmd ci --ignore-scripts
    node crawl.mjs
    node --test
    node smoke.mjs
    node browser.mjs
    node evaluate.mjs
    node server.mjs

Visit http://127.0.0.1:3210/ and try AU Royale PAN, then Documents? Use /demo for the widget, /lab for a synthetic disagreement and /admin for operations. Stop with Ctrl+C. Each smoke, browser or benchmark script starts its own listener and needs port 3210 free. Browser tests use installed Chrome. First database open applies the SQLite schema automatically. Data lives under ignored data/. Live checks depend on fresh matching pages. Never publish the database.

For admin testing before starting the server set $env:ADMIN_TOKEN to a unique random local secret of at least 32 characters from a password manager. Enter it only in the local administration view. No admin access by default. No .env loader. Running the server enables a sample sweep on startup when due, then checks every ten minutes for jobs older than 22 hours. AUTO_REFRESH=off disables this. Sleeping machines miss checks. Every excerpt expires after 24 hours.

## Optional local vectors
With Ollama running, reserve about 640 MB for Qwen3 Embedding 0.6B plus runtime memory.

    ollama pull qwen3-embedding:0.6b
    node embed.mjs
    $env:EMBEDDINGS='on'
    node evaluate.mjs
    node server.mjs

The API reranks eligible topic matches with reciprocal rank fusion. Two in-flight vector calls maximum. Missing vectors, busy runtime or timeout return lexical ordering. This is extractive search. No generative model or paid API is configured.

## Same-origin integration
Serve the versioned script and style sheet under the same origin. The host example is demo.html.

    <link rel="stylesheet" href="/style.css">
    <script src="/v1/widget.js" data-side="right" data-label="Ask Navigator"></script>

Use left for alternate placement. Set WIDGET=off and restart to disable new launchers. Host CSS is shared and needs scoping before integration with another site. The iframe loads on first click. Voice uses browser SpeechRecognition after consent, may transmit audio externally and requires user review before sending. Type when unavailable.

## HTTP contract
GET /health returns ready. GET /v1/config returns enabled and version. POST /v1/ask accepts application/json with question (1–250 characters) and optional context (savings, deposit, royale). Returns status extracts, secure, refused or unknown, optional context, mode and results. Each result carries text, scope URL, id, snapshot job, hash and checked epoch milliseconds. GET /v1/admin requires Bearer authentication and returns jobs, active, sources and outcomes. POST also requires matching Origin and X-Action refresh or rollback-N. GET /v1/lab/clear and /v1/lab/conflict return synthetic decisions only. Errors include 400 invalid, 401 missing token, 403 origin, 409 busy, 413 size, 415 content type and 429 shared budget.

Run node deck.mjs to rebuild the editable draft from submission assets. See docs/BUILD_STATUS.md before any release.
