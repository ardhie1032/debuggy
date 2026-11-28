/**
 * Nested imports across several files, sync and async.
 *
 * Layers: controller.ts -> service.ts -> repository.ts (re-exported by a barrel),
 * plus a module loaded with a dynamic `import()`.
 *
 * Every entry must report the file and function where `debuggy(...)` was written,
 * not the file of its caller or of the code that evaluates the wrapped expression.
 * This example checks that and prints `ok` or `MISMATCH` for each entry.
 *
 * Run:
 *   DEBUGGY='*' bun examples/05-nested-imports.ts
 */

import { debuggy } from "../src/index.ts";
import type { DebuggyEntry } from "../src/index.ts";
import { UserRepository, UserService, route, showUsers } from "./nested/index.ts";

// Expected file per tag.
const expectedFile: Record<string, string> = {
  REPO: "repository.ts",
  SERVICE: "service.ts",
  CTRL: "controller.ts",
  LAZY: "lazy.ts",
};

let mismatches = 0;

// One global logger: prints a line per entry and verifies the call site.
debuggy.configure({
  logger(entry: DebuggyEntry) {
    const tag = entry.tags[0] ?? "";
    const file = (entry.file ?? "").split("/").pop();
    const good = file === expectedFile[tag];
    if (!good) mismatches++;
    const name = entry.scope ?? entry.function ?? "?";
    console.log(
      `${good ? "ok      " : "MISMATCH"} ${entry.title.padEnd(24)} ${entry.file}:${entry.line}  ${name}`,
    );
  },
});

console.log("--- sync");
new UserRepository().cached();
new UserService().names();

console.log("--- async, three layers deep");
await showUsers();

console.log("--- async, scoped anonymous handler");
await route("/users/1");

console.log("--- dynamic import");
const { loadReport } = await import("./nested/lazy.ts");
await loadReport();

console.log(mismatches === 0 ? "\nall call sites match" : `\n${mismatches} mismatch(es)`);
