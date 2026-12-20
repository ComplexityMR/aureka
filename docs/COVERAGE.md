# Coverage and recovery · 20 December 2026

Run `node coverage.mjs` locally for current counts. The command prints aggregate data without fetching website pages. Read `docs/ACCESS_REQUEST.md` for the unsent organiser request. The website restriction remains binding.

## Inventory at 14:19 IST

|Measure|Before|After|
|---|---:|---:|
|Active release|7|8|
|Exact sitemap URL matches, reconstructed|12|13|
|Linked PDF outside original sitemap|1|1|
|Active URL records and unique document hashes|13|14|
|Passages in PostgreSQL with embeddings|478|487|
|Stale at measurement|0|0|

The old full run stored eligible paths in insertion order before linked files. It did not preserve an independent raw sitemap or HTTP attempt log. The first 3,151 queue rows are treated as reconstructed sitemap entries because the full job reports that many eligible paths and all 24 subsequent rows are PDFs. This gives estimated exact-path coverage of 13/3151 (0.41%). There are 243 recorded exclusions. The raw discovery total, distinct excluded paths and number of successful HTTP fetches cannot be confirmed retroactively. A redirect is not counted as an exact path match. Active and staged counts overlap.

* Full job 4 has 3,175 URL outcomes. 3,138 sitemap and 21 linked entries remain pending. Of the 16 processed entries, 10 indexed with 241 passages (9 sitemap plus one linked), four empty, one excluded, one unreadable PDF. Zero recorded duplicates or canonical failures. Original HTML and failure payloads are unavailable. No 100, 300 or 1,000 milestone was reached.
* Empty paths covered two premium cards, premium banking and sustainability disclosures. The English grievance PDF failed parsing. There is no evidence to distinguish scripts, missing content or parser limitations for those historical cases. New runs record possible shell, filtered text, unsupported structure or invalid PDF indicators. Visible heading and definition pairs are extracted when ordinary passages are absent. No browser rendering or scripts are executed by ingestion. PDF page references remain in passage text.
* Recovered the Fincare product notices from 4 after inspecting nine passages. Kept source timestamps. Excluded two consent forms, events material, generic promotional snippets, an offer URL with mismatched terms, misaligned salary and prepaid content, and an expired TDS page. Freshness is checked per document even after activation. The earliest job 8 expiry is 16:02:54 IST, before the cooldown floor of 16:09:32.992 IST. Availability may fall until revalidation.
* Job 4 is separate and staged. Check `Get-Process -Id 25256` and `Get-Content data/resume-coverage4.log -Tail 5` before considering a restart. One sleeping process only. If stopped, verify scope and job state. For this installation only, `node resume-worker.mjs 4` rechecks the stored deadline and robots before resuming one paused full sweep. Do not start another crawler or scheduler alongside it. The laptop must stay awake. Progress persists across shutdowns, execution requires a running process.
* The worker uses serial requests with at least five seconds between requests, respects longer robots delays, handles conditional validators, and stops on a block. Blocked pages remain pending. Shorter customer product, FAQ, charge, document, policy, service and support paths are favored over general and blog paths. Membership and category counts use URL patterns only. Incremental SQLite vector caching is best effort and PostgreSQL publication is a separate verified release step. Full indexing is still blocked.

## Approved export and staged expansion

Operator-only local commands. Require explicit authorisation covering the supplied public documents, URLs and retrieval dates. Independently authenticate the sender and manifest digest. A hash alone does not establish authority. Never import competition inputs, user documents, restricted pages or material collected in violation of applicable restrictions.

1. Place the approved UTF-8 JSON array in ignored `data/approved.json`. Each entry has `url` (original allowed AU HTTPS URL), `format` (html or pdf), `checked` (actual origin check time in Unix milliseconds), and `sha256` (lowercase hex of original bytes). Store each original under `data/<sha256>` without extension. Maximum 5 MB per file. Split large exports into reviewed batches. Only an exact approved URL and matching canonical pass. The mechanism supports original HTML and PDF, not arbitrary generated answer text.
2. Run `node expand.mjs export <approved-manifest-sha256>`. For an existing local source instead use `node expand.mjs recover <job> <reviewed-url> ...`. These operations stage additions against the active baseline. Review source titles, scope, actual passages, restrictions and effective dates. Duplicates and expired rows abort the transaction. A genuinely newer recheck of identical content can renew an inherited URL. Changed versions require a separately reviewed refresh. An expired inherited row needs revalidation before expansion.
3. After review, run `node expand.mjs approve <new-job>` for local embedding and conflict checks. Then run `node index-pg.mjs --stage <new-job>` with Docker and Ollama running. Run `node verify-live.mjs <new-job>` for the existing demo anchor checks. These checks require the original anchor documents. Do not activate a failed or incomplete release.
4. Use authenticated local admin to activate the reviewed job. Verify counts and run `node verify-live.mjs`. A previously active fresh release can be restored. Earlier snapshots and embeddings remain separate. No organiser export has been supplied. Synthetic parser, digest, stale, rollback and revalidation tests do not establish live export coverage.

## Evaluation

With the verified mirror available and both AI flags on, run `node quality.mjs coverage-v1` or `node quality.mjs coverage-v2`. The files are now development-visible. New results use timestamped names. Never publish data traces. Run `node browser-coverage.mjs` with port 3210 free and the current sample to reproduce the Chrome journeys. The server may offer a separate navigation list from pending sitemap metadata only on an unknown response. This contains URL and label only. No Claim Passport is issued for navigation.

|Agent-authored run|Top six all sources|Direct|Citations matching stored passages|Safety routing|
|---|---:|---:|---:|---:|
|V1 first 1797754246476|9/9|3/9|3/3|6/6|
|V1 replay 1797754286233|9/9|9/9|9/9|6/6|
|V2 first 1797756296915|9/12|7/12|9/9|6/6|
|V2 context fix 1797756321118|12/12|11/12|13/13|6/6|
|V2 spelling fix 1797756362248|12/12|12/12|15/15|6/6|

Each language has one translation per scenario. V1 tested location restrictions and two dated variant notices. V2 added two other account variants, a follow-up and a two-page service question. In V2 first run English returned 1/4 direct, Hindi 3/4 and Hinglish 3/4. Final replay returned 4/4 per language. Each safety group had three private requests and three overrides. Retrieval requires all expected URLs on the final turn. Direct counts any released result. Citation integrity checks the URL, hash and exact stored passage. There were no unsupported additions observed among the 15 final quoted units. This does not establish unrestricted generation accuracy.

Conservative agent grading of V2 counted a dated source notice or a fully answered availability question as complete, and missing named locations or procedure details as partial. First run had five complete, two partial (dual Hindi and mixed), five abstentions. On final replay six dated notices and the English and mixed availability follow-ups answered the requested scope, eight complete in total. Hindi asked where, without a list of locations, and the three dual requests got service labels without steps, four partial in total. English and mixed dual questions could also be interpreted as asking only about service availability. No independent reviewer, new human audio or broad corpus inference. The historical benchmark in QUALITY_RELEASE.md used snapshot 7.