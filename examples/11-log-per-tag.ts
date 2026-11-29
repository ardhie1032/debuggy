/**
 * One log file per tag: the `tags` option, the `{tag}` placeholder and `%q`.
 *
 * In your own project:
 *
 *   import { debuggy } from "@en32/debuggy";
 *
 * Run from the project root (files are written to ./logs/by-tag; keep that
 * directory out of version control):
 *   DEBUGGY='*' bun examples/11-log-per-tag.ts
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { debuggy } from "../src/index.ts";
import { log } from "./_log.ts";

const DIR = "logs/by-tag";

// Every instance inherits this path: `{tag}` becomes the tag name and `{date}` the
// day, so each tag gets its own file per day. `append: false` starts each file
// empty on every run and `console: false` keeps the terminal quiet.
debuggy.configure({ file: { path: `${DIR}/{tag}-{date}.log`, append: false, console: false } });

// 1. Tags declared once per instance: the labels need no `[TAG]`.
const sql = debuggy.create({ tags: "SQL" });
sql("users")([{ id: 1, name: "Alice" }]); // SQL-<date>.log

// 2. Several tags in one string (comma, `|` or space) or in an array.
const http = debuggy.create({ tags: "HTTP|GET" });
http("show")({ id: 1 }); // HTTP-<date>.log and GET-<date>.log, printed once

// 3. Tags in the label work too, and add to the instance tags without duplicates.
sql("[SLOW] heavy report")({ rows: 10_000 }); // SQL and SLOW

// 4. Tags can be added for one call only.
debuggy("save", { tags: "AUDIT" })({ user: "alice" }); // AUDIT-<date>.log

// 5. An unsafe character becomes `_`, an entry without tag goes to `default`.
debuggy("[HTTP:users] list")([1, 2, 3]); // HTTP_users-<date>.log
debuggy("no tag at all")(42); // default-<date>.log

// 6. `%q` keeps one entry out of the files (the terminal still prints it).
sql("health check %q")("ok"); // not written anywhere

// 7. An instance can still choose its own file: no `{tag}`, one file.
const jobs = debuggy.create({ tags: "JOB|CRON", file: { path: `${DIR}/jobs.log`, append: false } });
jobs("nightly sync")({ rows: 42 }); // jobs.log only

// Show what was written (only exists in development mode).
if (existsSync(DIR)) {
  for (const name of readdirSync(DIR).sort()) {
    const lines = readFileSync(`${DIR}/${name}`, "utf8")
      .split("\n")
      .filter((line) => /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} /.test(line));
    log(`\n--- ${DIR}/${name}\n${lines.join("\n")}`);
  }
}
