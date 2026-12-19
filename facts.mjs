// Only structured tables with explicit scope can enter the numeric review queue.
const required = ["product", "segment", "condition"];
const optional = ["effective from", "valid until"];
function date(value, fallback) {
  if (value === undefined) return fallback;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const t = Date.parse(value + "T00:00:00+05:30");
  if (
    !Number.isFinite(t) ||
    new Date(t + 19800000).toISOString().slice(0, 10) !== value
  )
    return NaN;
  return t;
}
export function fact(text) {
  text = text.replace(/^\[PDF p\.\d+\] /, "");
  const fields = new Map();
  for (const item of text.split(" | ")) {
    const pair = item.split(" = ");
    if (pair.length !== 2 || !pair[1].trim()) return;
    const label = pair[0].trim().toLowerCase();
    if (fields.has(label)) return;
    fields.set(label, pair[1].trim());
  }
  if (required.some((k) => !fields.has(k))) return;
  const extra = [...fields.keys()].filter(
    (k) => ![...required, ...optional].includes(k),
  );
  if (extra.length !== 1) return;
  const type = extra[0];
  if (!["monthly fee", "annual fee", "interest rate p.a."].includes(type))
    return;
  const rate = type === "interest rate p.a.";
  const value = fields.get(type);
  if (
    !(
      rate
        ? /^\d{1,2}(?:\.\d{1,3})?\s*%$/
        : /^(?:₹|INR)\s*\d{1,7}(?:\.\d{1,2})?$/
    ).test(value)
  )
    return;
  const start = date(fields.get("effective from"), -Infinity);
  const end = date(fields.get("valid until"), Infinity) + 86400000;
  if (!(start < end)) return;
  const scope = required.map((k) => fields.get(k).toLowerCase());
  const unit = rate
    ? "% p.a."
    : type === "monthly fee"
      ? "INR/month"
      : "INR/year";
  return {
    key: JSON.stringify([...scope, type, unit]),
    value,
    magnitude: Number(value.replace(/[^0-9.]/g, "")),
    unit,
    start,
    end,
  };
}
export function inspectFacts(pages, now = Date.now()) {
  const groups = new Map();
  for (const p of pages) {
    JSON.parse(p.passages).forEach((text, index) => {
      if (!text.includes(" = ")) return;
      const parsed = fact(text);
      if (!parsed) return;
      const bucket = groups.get(parsed.key) || [];
      bucket.push({
        ...parsed,
        id: p.hash + "-" + index,
        url: p.url,
        checked: p.checked,
      });
      groups.set(parsed.key, bucket);
    });
  }
  const flagged = [];
  for (const group of groups.values()) {
    for (const item of group) {
      const reason =
        item.start > now
          ? "future"
          : item.end <= now
            ? "expired"
            : !Number.isFinite(item.checked) ||
                item.checked > now ||
                now - item.checked >= 86400000
              ? "stale"
              : group.some(
                    (other) =>
                      other.start <= now &&
                      now < other.end &&
                      other.magnitude !== item.magnitude,
                  )
                ? "conflict"
                : "review";
      flagged.push({ id: item.id, url: item.url, reason, unit: item.unit });
    }
  }
  return flagged;
}
