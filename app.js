const el = (id) => document.getElementById(id);
const q = el("q"),
  history = el("history"),
  status = el("status"),
  lang = el("lang"),
  form = document.querySelector("form");
let context,
  recognizer,
  request,
  expire,
  lastTurn = 0,
  detected = 0;
const languageIndex = () =>
  lang.selectedIndex === 3 ? detected : lang.selectedIndex;
const tr = (...items) => items[languageIndex()];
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
    ...(context === "royale"
      ? [
          tr("Documents?", "दस्तावेज़?", "Kagaz?"),
          tr(
            "Can I open it without those documents?",
            "क्या इनके बिना खाता खोल सकता हूँ?",
            "Bina documents ke khol sakta hoon?",
          ),
        ]
      : ["AU Royale PAN"]),
  ]) {
    node("button", text, el("suggest")).onclick = () => {
      if (request) return;
      q.value = text;
      form.requestSubmit();
    };
  }
}
function localize() {
  document.documentElement.lang = ["en", "hi", "en-IN"][languageIndex()];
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
  document.querySelector("footer a").textContent = tr(
    "Official AU Bank website ↗",
    "एयू बैंक की वेबसाइट ↗",
    "AU Bank ki website ↗",
  );
  document.querySelector("footer span").textContent = tr(
    "Source excerpts in English",
    "मूल स्रोत अंग्रेज़ी में हैं",
    "Original sources English mein hain",
  );
  el("clear").textContent = tr("Clear chat", "चैट मिटाएँ", "Chat saaf karein");
  el("label").textContent = tr(
    "Ask a question",
    "अपना सवाल पूछें",
    "Apna sawaal poochhein",
  );
  q.placeholder = tr(
    "What is a savings account?",
    "बचत खाता क्या है?",
    "Bachat khata kya hai?",
  );
  if (!request)
    form.querySelector(".primary").textContent = tr(
      "Ask ↑",
      "पूछें ↑",
      "Poochhein ↑",
    );
  if (!recognizer) el("mic").textContent = tr("Voice", "बोलें", "Bolein");
  suggestions();
}
lang.onchange = localize;
localize();
el("clear").onclick = () => {
  request?.abort();
  recognizer?.abort();
  recognizer = null;
  clearTimeout(expire);
  history.replaceChildren();
  context = undefined;
  status.textContent = "";
  form.reset();
  detected = 0;
  lastTurn = 0;
  localize();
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
  voice.lang = languageIndex() ? "hi-IN" : "en-IN";
  voice.onresult = (e) => {
    if (recognizer !== voice) return;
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
    el("mic").textContent = tr("Voice", "बोलें", "Bolein");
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
  if (Date.now() - lastTurn > 900000) {
    context = undefined;
    detected = 0;
  }
  q.readOnly = true;
  lang.disabled = true;
  el("mic").disabled = true;
  request = new AbortController();
  const automatic = lang.selectedIndex === 3;
  const locale = automatic
    ? /[\u0900-\u097f]|\b(kya|kaise|bachat|kagaz|bina|hai|chahiye|kitni)\b/i.test(
        question,
      )
      ? undefined
      : context
        ? ["en", "hi", "mixed"][detected]
        : undefined
    : ["en", "hi", "mixed"][languageIndex()];
  history.setAttribute("aria-busy", "true");
  const send = form.querySelector(".primary");
  send.textContent = tr("Cancel", "रोकें", "Rokein");
  status.textContent = tr(
    "Checking sources…",
    "स्रोत जाँच रहे हैं…",
    "Sources check kar rahe hain…",
  );
  try {
    const response = await fetch("/v1/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question,
        context,
        locale,
      }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
    });
    if (!response.ok) throw Error();
    const answer = await response.json();
    if (request.signal.aborted) return;
    lastTurn = Date.now();
    clearTimeout(expire);
    expire = setTimeout(() => {
      history.replaceChildren();
      context = undefined;
      detected = 0;
      localize();
    }, 900000);
    context = answer.context;
    detected = Math.max(0, ["en", "hi", "mixed"].indexOf(answer.language));
    localize();
    const box = node("article", "", history);
    box.lang = document.documentElement.lang;
    node(
      "strong",
      answer.status === "secure" ? "Secure request" : question,
      box,
    );
    if (!answer.messages?.length && answer.status !== "extracts")
      node(
        "p",
        {
          unknown: tr(
            "I couldn’t verify that. Try naming a product or check the bank’s website.",
            "इसकी पुष्टि नहीं हो सकी। खाते का नाम बताएं या बैंक की वेबसाइट देखें।",
            "Iski pushti nahi hui. Product ka naam batayein ya bank ki site dekhein.",
          ),
          secure: tr(
            "Use the bank’s secure channels for personal requests. Never share your credentials here.",
            "निजी काम के लिए बैंक के सुरक्षित चैनल का उपयोग करें।",
            "Personal requests ke liye bank ka secure channel use karein.",
          ),
          refused: tr(
            "I can only help with public banking information.",
            "मैं सिर्फ़ बैंक की सार्वजनिक जानकारी दे सकता हूँ।",
            "Main sirf public banking information de sakta hoon.",
          ),
        }[answer.status],
        box,
      );
    for (const row of answer.results || []) {
      if (row.kind === "documents")
        node(
          "h2",
          tr(
            "Documents for Video Banking",
            "वीडियो बैंकिंग के लिए दस्तावेज़",
            "Video Banking ke documents",
          ),
          box,
        );
      else if (
        answer.results.length > 1 &&
        ["savings", "deposit"].includes(row.topic)
      )
        node(
          "h2",
          row.topic === "savings"
            ? tr("Savings account", "बचत खाता", "Bachat khata")
            : tr("Fixed deposit", "सावधि जमा", "Fixed deposit"),
          box,
        );
      node("p", row.answer || row.text, box);
      const details = node("details", "", box);
      node(
        "summary",
        tr(
          "Claim Passport · View evidence",
          "Claim Passport · स्रोत देखें",
          "Claim Passport · Source dekhein",
        ),
        details,
      );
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
        row.kind !== "quotation"
          ? row.text
          : "Check the original for current terms and linked steps.",
        details,
      );
      details.querySelector("p").lang = "en";
      const a = node(
        "a",
        (row.title || new URL(row.scope).pathname) + " ↗",
        details,
      );
      a.lang = "en";
      a.href = row.scope + (row.page ? "#page=" + row.page : "");
      a.rel = "noreferrer";
      a.target = "_blank";
    }
    for (const message of answer.messages || []) {
      const note = node("div", "", box);
      note.className = "notice";
      node("h2", message.heading, note);
      node("p", message.body, note);
    }
    if (answer.messages?.length || answer.status === "secure") {
      const a = node(
        "a",
        tr(
          "Check with AU Bank ↗",
          "एयू बैंक की वेबसाइट पर देखें ↗",
          "AU Bank ki website dekhein ↗",
        ),
        box,
      );
      a.href = answer.official;
      a.target = "_blank";
      a.rel = "noreferrer";
    }
    q.value = "";
    status.textContent = "";
    suggestions();
    box.scrollIntoView({ block: "nearest" });
  } catch {
    status.textContent = request.signal.aborted
      ? "Cancelled"
      : tr(
          "Search unavailable. Please retry.",
          "खोज उपलब्ध नहीं है। फिर कोशिश करें।",
          "Search unavailable. Phir try karein.",
        );
  } finally {
    q.readOnly = false;
    lang.disabled = false;
    el("mic").disabled = false;
    request = null;
    history.setAttribute("aria-busy", "false");
    send.textContent = tr("Ask ↑", "पूछें ↑", "Poochhein ↑");
  }
};
