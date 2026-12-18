# AU Navigator AI
Independent AUReka 2026 UC1 development preview by doomslord. Local article search only. Never enter personal information.

On Windows with Node 24.13 and curl.exe, run from repository root

    node crawl.mjs
    node --test passport.test.mjs
    node smoke.mjs
    node server.mjs

Open http://127.0.0.1:3210 and search for savings account. Stop with Ctrl+C. Re-run crawl before 24 hours. SQLite is experimental. The live smoke test needs fresh matching articles. No paid API required.

POST /v1/ask takes application/json with a question string up to 250 characters. Returns status extracts, secure, refused or unknown and optional results containing text, scope URL, hash, id and checked milliseconds. Local global budget 100 per minute. See docs/BUILD_STATUS.md before evaluation.
