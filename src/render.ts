/**
 * Result renderers: table (`%t`), JSON (`%j` / `%J`), inspect (`%o` / `%O`)
 * and string (`%s`). All output stays plain text.
 *
 * Length limit: every piece of result text goes through `truncate()` (text) or
 * `clipJson()` (values embedded in a JSON line) with the `maxLength` option.
 * New output paths must use one of them. Deliberate exceptions: table rows and
 * cells (`maxRows`, 80 characters per cell) and `logger` entries (raw values).
 */

import { inspect } from "node:util";
import { ENABLED } from "./runtime.ts";
import type { ResultCode } from "./types.ts";

/** Options needed by the renderers. */
export interface RenderOptions {
  depth: number;
  maxLength: number;
  maxRows: number;
}

/** Truncates text to `max` characters, noting how much was dropped. */
export function truncate(text: string, max: number): string {
  if (!ENABLED) return text;
  if (max <= 0 || text.length <= max) return text;
  return `${text.slice(0, max)}… (${text.length - max} more chars)`;
}

/**
 * Limits a value that is embedded in a JSON line. When its JSON text is longer
 * than `max` characters, the value is replaced by the truncated text so the line
 * stays valid JSON. `max <= 0` disables the limit. Values that cannot be
 * serialized are returned unchanged.
 */
export function clipJson(
  value: unknown,
  max: number,
): { value: unknown; truncated: boolean } {
  if (!ENABLED || max <= 0) return { value, truncated: false };
  let text: string | undefined;
  try {
    text = JSON.stringify(value, createSafeReplacer());
  } catch {
    return { value, truncated: false };
  }
  if (text === undefined || text.length <= max) return { value, truncated: false };
  return { value: truncate(text, max), truncated: true };
}

/** `util.inspect` with a fixed depth (`null` = unlimited). */
export function renderInspect(value: unknown, depth: number | null, maxLength = 0): string {
  if (!ENABLED) return "";
  const text = inspect(value, { depth, colors: false, breakLength: 100 });
  return maxLength > 0 ? truncate(text, maxLength) : text;
}

// --- JSON -------------------------------------------------------------------

function errorToObject(err: Error): Record<string, unknown> {
  const out: Record<string, unknown> = { name: err.name, message: err.message };
  if (err.stack) out.stack = err.stack;
  for (const key of Object.keys(err)) {
    out[key] = (err as unknown as Record<string, unknown>)[key];
  }
  return out;
}

/**
 * Creates a `JSON.stringify` replacer that is safe for `BigInt`, `Error`,
 * `Map`, `Set` and circular references (`"[Circular]"`).
 */
export function createSafeReplacer(): (this: unknown, key: string, value: unknown) => unknown {
  const holders: unknown[] = [];
  const originals: unknown[] = [];

  return function (this: unknown, _key: string, value: unknown): unknown {
    if (typeof value === "bigint") return `${value}n`;
    if (typeof value !== "object" || value === null) return value;

    while (holders.length > 0 && holders[holders.length - 1] !== this) {
      holders.pop();
      originals.pop();
    }
    if (originals.includes(value)) return "[Circular]";

    let out: unknown = value;
    if (value instanceof Error) out = errorToObject(value);
    else if (value instanceof Map) out = { "[Map]": [...value.entries()] };
    else if (value instanceof Set) out = { "[Set]": [...value.values()] };

    holders.push(out);
    originals.push(value);
    return out;
  };
}

/** Safe JSON text, or `undefined` when the value cannot be serialized. */
export function renderJson(value: unknown, pretty: boolean, maxLength = 0): string | undefined {
  if (!ENABLED) return undefined;
  try {
    const text = JSON.stringify(value, createSafeReplacer(), pretty ? 2 : undefined);
    if (text === undefined) return undefined;
    return maxLength > 0 ? truncate(text, maxLength) : text;
  } catch {
    return undefined;
  }
}

// --- Table ------------------------------------------------------------------

function isRecordLike(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  return Array.isArray(value) || Object.prototype.toString.call(value) === "[object Object]";
}

function cell(value: unknown): string {
  const text =
    typeof value === "string"
      ? value
      : inspect(value, { depth: 0, breakLength: Infinity, compact: true, colors: false });
  const flat = text.replace(/\s*\n\s*/g, " ");
  return flat.length > 80 ? `${flat.slice(0, 79)}…` : flat;
}

/**
 * Renders a console.table-like box. Returns `undefined` when the value is not
 * tabular (arrays and plain objects only), so callers can fall back to `%o`.
 */
export function renderTable(value: unknown, maxRows: number): string | undefined {
  if (!ENABLED) return undefined;
  let rows: Array<[string, unknown]>;
  if (Array.isArray(value)) {
    if (value.length === 0) return undefined;
    rows = value.map((v, i) => [String(i), v]);
  } else if (isRecordLike(value)) {
    const keys = Object.keys(value);
    if (keys.length === 0) return undefined;
    rows = keys.map((k) => [k, value[k]]);
  } else {
    return undefined;
  }

  const total = rows.length;
  const shown = maxRows > 0 ? rows.slice(0, maxRows) : rows;

  const columns: string[] = [];
  let hasValues = false;
  for (const [, v] of shown) {
    if (isRecordLike(v)) {
      for (const k of Object.keys(v)) if (!columns.includes(k)) columns.push(k);
    } else {
      hasValues = true;
    }
  }

  const header = ["(index)", ...columns, ...(hasValues ? ["Values"] : [])];
  const body: string[][] = shown.map(([index, v]) => {
    const line = [index];
    for (const col of columns) {
      line.push(isRecordLike(v) && col in v ? cell(v[col]) : "");
    }
    if (hasValues) line.push(isRecordLike(v) ? "" : cell(v));
    return line;
  });

  const widths = header.map((h, i) =>
    Math.max(h.length, ...body.map((r) => r[i]!.length)) + 2,
  );
  const bar = (l: string, m: string, r: string): string =>
    l + widths.map((w) => "─".repeat(w)).join(m) + r;
  const row = (cells: string[]): string =>
    "│" + cells.map((c, i) => ` ${c.padEnd(widths[i]! - 1)}`).join("│") + "│";

  const lines = [
    bar("┌", "┬", "┐"),
    row(header),
    bar("├", "┼", "┤"),
    ...body.map(row),
    bar("└", "┴", "┘"),
  ];
  if (total > shown.length) lines.push(`… ${total - shown.length} more`);
  return lines.join("\n");
}

// --- Dispatcher -------------------------------------------------------------

/** Renders `value` with the renderer selected by `code`, with fallbacks. */
export function renderResult(code: ResultCode, value: unknown, opts: RenderOptions): string {
  if (!ENABLED) return "";
  switch (code) {
    case "t":
      return renderTable(value, opts.maxRows) ?? renderInspect(value, opts.depth, opts.maxLength);
    case "j":
      return renderJson(value, true, opts.maxLength) ?? renderInspect(value, opts.depth, opts.maxLength);
    case "J":
      return renderJson(value, false, opts.maxLength) ?? renderInspect(value, opts.depth, opts.maxLength);
    case "O":
      return renderInspect(value, null, opts.maxLength);
    case "s":
      if (typeof value === "string") return truncate(value, opts.maxLength);
      if ((typeof value === "object" && value !== null) || typeof value === "function") {
        return renderInspect(value, opts.depth, opts.maxLength);
      }
      return truncate(String(value), opts.maxLength);
    case "o":
    default:
      return renderInspect(value, opts.depth, opts.maxLength);
  }
}
