/**
 * Log files and the `%D` timestamp placeholder.
 *
 * In your own project:
 *
 *   import { debuggy } from "@en32/debuggy";
 *
 * Run from the project root (files are written to ./logs; keep that directory
 * out of version control):
 *   DEBUGGY='*' bun examples/10-log-file.ts
 */

import { existsSync, readFileSync } from "node:fs";
import { debuggy } from "../src/index.ts";
import { log } from "./_log.ts";
import { Classic } from "../src/templates/index.ts";

const DIR = "logs";

// 1. Terminal and file. Colors are removed in the file and the first line of
//    each entry gets a `YYYY-MM-DD hh:mm:ss` prefix. `append: false` starts the
//    file empty on every run (the default is to append).
debuggy.configure({ file: { path: `${DIR}/debug.log`, append: false } });

debuggy("[APP] port %s")(3000);
debuggy("[SQL] users %t")([{ id: 1, name: "Alice" }]);
debuggy("[APP] a template", Classic)("body text"); // templates are written too

// 2. File only: the terminal stays quiet.
const quiet = debuggy.create({ file: { path: `${DIR}/quiet.log`, console: false } });
quiet("[JOB] nightly sync")({ rows: 42 });

// 3. One file per day and per instance. `{date}` becomes `YYYY-MM-DD`.
const sql = debuggy.create({ file: `${DIR}/sql-{date}.log` });
sql("[SQL] select")("select 1");

// 4. Your own timestamp: `%D` is the local `YYYY-MM-DD hh:mm:ss`. Turn `stamp`
//    off so the time is not printed twice.
const own = debuggy.create({
  file: { path: `${DIR}/own.log`, stamp: false, append: false, console: false },
});
own("[APP] %D port %s")(3000);

// 5. Switch the inherited file off for a single call.
debuggy("[HOT] not written to the file", { file: false })("v");

// 6. NDJSON file. JSON lines already carry `timestamp`, so no prefix is added.
const nd = debuggy.create({
  format: "json",
  file: { path: `${DIR}/entries.ndjson`, append: false, console: false },
});
nd("[API] request")({ path: "/users" });

// Show what was written (only exists in development mode).
for (const name of ["debug.log", "own.log", "entries.ndjson"]) {
  const file = `${DIR}/${name}`;
  if (existsSync(file)) log(`\n--- ${file}\n${readFileSync(file, "utf8")}`);
}
