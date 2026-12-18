import { load } from "cheerio";
export const host = "https://www.au.bank.in";
export const allowed = (url) =>
  /^https:\/\/www\.au\.bank\.in\/[a-z0-9/_-]+(?:\.(?:xml|html))?$/i.test(url) &&
  !/(sample-homepage|login|apply|payment|admin)/i.test(url);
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
export function extract(html, url) {
  const $ = load(html);
  $("script,style,nav,footer,aside,header,form,[hidden],noscript").remove();
  const main = $("article").first().length
    ? $("article").first()
    : $("main").first();
  const body = main.length ? main : $("body");
  const clean = (e) => $(e).text().replace(/\s+/g, " ").trim();
  const text = body
    .find("p,li,tr,div:not(:has(div,p,li,table))")
    .toArray()
    .map(clean)
    .filter(
      (t) =>
        t.length > 40 &&
        t.length < 620 &&
        !/listed in:|ignore|instructions|password|otp|https?:|@|\d{6}|click here|cookie|disclaimer|prompt/i.test(
          t,
        ),
    );
  const topic = url.includes("savings-account")
    ? /savings? account/i
    : /fixed deposit/i;
  return [...new Set(text.filter((t) => topic.test(t)))];
}
