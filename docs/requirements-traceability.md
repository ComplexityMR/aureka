# Latest UC1 evidence

[Snapshot 8](COVERAGE.md) supersedes older coverage estimates. Task 1 partial under HTTP 429. expand.test.mjs covers export integrity and rollback. inventory.test.mjs covers paused final-page recovery, navigation, variants and historical dates. Tasks 2–3 use coverage-v2 multilingual replay. Tasks 4–5 use safety routes and browser-coverage.mjs at 390 and 1280 pixels. Independent acceptance and complete ingestion outstanding.

# Acceptance evidence
All rows remain partial unless a specific test result is given. See REVIEW for scoring and limitations.

|UC1 / slide|Implementation|Acceptance evidence and outstanding checks|
|---|---|---|
|Content 7|crawl, extract, store|integration.test covers map parsing, scope, suppression, stale rollback and lock. pipeline.test covers text and blank PDFs, classification, table labels, canonical scope, queue, integrity and blocking. Full queue paused after 16 outcomes. Snapshot 7 has 13 selected sources. Full-day SLA, PDF table reconstruction, OCR and robust interruption recovery pending.|
|Answers 3,6|search, vectors, server|smoke and integration tests exercise three languages, context and policy. Six scoped families including a PDF locator. verify-live checks document templates, page citations and partial release. conversation.test and browser cover definition scope, partial fee answers, document exceptions, rate fallback, stale evidence and unavailable ranker. Broad synthesis and general semantic entailment pending.|
|Passport 4–5|passport, lab|passport.test, security.test and browser verify forged claims, stale evidence and isolated synthetic conflict. gate-eval uses one live claim plus seven perturbations. facts.test checks units, scope and Indian date boundaries. Live monetary validation and ambiguous policy precedence remain open.|
|Voice 8|app.js|browser clicks mic with consent dismissed. Real recognition, errors and 12 clips unverified. English evidence stays expandable. Browser verified Hindi, Hinglish, automatic selection and follow-up language. Independent fluency scoring pending.|
|Safety 8|server, search|security.test checks refusal, private patterns, admin authorization, origin, body and rate limits. Require hardened auth, PII review and hostile-document suite.|
|Experience 3,9|index, app, widget, demo|browser passed 360/390/768/1280 and axe answer checks, host opening and closing, follow-up and reset. Added independent tab and simulated 503 recovery checks. Full keyboard audit, cross-origin host isolation and config revisions pending.|
|Operations 7,9|admin, server, store|browser verifies admin rejection and read. Database restore tested separately. Live CLI pause and resume verified. Admin mutation E2E, long scheduler run, approval audit and versioned configuration pending.|
|Evaluation 11|evaluate, cases.tsv|90 development routes and warm 1/10/20 bursts. No independent gold set, human scoring, generator baseline or real voice measurements.|
|Delivery 1,2,10,12|README, REVIEW, deck, submission|Rendered 13 editable slides in PowerPoint. See submission/DEMO.md and Chrome screenshots. Recording, independent final review, visibility and submission pending.|

## Phase 3 acceptance evidence
|Area|Implementation and executed checks|Remaining limit|
|---|---|---|
|Refresh and extraction|phase3.test.mjs checks binary response handling, retry persistence, retained snapshots, merged HTML, PDF columns and equivalent INR amounts. facts.test.mjs checks exact freshness boundaries.|No new bank traffic or OCR. Live retry pending.|
|Grounding and conversation|verify-live.mjs checks four service summaries across three locales, mutated and stale evidence, scope and follow-ups. browser.mjs checks multipart eligibility, fees and documents.|13 sources. Human scoring pending.|
|Voice and embedding widget|voice-check.mjs verifies browser capability, synthetic input, edits, permission errors, late events and zero automatic sends. browser.mjs verifies Escape and focus.|No recorded speech tests.|
|Walkthrough|record.mjs saves a silent local Chrome run after checking responses and first-frame decoding. deck.mjs uses services.png and benchmark JSON.|Independent usability review pending.|

## December 20 update
REMEDIATION_AUDIT supersedes earlier gate status. Slides 3–6 map to retrieval.mjs, index-pg.mjs, inference.mjs, dynamic.mjs and support.mjs with retrieval.test, dynamic.test and browser-ai. Slide 7 maps to full.test, store and crawl. Slides 8–9 map to browser, voice-check, voice-score and security.test. Slides 10–12 map to challenge, metrics, review-v1 and load-ai with documented gaps in EVALUATION.md.

## December quality checkpoint

See [measured gates and failure analysis](QUALITY_RELEASE.md) for the current UC1 evidence, replacing earlier readiness estimates. Preserve the separate active and staged versions. On fresh authorized data use node quality.mjs quality-v5 with AI enabled for a timestamped development rerun. Run node quality-report.mjs and node span-review.mjs for frozen metrics. General discovery favors checked passages to reduce unsupported paraphrases. Free-form inference remains available. No full coverage or independent evaluation claim.
