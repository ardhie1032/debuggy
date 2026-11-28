/**
 * Report-style templates: `Classic`, `Hash`, `Banner`, `Warning`, `Danger` and
 * the level templates `Debug` / `Info`.
 *
 * In your own project:
 *
 *   import { Classic, Hash } from "@en32/debuggy/templates";
 *
 * Run:
 *   DEBUGGY='*' bun examples/07-report-styles.ts
 *   FORCE_COLOR=1 DEBUGGY='*' bun examples/07-report-styles.ts   # force colors
 */

import { debuggy } from "../src/index.ts";
import {
  Banner,
  Classic,
  Danger,
  Debug,
  Hash,
  Info,
  Warning,
  highlight,
  level,
} from "../src/templates/index.ts";

const wait = <T>(value: T, ms = 20): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

// Entries tagged HIDDEN are skipped before any work is done.
debuggy.enable("*, -HIDDEN");

async function refreshUi(): Promise<string> {
  return debuggy("UI Update", Classic)(wait("The UI has been successfully refreshed."));
}

async function main(): Promise<void> {
  // Banner: marks a position in the output, the value is not printed.
  debuggy("deBuggy is starting here....", Banner)(null);

  // Hash: short report.
  await debuggy("User fetched", Hash)(wait([1, 2, 3].join(" ")));
  await debuggy("[HIDDEN] Button clicked", Hash)(wait("This log should not appear"));

  // Classic: full report. `at` shows the function name.
  await refreshUi();
  await debuggy("General Info", Classic)(wait("Application started successfully."));

  // Level templates add a prefix to the title.
  await debuggy("UI Update", Debug)(wait("The UI has been successfully refreshed."));
  await debuggy("General Info", Info)(wait("Application started successfully."));

  // Highlighted titles.
  await debuggy("Warning Label", Warning)(wait({ id: 1, message: "This is a sample message." }));
  await debuggy("Error Label", Danger)(wait({ id: 1, message: "This is a sample message." }));

  // Rejections are printed as error text in the same layout.
  await debuggy("Database", Classic)(
    Promise.reject(new Error("Failed to connect to the database.")),
  ).catch(() => undefined);

  // Your own variants with the factories.
  const Notice = highlight("Bk", "hash"); // blue background, black text
  const Audit = level("AUDIT");
  await debuggy("Cache warmed", Notice)(wait("1024 entries"));
  await debuggy("User signed in", Audit)(wait({ user: "alice" }));
}

await main();
