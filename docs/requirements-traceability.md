# Acceptance evidence
All rows remain partial unless a specific test result is given. See REVIEW for scoring and limitations.

|UC1 / slide|Implementation|Acceptance evidence and outstanding checks|
|---|---|---|
|Content 7|crawl, extract, store|integration.test covers map parsing, scope, suppression, stale rollback and lock. pipeline.test covers text and blank PDFs, classification, table labels, canonical scope, queue, integrity and blocking. Full queue paused after 16 outcomes. Snapshot 7 has 13 selected sources. Full-day SLA, PDF table reconstruction, OCR and robust interruption recovery pending.|
|Answers 3,6|search, vectors, server|smoke and integration tests exercise three languages, context and policy. Six scoped families including a PDF locator. verify-live checks document templates, page citations and partial release. Broad synthesis and semantic entailment pending.|
|Passport 4–5|passport, lab|passport.test, security.test and browser verify forged claims, stale evidence and isolated synthetic conflict. gate-eval uses one live claim plus seven perturbations. facts.test checks units, scope and Indian date boundaries. Live monetary validation and ambiguous policy precedence remain open.|
|Voice 8|app.js|browser clicks mic with consent dismissed. Real recognition, errors and 12 clips unverified. English quotes, localized document templates and PDF directions.|
|Safety 8|server, search|security.test checks refusal, private patterns, admin authorization, origin, body and rate limits. Require hardened auth, PII review and hostile-document suite.|
|Experience 3,9|index, app, widget, demo|browser passed 360/390/768/1280 and axe answer checks, host opening and closing, follow-up and reset. Keyboard audit, host isolation and config revisions pending.|
|Operations 7,9|admin, server, store|browser verifies admin rejection and read. Database restore tested separately. Live CLI pause and resume verified. Admin mutation E2E, long scheduler run, approval audit and versioned configuration pending.|
|Evaluation 11|evaluate, cases.tsv|90 development routes and warm 1/10/20 bursts. No independent gold set, human scoring, generator baseline or real voice measurements.|
|Delivery 1,2,10,12|README, REVIEW, deck, submission|Draft editable slides, real screenshots and rehearsal sequence. Recording, slide rendering, final review, visibility and submission pending.|