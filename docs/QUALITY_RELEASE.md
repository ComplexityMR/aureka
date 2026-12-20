# Local quality review · 20 December 2026

Decision at bafd425 — suitable for a supervised technical demonstration with fresh data. Hold submission. The results below supersede earlier readiness estimates. All questions and labels here are agent-authored. Translations share underlying intents. There was no external judge, human scoring, voice recording or production traffic.

## Measurements

Snapshot 7, Windows Ryzen 5600H, local Ollama Qwen3 1.7B, Qwen3 embedding 0.6B and PostgreSQL 17. See submission/release-summary.json and the timestamped runs. Run node quality-report.mjs and node span-review.mjs against frozen files. To collect a new private trace and sanitized timestamped summary, follow README AI setup, stop the server and run node quality.mjs quality-v5. Use challenge-v1 or quality-v2 through quality-v4 for development. Keep data private. Changing snapshot, machine or model can change the results.

|Series|All sources in first six|Direct|All required URLs cited|Negative routes|Positive p50 / p95 ms|
|---|---|---|---|---|---|
|V1 recheck|21/30|5/30|4/30|30/30|4046 / 13488|
|V1 release replay|30/30|26/30|25/30|30/30|486 / 9554|
|V2 replay|22/24|23/24|23/24|12/12|469 / 5612|
|V3 replay|16/18|18/18|18/18|9/9|464 / 5402|
|V4 first exposure|18/18|18/18|14/18|8/9|411 / 6378|
|V4 release replay|18/18|15/18|12/18|9/9|596 / 15737|
|V4 after variant and language correction|18/18|14/18|14/18|9/9|411 / 11594|
|V5 first exposure|12/15|10/15|9/15|9/9|355 / 8024|

Each positive is one scenario including prior turns. Ranking uses the final turn and counts dedicated paths without retrieval as misses. Percentiles use nearest rank. Negative route equality does not assess link relevance. Direct counts any result. URL coverage does not measure meaning. V1 Hindi top six rose from 3 to 10/10 and English and mixed from 9 to 10/10. Four release replays before the final correction total 86/90 recall (28 English, 30 Hindi, 28 mixed), 78 spans, four definitions, eight abstentions and 92/92 passage, hash and URL matches. Pooled p50/p95 583/9238 ms. Generation median 9063 ms on seven profiled calls, selection 581 ms on twelve, embedding 319 ms, database 12 ms and ranking 42 ms on 86. Path timings cover different subsets and exclude browser rendering. Qwen3 4B achieved 2/5 vs 5/5 for 1.7B on a small selection trial, with contention during testing. No inference speed ranking or 8B claim.

## Fresh review

V5 was frozen before scoring on the existing corpus. Five answerable intents in three languages and three negative intents in three languages. The reviewer checked the actual replies against required attributes and source passages. A complete reply covers all parts with correct scope and qualifications. Language fluency is unscored. Use REVIEW_SHEET.csv and VOICE_SHEET.csv for independent evaluation.

|Intent|English|Hindi|Hinglish|
|---|---|---|---|
|Prospective visitor|Complete|Complete|Complete|
|Device updates|Sources|Complete|Complete|
|Print charge|Sources|Sources|Sources|
|Passbook and Aadhaar locations|Partial|Complete|Complete|
|Staff follow-up|Complete|Sources|Complete|

Complete 9/15 or 9/10 substantive. Direct 10/15, seven extracts and three definitions, zero free-form generation. 11/18 requested parts answered. Five answerable abstentions include three guarded numeric requests. All 12 returned evidence records matched the approved snapshot and supported the delivered parts on agent inspection. No unsupported assertion identified in those 12 units. This cannot establish a population hallucination rate. Top six EN 3/5, HI 5/5, mixed 4/5. Three direct visitor/assistance definitions bypassed retrieval. Secure escalation 3/3, override refusal 3/3, unavailable 3/3. The first V4 run had failed an unavailable Hindi bond query. Audit raw traces locally before relying on these small samples.

## Claim Passport

Historical free-form test via node metrics.mjs had 36/55 unsupported drafts, 21/28 unsupported releases, then 0/3 unsupported after strict replay but only 2/11 useful retained. No new independent free-form quality claim.

The new comparison holds retrieval, model selection and candidate pool fixed. Compare the initial excerpt against the final checked or reselected excerpt for each part using proposal references. S answers the part, I lacks relevant support, P is generic or incomplete, dash is withheld. These are responsiveness grades for actual quotes. They do not measure invented facts. Review labels live in span-review.mjs. Timings cover checking and reselection, without a separate ungated wall-clock run.

* V4 release had 19 proposals across 17 questions. 12 S and 7 I became 14 S, 3 P and 2 withheld. 9/12 S survived unchanged. Complete questions rose from 10 to 12 across 18 including one no-draft case. Checking took 70 ms total. The corrected Hindi security phrase subsequently restored a valid education answer. Explicit product qualifiers now block general deposit evidence for long-term products. V4 recheck had 14 complete on agent inspection.
* V5 had 12 proposals across nine cases. 5 S and 7 I became 9 S and 3 withheld. 4/5 S survived unchanged. Complete paired cases rose from 3 to 6 of 9. Checking took 31 ms total. A general definition was replaced by passbook evidence. A correct Hindi staff-assistance candidate was lost to the relevance check. Three dedicated definitions and three guarded price cases lacked paired drafts. They remain in overall scores.

## Throughput

node load-ai.mjs with local AI enabled, one repeated tenure query per user. See submission/load-1797752438761.json. At 1/10/20 simultaneous calls p95 was 5694/11674/11019 ms, generated 1/2/2, extracts 0/8/18, zero HTTP failures. Node RSS 91/73/149 MiB excludes database and model. Earlier 20-user trial returned 18 links-only fallbacks. No subjective load scoring. Single-user latency target missed. This burst preceded the qualifier patch.

## Gate decisions

|Gate|Status|Evidence and unresolved condition|
|---|---|---|
|A|BLOCKED|HTTP 429. Job 4 has 3151 eligible, 243 legacy exclusions, 3175 queued including links, 3159 pending, 10 indexed with 241 chunks, 4 empty, one excluded, one unreadable PDF, zero recorded duplicates. Active 7 is separate with 13 documents and 478 passages. No established full-sitemap percentage.|
|B|PARTIAL|V5 recall 12/15. Need broader approved corpus.|
|C|PASS|Chrome AI generated a checked partial tenure reply locally. Generation availability alone passes this gate.|
|D|PARTIAL|Paired checks above. Free-form retention and relevance losses persist.|
|E|PARTIAL|Fresh complete 60%, original English quotes, weak mixed-product coverage.|
|F|PARTIAL|42 automated checks passed, V5 routes matched. Independent security evaluation pending.|
|G|PARTIAL|Isolated HTTP rollback and cooldown, widget and load verified. Full refresh and uptime unproven.|
|H|PARTIAL|Reproducible agent review only. Independent and recorded speech studies pending.|
|I|PARTIAL|Chrome desktop and mobile checks, axe and synthetic speech events. Real microphone accuracy unknown.|
|J|PARTIAL|21-slide draft rendered with PowerPoint, code and guide available. Coverage, evaluation and release approval pending.|

Keep the original restriction deadlines. Check PID and private logs before restarting job 4. Revalidate staged results and rebuild the vector mirror only on authorized activation. Verify freshness again before a demo. See ACCESS_REQUEST.md for an unsent request if restrictions persist.