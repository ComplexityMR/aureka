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
    ...(context === "dbu"
      ? [
          tr("Who can visit?", "कौन जा सकता है?", "Kaun ja sakta hai?"),
          tr("Can staff help?", "मदद मिलती है?", "Staff se madad?"),
        ]
      : context === "aadhaar"
        ? [
            tr("Mobile number update?", "मोबाइल नंबर अपडेट?", "Mobile update?"),
            tr("Biometric updates?", "बायोमेट्रिक अपडेट?", "Biometric updates?"),
          ]
        : [tr("Savings account", "बचत खाता", "Bachat khata")]),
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
      : [
          "AU Royale PAN",
          ...(context
            ? []
            : [
                tr("Digital Banking Unit", "डिजिटल बैंकिंग यूनिट", "DBU kya hai"),
                tr("Aadhaar services", "आधार सेवा", "Aadhaar services kya hai"),
              ]),
        ]),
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
lang.onchange = () => {
  cancelVoice();
  localize();
};
localize();
el("clear").onclick = () => {
  request?.abort();
  cancelVoice();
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
const mic = el("mic");
function resetVoice(voice) {
  if (recognizer !== voice) return;
  recognizer = null;
  mic.setAttribute("aria-pressed", "false");
  mic.textContent = tr("Voice", "बोलें", "Bolein");
}
function cancelVoice() {
  const current = recognizer;
  if (!current) return;
  resetVoice(current);
  current.abort();
  status.textContent = tr(
    "Recording cancelled.",
    "रिकॉर्डिंग रद्द की गई।",
    "Recording cancel hui.",
  );
}
window.addEventListener("pagehide", cancelVoice);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cancelVoice();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && recognizer) {
    event.preventDefault();
    cancelVoice();
  }
});
mic.onclick = () => {
  if (recognizer) {
    recognizer.stop();
    return;
  }
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) {
    status.textContent = tr(
      "Voice unavailable in this browser. Please type.",
      "इस ब्राउज़र में वॉइस उपलब्ध नहीं है। कृपया टाइप करें।",
      "Browser mein voice available nahi hai. Type karein.",
    );
    return;
  }
  if (
    !confirm(
      tr(
        "Your browser may send audio to an external speech service. Avoid private details. Review the transcript before sending. Continue?",
        "ब्राउज़र आपकी आवाज़ बाहरी सेवा को भेज सकता है। निजी जानकारी न बोलें। भेजने से पहले जाँचें। जारी रखें?",
        "Browser audio ko external service par bhej sakta hai. Private details na bolein. Bhejne se pehle check karein. Continue?",
      ),
    )
  )
    return;
  let voice,
    timer,
    received = false;
  function failure(code) {
    if (voice && recognizer !== voice) return;
    clearTimeout(timer);
    if (voice) resetVoice(voice);
    status.textContent =
      code === "not-allowed" ||
      code === "service-not-allowed" ||
      code === "NotAllowedError"
        ? tr(
            "Microphone or speech permission denied. Please type.",
            "माइक्रोफ़ोन की अनुमति नहीं मिली। टाइप करें।",
            "Mic permission nahi mili. Type karein.",
          )
        : code === "no-speech"
          ? tr(
              "No speech detected. Retry or type.",
              "आवाज़ सुनाई नहीं दी। फिर कोशिश करें।",
              "Awaaz nahi mili. Phir try karein.",
            )
          : tr(
              "Speech unavailable. Retry or type.",
              "वॉइस सेवा उपलब्ध नहीं है। टाइप करें।",
              "Voice service unavailable. Type karein.",
            );
  }
  try {
    voice = new Speech();
    recognizer = voice;
    voice.lang = languageIndex() ? "hi-IN" : "en-IN";
    voice.interimResults = false;
    voice.continuous = false;
    voice.onresult = (e) => {
      if (recognizer !== voice) return;
      const transcript = e.results?.[0]?.[0]?.transcript?.trim();
      if (!transcript) return;
      received = true;
      q.value = transcript.slice(0, q.maxLength);
      status.textContent = tr(
        "Review your transcript before sending.",
        "भेजने से पहले शब्दों की जाँच करें।",
        "Bhejne se pehle transcript check karein.",
      );
      q.focus();
    };
    voice.onerror = (e) => failure(e.error);
    voice.onend = () => {
      clearTimeout(timer);
      if (recognizer !== voice) return;
      if (!received) failure("no-speech");
      else resetVoice(voice);
    };
    mic.setAttribute("aria-pressed", "true");
    mic.textContent = tr("Stop", "रोकें", "Rokein");
    status.textContent = tr(
      "Listening… Escape to cancel.",
      "सुन रहे हैं… रद्द करने के लिए Escape दबाएँ।",
      "Sun rahe hain… Escape se cancel karein.",
    );
    timer = setTimeout(() => {
      if (recognizer === voice) voice.stop();
    }, 20000);
    voice.start();
  } catch (error) {
    failure(error.name);
  }
};
form.onsubmit = async (event) => {
  event.preventDefault();
  if (request) {
    request.abort();
    return;
  }
  if (recognizer) {
    recognizer.stop();
    return;
  }
  const question = q.value
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .trim();
  if (!question) {
    q.focus();
    return;
  }
  if (
    /otp|pin\b|cvv|password|passcode|one.time code|पासवर्ड|ओटीपी|@|(?:\p{N}[\s.-]*){5}/iu.test(
      question,
    )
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
    "Checking sources… Local AI can take a minute.",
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
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(125000)]),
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
    if (answer.degraded)
      node(
        "p",
        tr(
          "Local AI is busy or unavailable. Try again shortly.",
          "स्थानीय एआई उपलब्ध नहीं है। थोड़ी देर बाद कोशिश करें।",
          "Local AI abhi unavailable hai. Thodi der baad try karein.",
        ),
        box,
      );
    if (
      !answer.navigation?.length &&
      !answer.messages?.length &&
      answer.status !== "extracts"
    )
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
      const aspect = {
        visitors: tr("Who can visit", "कौन जा सकता है", "Kaun ja sakta hai"),
        assistance: tr(
          "Staff assistance",
          "कर्मचारियों की मदद",
          "Staff ki madad",
        ),
        demographic: tr(
          "Personal details",
          "व्यक्तिगत विवरण",
          "Personal details",
        ),
        biometric: tr("Biometrics", "बायोमेट्रिक जानकारी", "Biometrics"),
      }[row.topic];
      if (aspect) node("h2", aspect, box);
      else if (row.kind === "documents")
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
      if (row.kind === "span") {
        const source = node(
          "h2",
          row.title?.split("|")[0].trim() || new URL(row.scope).pathname,
          box,
        );
        source.lang = "en";
        node("small", row.heading, box);
      }
      if (row.kind === "generated")
        node(
          "small",
          tr(
            "AI summary · evidence checked",
            "एआई सारांश · स्रोत जाँचा गया",
            "AI summary · source checked",
          ),
          box,
        );
      if (
        row.kind === "span" &&
        row.text.includes(" | ") &&
        row.text.split(" | ").every((cell) => cell.split(" = ").length === 2)
      ) {
        const dl = node("dl", "", box);
        dl.className = "evidenceRows";
        dl.lang = "en";
        for (const cell of row.text.split(" | ")) {
          const [field, value] = cell.split(" = ");
          node("dt", field, dl);
          node("dd", value, dl);
        }
      } else {
        const reply = node("p", row.answer || row.text, box);
        if (row.kind === "span") reply.lang = "en";
      }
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
        row.kind === "span"
          ? "Exact source passage shown above."
          : row.kind !== "quotation"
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
    if (answer.navigation?.length) {
      const panel = node("section", "", box);
      node(
        "h2",
        tr(
          "Official navigation only",
          "केवल आधिकारिक लिंक",
          "Sirf official links",
        ),
        panel,
      );
      node(
        "p",
        tr(
          "I couldn't verify the answer. These sitemap pages have not been indexed.",
          "उत्तर की पुष्टि नहीं हुई। ये पेज अभी इंडेक्स नहीं हुए हैं।",
          "Answer verify nahi hua. Ye pages abhi index nahi hue hain.",
        ),
        panel,
      );
      for (const item of answer.navigation) {
        const link = node("a", item.label + " ↗", panel);
        link.href = item.url;
        link.target = "_blank";
        link.rel = "noreferrer";
        link.className = "sourceLink";
      }
    }
    for (const source of answer.links || []) {
      const link = node("a", source.title + " ↗", box);
      link.href = source.scope;
      link.rel = "noreferrer";
      link.target = "_blank";
      link.className = "sourceLink";
      if (source.excerpt) {
        const excerpt = node("details", "", box);
        node(
          "summary",
          tr(
            "Original English excerpt",
            "मूल अंग्रेज़ी अंश",
            "Original English excerpt",
          ),
          excerpt,
        );
        node("p", source.excerpt, excerpt).lang = "en";
      }
    }
    if (
      answer.messages?.length ||
      ["unknown", "secure"].includes(answer.status)
    ) {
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
