import { open, report, blocked } from "./store.mjs";
const db = open();
try {
  const info = report(db),
    active = info.jobs.find((j) => j.id === info.active);
  const sweep = info.jobs.find((j) => j.id === info.sitemap?.job);
  const summary = (j) => j && { job: j.id, state: j.state, ...j.coverage };
  const earliest = info.schedule.last;
  console.log(
    JSON.stringify(
      {
        measuredAt: new Date(),
        active: summary(active),
        firstExpiry: earliest ? new Date(earliest + 86400000) : null,
        sitemap: info.sitemap,
        sweep: summary(sweep),
        restrictedUntil: blocked(db) ? new Date(info.resumeAfter) : null,
        outcomes: info.counts.filter((o) => o.job === sweep?.id),
      },
      null,
      2,
    ),
  );
} finally {
  db.close();
}
