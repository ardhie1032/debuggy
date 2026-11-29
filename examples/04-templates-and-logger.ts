/**
 * Tag filter, templates, a custom `logger` and `create()` instances.
 *
 * Run:
 *   DEBUGGY='*' bun examples/04-templates-and-logger.ts
 */

import { debuggy } from "../src/index.ts";
import { log } from "./_log.ts";
import type { DebuggyEntry } from "../src/index.ts";

const query = <T>(value: T): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), 10));

// --- Tag filter -----------------------------------------------------------
// Only SQL and HTTP:* are active; everything else is skipped before any work.
debuggy.enable("SQL, HTTP:*, -HTTP:health");

await debuggy("[SQL] visible")(query(1));
await debuggy("[HTTP:users] visible")(query(2));
await debuggy("[HTTP:health] hidden by exclusion")(query(3));
await debuggy("[CACHE] hidden, tag not enabled")(query(4));
log("SQL active?", debuggy.enabled("SQL"), "| CACHE active?", debuggy.enabled("CACHE"));

// --- Registered template --------------------------------------------------
// A template receives a context and writes its own output.
debuggy.template.add("slim", (ctx) => {
  const where = ctx.scope ?? ctx.fn ?? "?";
  ctx.write(
    ctx.style(`<hc>${ctx.fmt.escapeStyle(ctx.title)}<0>`),
    `${ctx.status} in ${ctx.durationMs.toFixed(1)}ms (${where})`,
    ctx.fmt.inspect(ctx.result, 1),
  );
});
await debuggy("[SQL] with a template", "slim")(query({ id: 7, tags: ["a", "b"] }));

// Inline template, only for this call.
await debuggy("[SQL] inline template", (ctx) => {
  ctx.write(`${ctx.at} -> ${ctx.count ?? "-"} item(s)`);
})(query([1, 2, 3]));

// --- Instance with its own defaults ---------------------------------------
const compact = debuggy.create({ format: "compact", maxLength: 80 });
await compact("[SQL] compact instance")(query({ big: "x".repeat(200) }));

// --- logger: structured entries, built-in output is suppressed ------------
const entries: DebuggyEntry[] = [];
const collecting = debuggy.create({ logger: (entry) => entries.push(entry) });

await collecting("[SQL] collected %n")(query(["alice", "bob"]));
await debuggy.scope("GET /report", () => collecting("[SQL] collected in scope")(query(42)));

for (const e of entries) {
  log(
    JSON.stringify({
      title: e.title,
      at: `${e.file}:${e.line}`,
      function: e.function,
      scope: e.scope,
      status: e.status,
      resultType: e.resultType,
      expression: e.expression, // lazy getter: reads the source only when accessed
    }),
  );
}
