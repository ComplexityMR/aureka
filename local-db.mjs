import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, existsSync, writeFileSync } from "node:fs";
mkdirSync("data", { recursive: true });
const file = "data/postgres.env";
const docker = (...args) =>
  execFileSync("docker", args, { encoding: "utf8", windowsHide: true }).trim();
const name = "au-navigator-pg17";
if (
  docker(
    "ps",
    "-a",
    "--filter",
    "name=^/" + name + "$",
    "--format",
    "{{.Names}}",
  ) === name
) {
  if (!existsSync(file)) throw Error("Local database credentials missing");
  docker("start", name);
} else {
  if (!existsSync(file))
    writeFileSync(
      file,
      "POSTGRES_PASSWORD=" + randomBytes(32).toString("hex"),
      { flag: "wx", mode: 0o600 },
    );
  docker(
    "run",
    "-d",
    "--name",
    name,
    "--env-file",
    file,
    "-p",
    "127.0.0.1:55432:5432",
    "-v",
    "au-navigator-pg17:/var/lib/postgresql/data",
    "pgvector/pgvector:pg17",
  );
}
console.log("Local PostgreSQL container started");
