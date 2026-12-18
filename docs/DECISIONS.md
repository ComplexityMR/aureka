# Decisions
Round 3 instructions supersede the challenge infrastructure note. AWS is a future design only. The supplied brief and PDFs remain private.

Local fallback uses Node 24, built-in experimental SQLite and browser modules. Docker was stopped and no model was cached at initial inspection. This deviates from the preferred typed Postgres/pgvector architecture. SQL constraints and single-process serving support a limited sample. Do not infer production throughput.

Cheerio and robots-parser replace regex HTML parsing. Follow the canonical bank domain only, including redirects. Skip unrelated publishing hosts. Suppress numeric excerpts until scope-aware fact extraction is reviewed. The independent lab exercises conflicts on explicit synthetic keys. Browser speech requires consent. Ollama is optional and only used for local ranking. Qwen3 Embedding 0.6B uses Apache-2.0 upstream weights. See package-lock for exact npm versions and license metadata.
