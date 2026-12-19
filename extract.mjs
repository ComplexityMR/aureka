import { load } from "cheerio";
export const host = "https://www.au.bank.in";
export const allowed = (url) =>
  /^https:\/\/www\.au\.bank\.in\/[a-z0-9/_-]+(?:\.(?:xml(?:\.gz)?|html|pdf))?$/i.test(
    url,
  ) &&
  !/(sample-homepage|login|apply|payment|admin|product-disclosure-statement-au-bank\.pdf|signator|direct-selling-agent|employee|unclaimed|defaulter)/i.test(
    url,
  );
export function parseMap(xml) {
  const $ = load(xml, { xml: true });
  if (!$("urlset,sitemapindex").length) throw Error("invalid map");
  return {
    nested: !!$("sitemapindex").length,
    urls: $("url>loc,sitemap>loc")
      .toArray()
      .map((el) => $(el).text().trim()),
  };
}
export function article(html, url) {
  const $ = load(html);
  const canonical = $('link[rel="canonical"]').attr("href");
  const target = canonical ? new URL(canonical, url).href.split("#")[0] : url;
  if (!allowed(target)) throw Error("canonical");
  const pdfs = $("a[href]")
    .toArray()
    .map((el) => {
      try {
        return new URL($(el).attr("href"), url).href.split("#")[0];
      } catch {
        return "";
      }
    })
    .filter((u) => allowed(u) && /\.pdf$/i.test(u));
  return {
    target,
    title: $("title").first().text().trim().slice(0, 200),
    pdfs,
    passages: extract(html, url),
  };
}
export function extract(html, url) {
  const $ = load(html);
  $("script,style,nav,footer,aside,header,form,[hidden],noscript").remove();
  const main = $("article").first().length
    ? $("article").first()
    : $("main").first();
  const body = main.length ? main : $("body");
  const clean = (e) => $(e).text().replace(/\s+/g, " ").trim();
  const tables = [];
  body.find("table").each((_, table) => {
    const rows = $(table)
      .find("tr")
      .toArray()
      .map((r) => $(r).children("th,td").toArray().map(clean));
    const columns = rows.shift();
    if (!columns?.length || $(table).find("[rowspan],[colspan]").length) return;
    for (const cells of rows)
      if (cells.length === columns.length && cells.every(Boolean))
        tables.push(
          cells.map((cell, i) => columns[i] + " = " + cell).join(" | "),
        );
  });
  const text = body
    .find("p,li,div:not(:has(div,p,li,table))")
    .toArray()
    .filter((e) => !$(e).parents("table").length)
    .map(clean)
    .concat(tables)
    .filter(
      (t) =>
        t.length > 40 &&
        t.length < 620 &&
        !/listed in:|ignore|instructions|password|otp|https?:|@|\d{6}|click here|cookie|disclaimer|prompt/i.test(
          t,
        ),
    );
  return [...new Set(text)].slice(0, 250);
}
