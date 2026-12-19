const el = (id) => document.getElementById(id);
const q = el("q"),
  history = el("history"),
  status = el("status"),
  lang = el("lang"),
  form = document.querySelector("form");
let context, recognizer, request;
const tr = (...items) => items[lang.selectedIndex];
const node = (tag, text, parent) => {
  const e = document.createElement(tag);
  e.textContent = text;
  parent.append(e);
  return e;
};
function suggestions() {
  el("suggest").replaceChildren();
  for (const text of [
    tr("Savings account", "बचत खाता", "Bachat khata"),
    tr("Fixed deposit", "सावधि जमा", "FD kya hai"),
    context ? tr("Documents?", "दस्तावेज़?", "Kagaz?") : "AU Royale PAN",
  ]) {
    node("button", text, el("suggest")).onclick = () => {
      q.value = text;
      form.requestSubmit();
    };
  }
}
lang.onchange = () => {
  document.documentElement.lang = ["en", "hi", "en-IN"][lang.selectedIndex];
  document.querySelector("h1").textContent = tr(
    "What would you like to know?",
    "आप क्या जानना चाहते हैं?",
    "Aap kya jaanna chahte hain?",
  );
  el("intro").textContent = tr(
    "Explore selected AU Bank pages. General information only. Never share private details.",
    "केवल सामान्य जानकारी। निजी विवरण साझा न करें।",
    "Sirf general jaankari. Private details share na karein.",
  );
  suggestions();
};
lang.onchange();
el("clear").onclick = () => {
  request?.abort();
  recognizer?.abort();
  history.replaceChildren();
  context = undefined;
  status.textContent = "";
  form.reset();
  suggestions();
  q.focus();
};
el("mic").onclick = () => {
  if (recognizer) {
    recognizer.stop();
    return;
  }
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) {
    status.textContent = "Voice unavailable. Please type.";
    return;
  }
  if (
    !confirm(
      "Your browser may send audio to an external speech service. Avoid private details. Mixed speech may be inaccurate. Continue?",
    )
  )
    return;
  const voice = new Speech();
  recognizer = voice;
  voice.lang = lang.selectedIndex ? "hi-IN" : "en-IN";
  voice.onresult = (e) => {
    q.value = e.results[0][0].transcript.slice(0, 250);
    q.focus();
    status.textContent = "Review your transcript before sending.";
  };
  voice.onerror = () =>
    (status.textContent = "Voice unavailable. Retry or type.");
  const timer = setTimeout(() => voice.stop(), 20000);
  voice.onend = () => {
    clearTimeout(timer);
    recognizer = null;
    el("mic").textContent = "Voice";
  };
  el("mic").textContent = "Stop";
  status.textContent = "Listening…";
  voice.start();
};
form.onsubmit = async (event) => {
  event.preventDefault();
  if (request) {
    request.abort();
    return;
  }
  const question = q.value.trim();
  if (
    /otp|pin\b|cvv|password|पासवर्ड|ओटीपी|@|(?:\p{N}[\s.-]*){5}/iu.test(question)
  ) {
    form.reset();
    status.textContent = "Please leave out private information.";
    return;
  }
  request = new AbortController();
  const send = form.querySelector(".primary");
  send.textContent = "Cancel";
  status.textContent = "Searching…";
  try {
    const response = await fetch("/v1/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question,
        context,
        locale: ["en", "hi", "mixed"][lang.selectedIndex],
      }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
    });
    if (!response.ok) throw Error();
    const answer = await response.json();
    context = answer.context;
    const box = node("article", "", history);
    node(
      "strong",
      answer.status === "secure" ? "Secure request" : question,
      box,
    );
    node(
      "p",
      {
        unknown: tr(
          "No reliable match in this sample.",
          "भरोसेमंद जानकारी नहीं मिली।",
          "Verified jaankari nahi mili.",
        ),
        secure: tr(
          "Use official secure banking channels.",
          "आधिकारिक बैंकिंग सेवा का उपयोग करें।",
          "Official banking channel use karein.",
        ),
        refused: "I can only search public banking pages.",
        extracts: tr(
          "From the bank’s pages",
          "बैंक के पृष्ठों से",
          "Bank ke pages se",
        ),
      }[answer.status],
      box,
    );
    for (const row of answer.results || []) {
      node("p", row.answer || row.text, box);
      const details = node("details", "", box);
      node("summary", "Claim Passport · Inspect source", details);
      node(
        "small",
        "Exact excerpt · snapshot " +
          row.job +
          " · " +
          row.hash.slice(0, 10) +
          " · checked " +
          new Date(row.checked).toLocaleString(),
        details,
      );
      node(
        "p",
        row.kind === "documents" || row.kind === "locator"
          ? row.text
          : "Check the original for current terms and linked steps.",
        details,
      );
      const a = node("a", new URL(row.scope).pathname + " ↗", details);
      a.href = row.scope + (row.page ? "#page=" + row.page : "");
      a.rel = "noreferrer";
      a.target = "_blank";
    }
    if (answer.hold)
      node(
        "p",
        answer.hold === "fee"
          ? tr(
              "Fee withheld. I could not verify current charges.",
              "शुल्क की पुष्टि नहीं हुई।",
              "Fee verify nahi hui.",
            )
          : "The sources differ. Check directly with the bank.",
        box,
      );
    q.value = "";
    status.textContent = "";
    suggestions();
    box.scrollIntoView({ block: "nearest" });
  } catch {
    status.textContent = request.signal.aborted
      ? "Cancelled"
      : "Search unavailable. Please retry.";
  } finally {
    request = null;
    send.textContent = "Ask ↑";
  }
};
