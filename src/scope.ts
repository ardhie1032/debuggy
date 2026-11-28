/**
 * Named scopes (`debuggy.scope(name, fn)`).
 *
 * The name is stored in an `AsyncLocalStorage` (available in Node.js and Bun),
 * so it follows async continuations and does not depend on stack parsing. It is
 * read synchronously inside `debuggy(label)`.
 */

import { AsyncLocalStorage } from "node:async_hooks";
import { ENABLED } from "./runtime.ts";

const storage: AsyncLocalStorage<string> | undefined = ENABLED
  ? new AsyncLocalStorage<string>()
  : undefined;

/** Runs `fn` inside a scope named `name` (innermost scope wins). */
export function runScope<R>(name: string, fn: () => R): R {
  if (!ENABLED || !storage) return fn();
  return storage.run(String(name), fn);
}

/** The innermost active scope name, if any. */
export function currentScope(): string | undefined {
  if (!ENABLED || !storage) return undefined;
  return storage.getStore();
}
