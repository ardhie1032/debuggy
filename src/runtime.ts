/**
 * Mode rules (design 8.1), TTY / color
 * detection and low-level output helpers.
 */

const proc: NodeJS.Process | undefined =
  typeof process !== "undefined" ? process : undefined;

/** Process environment (empty object when `process` is unavailable). */
export const env: Record<string, string | undefined> = proc?.env ?? {};

export const NODE_ENV: string | undefined = env.NODE_ENV;

/**
 * Whether debuggy is active (development mode). Evaluated once at load time.
 *
 * 1. `NODE_ENV === "production"` always wins (`DEBUGGY` is ignored).
 * 2. A non-empty `DEBUGGY` enables development mode.
 * 3. `NODE_ENV === "development"` enables development mode.
 * 4. Anything else is production.
 */
export const ENABLED: boolean =
  NODE_ENV !== "production" && (Boolean(env.DEBUGGY) || NODE_ENV === "development");

/** Shared pass-through function, no allocation per call. */
export const identity = <T>(value: T): T => value;

let colorCache: boolean | undefined;

/** Whether ANSI colors should be used (TTY and no `NO_COLOR`). */
export function colorEnabled(): boolean {
  if (!ENABLED) return false;
  if (colorCache !== undefined) return colorCache;
  const force = env.FORCE_COLOR;
  if (force !== undefined && force !== "" && force !== "0") {
    colorCache = true;
  } else if (env.NO_COLOR !== undefined && env.NO_COLOR !== "") {
    colorCache = false;
  } else {
    colorCache = Boolean(proc?.stderr?.isTTY);
  }
  return colorCache;
}

/** Writes one string atomically to stderr, adding a trailing newline. */
export function writeErr(text: string): void {
  if (!ENABLED) return;
  try {
    proc?.stderr?.write(text.endsWith("\n") ? text : `${text}\n`);
  } catch {
    // Output problems (EPIPE, closed stream) must never affect the application.
  }
}

/** Reports an internal error as a single stderr line. */
export function reportInternal(where: string, error: unknown): void {
  if (!ENABLED) return;
  const msg = error instanceof Error ? error.message : String(error);
  writeErr(`[debuggy] error in ${where}: ${msg}`);
}

const warned = new Set<string>();

/** Writes a warning only once per key. */
export function warnOnce(key: string, message: string): void {
  if (!ENABLED) return;
  if (warned.has(key)) return;
  warned.add(key);
  writeErr(`[debuggy] warning: ${message}`);
}
