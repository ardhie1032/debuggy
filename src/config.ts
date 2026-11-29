/**
 * Option resolution. Precedence (highest first):
 * per call > `create()` defaults > `configure()` > environment > built-in defaults.
 */

import { ENABLED, env } from "./runtime.ts";
import type { DebuggyOptions, ResolvedOptions } from "./types.ts";

const DEFAULTS: ResolvedOptions = {
  source: "auto",
  thenable: "skip",
  depth: 2,
  maxLength: 2000,
  maxRows: 50,
  format: "pretty",
  timestamp: false,
  memory: false,
  result: true,
  stack: false,
};

function readEnvOptions(): DebuggyOptions {
  if (!ENABLED) return {};
  const out: DebuggyOptions = {};

  const source = env.DEBUGGY_SOURCE?.toLowerCase();
  if (source === "1" || source === "true") out.source = true;
  else if (source === "0" || source === "false") out.source = false;
  else if (source === "auto") out.source = "auto";

  const thenable = env.DEBUGGY_THENABLE?.toLowerCase();
  if (thenable === "skip" || thenable === "wrap" || thenable === "observe") {
    out.thenable = thenable;
  }

  const format = env.DEBUGGY_FORMAT?.toLowerCase();
  if (format === "pretty" || format === "compact" || format === "json") {
    out.format = format;
  }

  if (env.DEBUGGY_FILE) out.file = env.DEBUGGY_FILE;

  if (env.DEBUGGY_DEPTH !== undefined && env.DEBUGGY_DEPTH !== "") {
    const depth = Number(env.DEBUGGY_DEPTH);
    if (Number.isFinite(depth) && depth >= 0) out.depth = depth;
  }
  return out;
}

const envOptions: DebuggyOptions = readEnvOptions();
let globalOptions: DebuggyOptions = {};

/** Copies defined (non-`undefined`) values of `src` into `target`. */
export function assignDefined<T extends object>(target: T, src?: object): T {
  if (!src) return target;
  for (const [key, value] of Object.entries(src)) {
    if (value !== undefined) (target as Record<string, unknown>)[key] = value;
  }
  return target;
}

/** Implements `debuggy.configure()`. */
export function configureGlobal(options: DebuggyOptions): void {
  if (!ENABLED) return;
  globalOptions = assignDefined({ ...globalOptions }, options);
}

/** Merges all option layers into one resolved object. */
export function resolveOptions(
  instanceDefaults?: DebuggyOptions,
  callOptions?: DebuggyOptions,
): ResolvedOptions {
  if (!ENABLED) return DEFAULTS;
  const out: ResolvedOptions = { ...DEFAULTS };
  assignDefined(out, envOptions);
  assignDefined(out, globalOptions);
  assignDefined(out, instanceDefaults);
  assignDefined(out, callOptions);
  // `tags` is not a rendering option: it is merged into the label tags by `debuggy`.
  delete (out as { tags?: unknown }).tags;
  return out;
}
