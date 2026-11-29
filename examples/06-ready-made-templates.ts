/**
 * Ready-made templates from `@en32/debuggy/templates`.
 *
 * In your own project:
 *
 *   import { debuggy } from "@en32/debuggy";
 *   import { Table, compose } from "@en32/debuggy/templates";
 *
 * Run:
 *   DEBUGGY='*' bun examples/06-ready-made-templates.ts
 */

import { debuggy } from "../src/index.ts";
import { log } from "./_log.ts";
import {
  ErrorsOnly,
  Expression,
  Json,
  Location,
  Minimal,
  Table,
  Timing,
  compose,
  templates,
} from "../src/templates/index.ts";

const wait = <T>(value: T, ms = 10): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

const users = [
  { id: 1, name: "Alice", roles: ["admin"] },
  { id: 2, name: "Bob", roles: [] as string[] },
];

async function main(): Promise<void> {
  // A template is the second argument of debuggy(); the label keeps the tags.
  log("--- Minimal");
  await debuggy("[SQL] users", Minimal)(wait(users));

  log("--- Timing (slowMs = 5)");
  await debuggy("[SQL] users", Timing, { slowMs: 5 })(wait(users, 20));
  await debuggy("[SQL] users", Timing, { slowMs: 500 })(wait(users, 1));

  log("--- Table");
  await debuggy("[SQL] users", Table)(wait(users));

  log("--- Json");
  await debuggy("[API] payload", Json)(wait({ id: 10n, nested: { ok: true } }));

  log("--- Location");
  await debuggy("[SQL] users", Location)(wait(users));

  log("--- Expression");
  const total = await debuggy("[MATH] total", Expression)(wait(users.length * 10));
  log("returned:", total);

  log("--- ErrorsOnly: silent when it resolves, loud when it rejects");
  await debuggy("[SQL] fine", ErrorsOnly)(wait(1));
  await debuggy("[SQL] boom", ErrorsOnly, { stack: false })(
    Promise.reject(new Error("connection refused")),
  ).catch(() => undefined);

  log("--- compose(Minimal, ErrorsOnly)");
  await debuggy("[SQL] composed ok", compose(Minimal, ErrorsOnly))(wait(1));
  await debuggy("[SQL] composed failing", compose(Minimal, ErrorsOnly))(
    Promise.reject(new Error("deadlock detected")),
  ).catch(() => undefined);

  // Register everything by name, then refer to a template with a string.
  log("--- registered by name");
  for (const [name, template] of Object.entries(templates)) debuggy.template.add(name, template);
  await debuggy("[SQL] by name", "table")(wait(users));

  // Or make one template the default for labels without placeholders.
  debuggy.template.set("minimal");
  await debuggy("[SQL] default template")(wait(1));
}

await main();
