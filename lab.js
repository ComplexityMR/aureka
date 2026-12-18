const button = document.getElementById("change");
let disputed = false;
async function render() {
  button.disabled = true;
  try {
    const response = await fetch(
      "/v1/lab/" + (disputed ? "conflict" : "clear"),
    );
    const { approved, evidence, decisions } = await response.json();
    const answer = document.getElementById("answer");
    answer.textContent =
      approved.join(" ") +
      (decisions.some((d) => d.decision === "conflict")
        ? " Fee withheld because sources B and C disagree."
        : "");
    const sources = document.getElementById("sources");
    sources.replaceChildren();
    for (const row of evidence) {
      const section = document.createElement("section");
      section.textContent =
        row.id + " · " + row.hash + " · " + row.scope + " — " + row.text;
      sources.append(section);
    }
    button.textContent = disputed
      ? "Restore matching sources"
      : "Introduce a conflicting fee";
  } finally {
    button.disabled = false;
  }
}
button.onclick = () => {
  disputed = !disputed;
  render();
};
render();
