# Acceptance evidence
All rows remain partial unless a specific test result is given. See REVIEW for scoring and limitations.

|UC1 / slide|Implementation|Acceptance evidence and outstanding checks|
|---|---|---|
|Content 7|crawl, extract, store|integration.test covers map parsing, scope, suppression, stale rollback and lock. Snapshot 2 indexed 11 of 3151 filtered URLs from 25 attempts. Full 24h sweep, PDF, tables, canonical tags, retries and interruption recovery pending.|
|Answers 3,6|search, vectors, server|smoke and integration tests exercise three languages, context and policy. Three topic families only. Missing independent semantic support, claim generation and broad comparison.|
|Passport 4–5|passport, lab|passport.test, security.test and browser verify forged claims, stale evidence and isolated synthetic conflict. Live fact keys, date precedence and numeric validation pending.|
|Voice 8|app.js|browser clicks mic with consent dismissed. Real recognition, errors and 12 clips unverified. English source text and translated prompts only.|
|Safety 8|server, search|security.test checks refusal, private patterns, admin authorization, origin, body and rate limits. Require hardened auth, PII review and hostile-document suite.|
|Experience 3,9|index, app, widget, demo|browser passed 360/390/768/1280 and axe answer checks, host opening and closing, follow-up and reset. Keyboard audit, host isolation and config revisions pending.|
|Operations 7,9|admin, server, store|browser verifies admin rejection and read. Database restore tested separately. Live trigger, long scheduler run, approval workflow and versioned configuration pending.|
|Evaluation 11|evaluate, cases.tsv|90 development routes and warm 1/10/20 bursts. No independent gold set, human scoring, generator baseline or real voice measurements.|
|Delivery 1,2,10,12|README, REVIEW, deck, submission|Draft editable slides, real screenshots and rehearsal sequence. Recording, slide rendering, final review, visibility and submission pending.|
