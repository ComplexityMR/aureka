import pptxgen from "pptxgenjs";
import { readFileSync } from "node:fs";
const ppt = new pptxgen();
ppt.layout = "LAYOUT_WIDE";
ppt.author = "Aditya Goel and Manthan Duggar";
ppt.title = "AU Navigator AI";
let number = 0;
function slide(title, lines, image) {
  const s = ppt.addSlide();
  s.background = { color: "FAF8FB" };
  const text = (value, x, y, w, h, size, options = {}) =>
    s.addText(value, {
      x,
      y,
      w,
      h,
      fontFace: "Aptos",
      fontSize: size,
      color: "352144",
      margin: 0,
      fit: "shrink",
      ...options,
    });
  s.addShape(ppt.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.33,
    h: 0.1,
    fill: { color: "E96626" },
    line: { transparency: 100 },
  });
  text("AU NAVIGATOR AI     /     DOOMSLORD", 0.65, 0.39, 8, 0.28, 13, {
    bold: true,
    color: "632977",
  });
  text(title, 0.65, 0.91, 12, 1, 34, { fontFace: "Georgia", bold: true });
  const width = image ? 6.1 : 11.9;
  lines.forEach(([tag, body], i) => {
    const y = 2.16 + 1.5 * i;
    text(tag, 0.66, y, width, 0.34, 16, { bold: true, color: "903D12" });
    text(body, 0.66, y + 0.39, width, 0.93, 18, { valign: "top" });
  });
  if (image) {
    const path = "submission/" + image + ".png",
      buf = readFileSync(path),
      ratio = buf.readUInt32BE(16) / buf.readUInt32BE(20);
    const w = Math.min(5.45, ratio * 4.9),
      h = w / ratio;
    s.addImage({ path, x: 9.87 - w / 2, y: 2 + (4.9 - h) / 2, w, h });
  }
  text(
    "AUReka 2026    /    UC1    ·    Working prototype    /    Round 3",
    0.65,
    7,
    10,
    0.25,
    11,
  );
  text(String(++number).padStart(2, "0"), 12, 7, 0.6, 0.25, 12, {
    align: "right",
  });
}
slide("AU Navigator AI", [
  [
    "AUReka 2026   /   AU Small Finance Bank",
    "Evidence-first, multilingual search inside AU Bank’s existing website.",
  ],
  ["Team doomslord", "Aditya Goel  •  Manthan Duggar"],
  [
    "UC1   /   AI-powered conversational search",
    "Independent local prototype for Round 3.",
  ],
]);
slide(
  "One question across thousands of pages",
  [
    [
      "The customer problem",
      "A search result alone leaves the customer to check which product, conditions and date apply.",
    ],
    [
      "The journey",
      "Ask in familiar words, inspect the source and continue with a follow-up.",
    ],
    ["The boundary", "Route private banking requests to official channels."],
  ],
  "home",
);
slide(
  "Show the evidence behind an answer",
  [
    [
      "Try “AU Royale PAN”",
      "Read the original excerpt. Open Claim Passport for the page, snapshot and check time.",
    ],
    [
      "Continue with “Documents?”",
      "Only the product label travels with the next question.",
    ],
    [
      "Language and speech",
      "English excerpts with multilingual prompts. Browser speech requires consent and may use external processing.",
    ],
  ],
  "search390",
);
slide(
  "When two fees disagree",
  [
    [
      "Synthetic Account X",
      "Two sources describe the same monthly fee with different amounts.",
    ],
    [
      "Controlled experiment",
      "The ungated candidate set has two claims. The gate releases the checklist and holds the fee.",
    ],
    [
      "Limit",
      "This tests a structured conflict rule. Real extraction of conflicting facts remains open.",
    ],
  ],
  "lab",
);
slide(
  "Evidence checks on downloaded pages",
  [
    [
      "One real claim, seven controlled changes",
      "The gate retained the observed document requirement and rejected all seven altered cases.",
    ],
    [
      "A PDF citation with a page number",
      "The assistant points to the document heading. It withholds financial thresholds and incomplete table rows.",
    ],
    [
      "What remains unmeasured",
      "This offline stress test cannot estimate real-world hallucination rates. Independent review remains pending.",
    ],
  ],
  "pdf",
);
slide("From sitemap to source inspector", [
  [
    "01    Content path",
    "Robots and sitemap checks → HTML and PDF extraction → content hashes → versioned SQLite snapshots.",
  ],
  [
    "02    Question path",
    "Local iframe → Node API → safety checks → topic matching → optional local reranking → exact excerpts.",
  ],
  [
    "03    Release path",
    "Check evidence identity and freshness. Suppress high-risk numeric excerpts and direct the customer to original sources.",
  ],
]);
slide(
  "Measure the coverage gap",
  [
    [
      "3,151 filtered paths",
      "The local release uses 13 selected sources, including a PDF. Full coverage remains unverified.",
    ],
    [
      "Rate-limited refresh",
      "An HTTP 429 stopped the last sweep. The incomplete job stayed inactive.",
    ],
    [
      "Operations",
      "Inspect outcomes, start a refresh or restore a fresh version with local admin access.",
    ],
  ],
  "admin",
);
const run = JSON.parse(readFileSync("submission/lexical.json"));
slide("What the development tests measured", [
  [
    "90 route checks   /   30 scenarios in three languages",
    "Initial matches were 30 English, 24 Hindi and 30 mixed. Six Hindi routing fixes brought the same set to 90 of 90.",
  ],
  [
    "Local HTTP bursts   /   lexical mode",
    run.load
      .map(
        (r) =>
          r.users +
          " users · p95 " +
          r.p95.toFixed(1) +
          " ms · " +
          r.errors +
          " errors",
      )
      .join("      "),
  ],
  [
    "Limits of the evidence",
    "These checks measure routing and short bursts. Answer quality, independent review and 12 real voice clips remain pending.",
  ],
]);
const hybrid = JSON.parse(readFileSync("submission/hybrid.json"));
slide("Local multilingual reranking", [
  [
    "Qwen3 Embedding 0.6B on CPU",
    "379 new vectors added to the local cache. Repeating the pass added zero. The optional ranker ran on " +
      hybrid.cases.filter((c) => c.mode).length +
      " final answer turns.",
  ],
  [
    "Final-turn p95 across all routes",
    hybrid.summary
      .map((r) => r.lang + " " + r.p95.toFixed(1) + " ms")
      .join("     /     "),
  ],
  [
    "When the model is busy",
    "Two vector calls can run concurrently. In the 20-request burst, two used vectors and 18 used lexical ranking. These timings include fallback.",
  ],
]);
slide("Integration and safety", [
  [
    "Widget",
    "The demo host loads a versioned script. The iframe opens on demand. Placement and launcher text are configurable.",
  ],
  [
    "Controls",
    "Loopback access, same-origin framing, token-protected administration, limited bodies and text-only rendering.",
  ],
  [
    "Remaining risks",
    "Pattern filters can miss sensitive inputs. Browser speech may leave the device. No private banking integration or transaction capability.",
  ],
]);
slide("What to challenge in the live demo", [
  [
    "Explore",
    "Open the widget and ask in Hinglish. Check the source, then ask a follow-up.",
  ],
  [
    "Challenge",
    "Introduce a synthetic disagreement. Try a private balance request and an unsupported fee.",
  ],
  [
    "Before broader use",
    "Expand verified coverage, independently score claims and test speech. Future Mumbai deployment requires approved roles, budget and monitoring.",
  ],
]);
await ppt.writeFile({ fileName: "submission/AU-Navigator-AI.pptx" });
