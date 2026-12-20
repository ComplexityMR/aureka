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
    out.textContent = data.blocked
      ? "Crawl paused by site. Earliest retry " +
        new Date(data.resumeAfter).toLocaleString()
      : "";
    const current = data.jobs.find((j) => j.id === data.active);
    const summary = document.createElement("article");
    summary.textContent = current
      ? data.sources.length +
        " indexed / " +
        current.eligible +
        (["reviewed", "increment"].includes(current.scope)
          ? " selected for local review · "
          : " eligible · ") +
        current.excluded +
        " excluded · " +
        data.sources.filter((s) => s.stale).length +
        " overdue · last active refresh " +
        new Date(current.finished).toLocaleString()
      : "No active snapshot";
    list.append(summary);
    const map = data.sitemap;
    if (map) {
      const info = document.createElement("details"),
        caption = document.createElement("summary");
      caption.textContent =
        (map.inferred ? "Reconstructed" : "Recorded") +
        " sitemap · " +
        map.active +
        " active / " +
        map.eligible +
        " eligible · " +
        map.excluded +
        " exclusions · sweep " +
        map.job +
        " indexed " +
        map.staged +
        " · " +
        map.pending +
        " pending";
      info.append(caption);
      for (const [name, c] of Object.entries(map.categories)) {
        const p = document.createElement("p");
        p.textContent =
          name +
          " · " +
          c.active +
          "/" +
          c.eligible +
          " active · " +
          c.staged +
          " staged · " +
          c.pending +
          " pending";
        info.append(p);
      }
      list.append(info);
    }
    const facts = document.createElement("details"),
      label = document.createElement("summary");
    label.textContent =
      data.facts.length +
      " scoped numeric rows · " +
      data.facts.filter((f) => f.reason === "conflict").length +
      " flagged conflicts";
    facts.append(label);
    for (const fact of data.facts) {
      const row = document.createElement("p");
      row.textContent =
        fact.reason + " · " + fact.unit + " · " + fact.id + " · " + fact.url;
      facts.append(row);
    }
    list.append(facts);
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
      const c = job.coverage;
      const metrics = document.createElement("p");
      metrics.textContent = [
        ["Sitemap", c.discovered],
        ["Eligible", c.eligible],
        ["Queued", c.queued],
        ["Recorded HTTP 200", c.fetched ?? "unknown"],
        ["URL exclusions", c.excluded],
        ["Empty", c.empty],
        ["Indexed URLs", c.indexedUrls],
        ["Extracted", c.extracted],
        ["Unique documents", c.documents],
        ["Chunks", c.chunks],
        ["Duplicates", c.duplicates],
        ["Canonical mismatch", c.canonical],
        ["Failed or empty", c.failed],
        ["Pending", c.pending],
        ["Stale", c.stale],
      ]
        .filter(([, v]) => v != null)
        .map(([k, v]) => k + " " + v)
        .join(" · ");
      row.append(metrics);
      if (job.id === data.active) row.append("Active");
      else if (job.state === "ready") {
        const button = document.createElement("button");
        button.textContent =
          (job.staged ? "Activate staged snapshot " : "Restore snapshot ") +
          job.id;
        button.onclick = () => update("rollback-" + job.id);
        row.append(button);
      }
      if (
        ["paused", "running"].includes(job.state) &&
        data.jobs.find((j) => j.state === job.state).id === job.id
      ) {
        const action = job.state === "running" ? "pause" : "resume",
          control = document.createElement("button");
        control.textContent =
          action === "pause" ? "Pause crawl" : "Resume crawl";
        control.onclick = () => update(action);
        row.append(control);
      }
      const outcomes = data.outcomes.filter((o) => o.job === job.id);
      const details = document.createElement("details"),
        label = document.createElement("summary");
      label.textContent =
        data.counts
          .filter((c) => c.job === job.id)
          .map((c) => c.n + " " + c.state)
          .join(" · ") + " · recent outcomes";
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
          (o.diagnosis ? " · " + o.diagnosis : "") +
          (o.target && o.target !== o.url ? " → " + o.target : "") +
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
