import { open, rows } from "./store.mjs";
import { indexVectors, rerank } from "./vectors.mjs";
import { ask } from "./search.mjs";
const db = open(),
  pages = rows(db);
console.log("New vectors", await indexVectors(db, pages));
process.env.EMBEDDINGS = "on";
for (const q of ["savings account", "बचत खाता", "bachat khata"]) {
  const result = await rerank(db, q, ask(q, pages));
  console.log(result.mode, result.results?.length);
  if (!result.mode) throw Error("embedding fallback");
}
