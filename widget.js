(async () => {
  const script = document.currentScript;
  const origin = new URL(script.src).origin;
  if (origin !== location.origin) return;
  try {
    const response = await fetch(origin + "/v1/config", {
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return;
    const config = await response.json();
    if (config.version !== 1 || config.enabled !== true) return;
  } catch {
    return;
  }
  const button = document.createElement("button");
  const label = script.dataset.label?.trim().slice(0, 48) || "Open assistant";
  button.textContent = label;
  button.className =
    "launcher " + (script.dataset.side === "left" ? "left" : "right");
  button.setAttribute("aria-expanded", "false");
  document.body.append(button);
  let frame;
  function close() {
    if (frame && !frame.hidden) button.click();
  }
  button.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
  button.onclick = () => {
    if (!frame) {
      frame = document.createElement("iframe");
      frame.title = "AU Navigator AI";
      frame.src = origin + "/";
      frame.allow = "microphone";
      frame.className = button.className + " panel";
      frame.hidden = true;
      frame.addEventListener("load", () => {
        const doc = frame.contentDocument;
        doc.addEventListener("keydown", (event) => {
          if (!event.defaultPrevented && event.key === "Escape") close();
        });
        if (!frame.hidden) doc.querySelector("#q")?.focus();
      });
      document.body.append(frame);
    }
    frame.hidden = !frame.hidden;
    button.textContent = frame.hidden ? label : "Close assistant";
    button.setAttribute("aria-expanded", String(!frame.hidden));
    if (!frame.hidden) frame.focus();
    else {
      frame.contentDocument?.querySelector("#clear")?.click();
      button.focus();
    }
  };
})();
