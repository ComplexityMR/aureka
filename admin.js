const find = (id) => document.getElementById(id);
async function update(action) {
  const out = find("report"),
    list = find("jobs");
  list.replaceChildren();
  out.textContent = "Loading…";
  try {
    const r = await fetch("/v1/admin", {
      method: action ? "POST" : "GET",
      headers: {
        authorization: "Bearer " + find("token").value,
        "x-action": action || "",
      },
    });
    if (!r.ok) {
      out.textContent = "Request rejected · " + r.status;
      return;
    }
    const data = await r.json();
    out.textContent = "";
    const current = data.jobs.find((j) => j.id === data.active);
    const summary = document.createElement("article");
    summary.textContent = current
      ? data.sources.length +
        " indexed / " +
        current.eligible +
        " eligible · " +
        current.excluded +
        " excluded · " +
        data.sources.filter((s) => s.stale).length +
        " overdue · last active refresh " +
        new Date(current.finished).toLocaleString()
      : "No active snapshot";
    list.append(summary);
    for (const job of data.jobs) {
      const row = document.createElement("section");
      row.textContent =
        "Snapshot " +
        job.id +
        " · " +
        job.state +
        " · " +
        new Date(job.started).toLocaleString() +
        " ";
      if (job.id === data.active) row.append("Active");
      else if (job.state === "ready") {
        const button = document.createElement("button");
        button.textContent = "Restore snapshot " + job.id;
        button.onclick = () => update("rollback-" + job.id);
        row.append(button);
      }
      const outcomes = data.outcomes.filter((o) => o.job === job.id);
      const details = document.createElement("details"),
        label = document.createElement("summary");
      label.textContent =
        outcomes.length +
        " recorded URLs · " +
        outcomes.filter((o) => o.state === "empty").length +
        " empty · " +
        outcomes.filter((o) => o.state === "duplicate").length +
        " duplicate";
      details.append(label);
      for (const o of outcomes) {
        const p = document.createElement("p");
        const source = data.sources.find(
          (s) => s.url === o.url && s.job === o.job,
        );
        p.textContent =
          o.state +
          " · " +
          o.url +
          (source ? " · " + new Date(source.checked).toLocaleString() : "");
        details.append(p);
      }
      row.append(details);
      list.append(row);
    }
    if (action === "refresh") setTimeout(() => update(), 1500);
  } catch {
    out.textContent = "Service unavailable";
  }
}
find("load").onclick = () => update();
find("refresh").onclick = () => update("refresh");
