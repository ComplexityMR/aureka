# Decisions
Round 3 instructions supersede the challenge infrastructure note. AWS is a future design only. The supplied brief and PDFs remain private.

Local fallback uses Node 24, built-in experimental SQLite and browser modules. Docker was stopped and no model was cached at initial inspection. This deviates from the preferred typed Postgres/pgvector architecture. SQL constraints and single-process serving support a limited sample. Do not infer production throughput.

Cheerio and robots-parser replace regex HTML parsing. Follow the canonical bank domain only, including redirects. Skip unrelated publishing hosts. Suppress numeric excerpts until scope-aware fact extraction is reviewed. The independent lab exercises conflicts on explicit synthetic keys. Browser speech requires consent. Ollama is optional and only used for local ranking. Qwen3 Embedding 0.6B uses Apache-2.0 upstream weights. See package-lock for exact npm versions and license metadata.

December 19. Replaced the ingestion topic filter with broad extraction and kept customer answers scope-limited. Require an independently matched product, channel and complete document pair before rendering a localized document template. A PDF heading may direct users to a page without restating policy. Suppress unverifiable fees. Keep the old active snapshot on blocked refresh and use a separately validated subset for this local demonstration. A 24-hour cooldown after site blocking is a conservative project setting.

## Conversational refinement
The original scorer rewarded Video Banking even for generic savings queries. Its broad interest filter suppressed the definition itself. Separate the concepts of earning interest and quoting a rate. Match the product, source path and supporting language before rendering bounded summaries. A change to the source wording can cause a conservative miss. Explicitly decline unverified financial terms or exceptions. Keep source text available for review.

The Ryzen laptop with 16 GB RAM and 4 GB VRAM already runs the optional CPU embedding model. No generative model is cached for this application. A new model would add memory, latency and a verification burden for six narrow topic families. Keep local generation deterministic and skip reranking single answers. The optional vector path can change order only after verification. No new dependency or model was installed.

## Phase 3
Require explicit row alignment before labeling PDF fields. Propagate only bounded rectangular HTML spans. Keep ambiguous rows out of financial review and compare amounts within an exact product, segment, condition and unit. The midnight date fixture now uses a check one minute before evaluation because future timestamps fail freshness. Separate assertions cover future and day-old evidence. Stage refreshes with missing prior URLs or unsuccessful outcomes. Respect longer retry deadlines across restarts.

Use narrow service-specific source patterns and multilingual summaries so the original applicability condition survives. Clear unsupported variant context. Keep the Web Speech API behind explicit consent and transcript review. Synthetic recognition events are isolated in browser testing.

## December 20 · General retrieval
Keep SQLite authoritative for crawler jobs and atomic activation. Mirror active documents as versioned chunks with URL, title, digest, timestamp, passage and 1024-dimensional embeddings in local PostgreSQL. Index in one transaction. Join search hits against validated active source references before prompting. Missing PG falls back to lexical. A rollback without a matching mirror requires reindexing for semantic search. No bulk source redistribution.

Generation and assessment use separate stateless requests through an injectable interface. GPU cold-start timed out, so local Qwen3 1.7B runs CPU-only with 4096 tokens. No external provider is necessary. Omit arbitrary URLs and use integer passage references. The second pass was demonstrably over-permissive. A strict material-term check now vetoes unsupported wording. Preserve original paired failures. Do not lower thresholds merely to boost response count.

## December quality checkpoint

See [measured gates and failure analysis](QUALITY_RELEASE.md) for the current UC1 evidence, replacing earlier readiness estimates. Preserve the separate active and staged versions. On fresh authorized data use node quality.mjs quality-v5 with AI enabled for a timestamped development rerun. Run node quality-report.mjs and node span-review.mjs for frozen metrics. General discovery favors checked passages to reduce unsupported paraphrases. Free-form inference remains available. No full coverage or independent evaluation claim.
