export function verify(candidate, corpus, now = Date.now()) {
  const source = corpus.find((row) => row.id === candidate.id);
  if (
    !source ||
    source.job !== candidate.job ||
    !Number.isFinite(source.checked) ||
    source.hash !== candidate.hash ||
    source.scope !== candidate.scope ||
    source.text !== candidate.text ||
    source.key !== candidate.key
  )
    return "unsupported";
  if (
    now - source.checked >= 86400000 ||
    source.checked > now ||
    source.expires <= now
  )
    return "stale";
  if (
    source.key &&
    corpus.some(
      (row) =>
        row.scope === source.scope &&
        row.key === source.key &&
        row.text !== source.text &&
        !(row.expires <= now),
    )
  )
    return "conflict";
  return "supported";
}
