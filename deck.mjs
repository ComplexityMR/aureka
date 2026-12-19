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
  if (number === 0) {
    s.background = { color: "391450" };
    text("AUReka 2026     /     AU Small Finance Bank", 0.8, 0.7, 11, 0.6, 19, {
      color: "F8D7B6",
      bold: true,
    });
    text(title, 0.8, 2.0, 12, 1.15, 55, {
      fontFace: "Georgia",
      bold: true,
      color: "FFFFFF",
    });
    text(lines[0][1], 0.85, 3.36, 10, 0.95, 24, { color: "F4EBFA" });
    text(
      "Team doomslord     /     Aditya Goel and Manthan Duggar",
      0.85,
      5.6,
      11,
      0.5,
      20,
      { bold: true, color: "FFFFFF" },
    );
    text(
      "UC1     ·     Conversational search     /     Round 3     /     Independent local prototype",
      0.85,
      6.24,
      11,
      0.42,
      15,
      { color: "F8D7B6" },
    );
    number++;
    return;
  }
  text("AU NAVIGATOR AI     /     DOOMSLORD", 0.65, 0.39, 8, 0.28, 13, {
    bold: true,
    color: "632977",
  });
  text(title, 0.65, 0.91, 12, 1, 34, { fontFace: "Georgia", bold: true });
  const width = image ? 6.1 : 11.9;
  if (title.startsWith("From sitemap")) {
    const paths = [
      ["Content", "Robots and sitemap", "HTML and PDF", "SQLite + pgvector"],
      [
        "Question",
        "Widget and Node API",
        "Safety and context",
        "Hybrid top six",
      ],
      ["Answer", "Qwen3 draft", "Claim Passport", "Citations or limits"],
    ];
    paths.forEach(([label, ...nodes], i) => {
      const y = 2.1 + 1.36 * i;
      text(label, 0.66, y, 1.8, 0.94, 18, { bold: true, color: "873810" });
      nodes.forEach((node, j) => {
        const x = 2.45 + 3.5 * j;
        text(node, x, y, 3.05, 0.94, 17, {
          align: "center",
          bold: true,
          fill: { color: i === 2 ? "4C1C69" : "EDE4F3" },
          color: i === 2 ? "FFFFFF" : "391450",
        });
        if (j < 2)
          text("→", x + 3.05, y, 0.45, 0.94, 20, {
            align: "center",
            color: "873810",
          });
      });
    });
    text(
      "478 passages • 13 documents • Local Qwen3 1.7B and 0.6B embeddings • Narrow answers retain dedicated checks.",
      0.65,
      6.19,
      12,
      0.47,
      16,
    );
  } else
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
      "Customers may have to compare several pages to tell which product, conditions and dates apply.",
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
  "A definition without a sales pitch",
  [
    [
      "Ask “What is a savings account?”",
      "Explain storing money, earning interest and accessing funds. Keep product applications out of the answer.",
    ],
    [
      "Check the explanation",
      "Expand Claim Passport to compare the answer with the original English passage, page and check time.",
    ],
    [
      "Why ranking changed",
      "A generic definition and a named product checklist now use separate evidence rules.",
    ],
  ],
  "definition",
);
slide(
  "Answer each part separately",
  [
    [
      "AU Royale documents",
      "The verified checklist applies to Video Banking. The response keeps that condition with the document names.",
    ],
    [
      "Monthly fee",
      "The index cannot verify a current charge. The assistant directs the customer to the bank instead of guessing.",
    ],
    [
      "Conversational follow-up",
      "Ask about opening without those documents. The assistant checks the source again and flags the missing exception.",
    ],
  ],
  "multipart",
);
slide(
  "Speak the customer’s language",
  [
    [
      "English, Hindi and Hinglish",
      "Select a language or use automatic detection. Supported answers use checked wording, with the original source in English.",
    ],
    [
      "Within one tab",
      "The conversation retains the topic and language for follow-ups. Clear chat resets the topic. Inactive history expires after 15 minutes.",
    ],
    [
      "Voice input",
      "Speech may leave the device with consent. We tested controls with synthetic events. Audio accuracy remains unmeasured.",
    ],
  ],
  "hindi",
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
slide(
  "One question, two rows of evidence",
  [
    [
      "Aadhaar updates",
      "The assistant reads separate rows for personal details and biometrics. Each answer keeps the applicability condition.",
    ],
    [
      "Check the original",
      "Expand either Claim Passport to see the English row behind that part of the answer.",
    ],
    [
      "Charges remain open",
      "The service list cannot establish a current fee. The customer gets a separate notice and an official link.",
    ],
  ],
  "services",
);
slide("From sitemap to source inspector", [
  [
    "01    Content path",
    "Robots and sitemap checks → HTML and PDF extraction → content hashes → versioned SQLite snapshots.",
  ],
  [
    "02    Question path",
    "Local iframe → Node API → safety checks → topic matching → verified answer templates → optional local ranking of multiple candidates.",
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
      "An HTTP 429 stopped the last sweep. The partial job stayed inactive. Retry deadlines and missing source checks protect the last snapshot.",
    ],
    [
      "Operations",
      "Inspect outcomes, start a refresh or restore a fresh version with local admin access.",
    ],
  ],
  "admin",
);
const run = JSON.parse(readFileSync("submission/lexical.json"));
slide(
  "A question beyond the topic rules",
  [
    [
      "Find the passage",
      "Lexical ranking and multilingual vector search retrieve an article about deposit terms.",
    ],
    [
      "Generate and check",
      "The local model drafts claims. A second call checks evidence alongside rules for source scope, conditions and wording.",
    ],
    [
      "Show what survived",
      "In this run one explanation passed. The second claim contained a financial range and was withheld.",
    ],
  ],
  "ai390",
);
slide("How much did the gate catch?", [
  [
    "Same 55 drafts  /  29 questions",
    "Single-agent review marked 36 claims unsupported. The first gate still released 21 unsupported claims among 28. Matching a citation alone missed errors.",
  ],
  [
    "Stricter replay  /  3 claims retained",
    "No retained claim was graded unsupported. One was irrelevant. Only two questions kept a useful claim, down from eleven before filtering.",
  ],
  [
    "Cost of verification",
    "Initial median verification took 3.94 seconds per drafted case. The stricter replay reused those decisions. Independent bilingual review is pending.",
  ],
]);
slide("Where generalisation falls short", [
  [
    "60 agent-authored cases  /  20 per language",
    "On 30 answerable cases, retrieval found every required source in the first six for 21. English 9 of 10, Hindi 3 of 10, mixed 9 of 10.",
  ],
  [
    "Recheck after reviewing failures",
    "Only 5 of 30 answerable cases received direct responses. Four included every expected source. All 30 remaining routes matched, but some fallback links were unrelated.",
  ],
  [
    "What needs work",
    "Broader fresh coverage, independent multilingual entailment and better clarification. These questions became development-visible after the first run.",
  ],
]);
slide("What the development tests measured", [
  [
    "90 route checks   /   30 scenarios in three languages",
    "The latest run matched " +
      run.summary.reduce((n, g) => n + g.matched, 0) +
      " expected routes. All questions were known during development. No independent accuracy score is available.",
  ],
  [
    "Local HTTP bursts   /   lexical mode",
    run.load
      .map(
        (r) =>
          r.users +
          (r.users === 1 ? " user · p95 " : " users · p95 ") +
          r.p95.toFixed(1) +
          " ms · " +
          r.errors +
          " errors",
      )
      .join("      "),
  ],
  [
    "Limits of the evidence",
    "All " +
      run.cases.flatMap((c) => c.citations).length +
      " citations matched stored text. That check cannot establish answer correctness. Human review and 12 voice clips remain pending.",
  ],
]);
const hybrid = JSON.parse(readFileSync("submission/hybrid.json"));
slide("Earlier constrained route benchmark", [
  [
    "Qwen3 Embedding 0.6B on CPU",
    "In this earlier run, the ranker only reorders verified candidates. It ran on " +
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
    "What the load test exercised",
    "The savings query has one verified answer. All burst requests skipped vector ranking. The timings measure that single-answer path.",
  ],
]);
const load = JSON.parse(readFileSync("submission/load-ai.json"));
slide(
  "Local model under simultaneous requests",
  load.map((r) => [
    r.users + " concurrent  /  p95 " + (r.p95 / 1000).toFixed(2) + " seconds",
    r.generated +
      " generated responses, " +
      r.withLinks +
      " source fallbacks, " +
      r.errors +
      " HTTP errors. " +
      r.rps.toFixed(2) +
      " responses/s including fallbacks. Node RSS " +
      r.nodeRssMiB +
      " MiB.",
  ]),
);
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
