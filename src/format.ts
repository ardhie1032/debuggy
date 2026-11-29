/**
 * Output layouts: default tree (`pretty`), `compact`, `json` (NDJSON) and the
 * placeholder-driven custom layout. Also tag coloring.
 */

import { basename } from "node:path";
import { inspect } from "node:util";
import { countOf, typeOf } from "./inspect.ts";
import { formatBytes } from "./memory.ts";
import { clipJson, createSafeReplacer, renderResult, truncate } from "./render.ts";
import type { RenderOptions } from "./render.ts";
import { ENABLED, colorEnabled } from "./runtime.ts";
import { sourceOf } from "./source.ts";
import { RESET, leavesOpen, styleSequence, styledTitle } from "./style.ts";
import type { EntryData, MetaCode, ResultCode } from "./types.ts";

// --- colors -----------------------------------------------------------------

const PALETTE = [36, 32, 33, 35, 34, 91, 92, 93, 94, 95, 96];

function paint(text: string, code: number | string): string {
  return colorEnabled() ? `\x1b[${code}m${text}\x1b[0m` : text;
}

function hashTag(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** `[SQL][SLOW]` with a stable color per tag (when colors are enabled). */
export function tagPrefix(tags: readonly string[]): string {
  if (!ENABLED) return "";
  return tags
    .map((t) => paint(`[${t}]`, PALETTE[hashTag(t.toLowerCase()) % PALETTE.length]!))
    .join("");
}

// --- small helpers ----------------------------------------------------------

/** `12.48ms` / `1.23s`; `spaced` inserts a space before the unit. */
export function formatDuration(ms: number, spaced = false): string {
  if (!ENABLED) return "";
  const sp = spaced ? " " : "";
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)}${sp}s` : `${ms.toFixed(2)}${sp}ms`;
}

/**
 * Formats an ISO timestamp as local time `YYYY-MM-DD hh:mm:ss` (24 hours, no
 * milliseconds, independent of the system locale). Returns an empty string when
 * `iso` is not a valid date.
 */
export function formatDateTime(iso: string): string {
  if (!ENABLED) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p2 = (n: number): string => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ` +
    `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`
  );
}

function oneLine(text: string): string {
  return text.replace(/\s*\n\s*/g, " ").trim();
}

function renderOptions(data: EntryData): RenderOptions {
  const o = data.plan.options;
  return { depth: o.depth, maxLength: o.maxLength, maxRows: o.maxRows };
}

/** Human readable error text; includes the stack when requested. */
export function errorText(error: unknown, withStack: boolean, depth: number): string {
  if (error instanceof Error) {
    if (withStack && error.stack) return error.stack;
    return `${error.name}: ${error.message}`;
  }
  return inspect(error, { depth, colors: false, breakLength: 100 });
}

function valueOf(data: EntryData): unknown {
  return data.status === "rejected" ? data.error : data.result;
}

/** Renders the value (result or error) of an entry with one renderer. */
function renderCode(code: ResultCode, data: EntryData): string {
  const o = data.plan.options;
  if (!data.hasValue) return "";
  if (data.status === "thenable") return "(thenable, not observed)";
  if (data.status === "rejected") {
    if (code === "j" || code === "J") return renderResult(code, data.error, renderOptions(data));
    return truncate(errorText(data.error, o.stack, o.depth), o.maxLength);
  }
  if (!o.result) return "";
  return renderResult(code, data.result, renderOptions(data));
}

function statusText(data: EntryData): string {
  const via = data.via === "thenable" ? "thenable" : "Promise";
  switch (data.status) {
    case "sync":
      return "sync";
    case "resolved":
      return `${paint("resolved", 32)} (${via})`;
    case "rejected":
      return `${paint("rejected", 31)} (${via})`;
    case "thenable":
      return "thenable (not observed)";
  }
}

function isSlow(data: EntryData): boolean {
  const slow = data.plan.options.slowMs;
  return slow !== undefined && data.durationMs > slow;
}

// --- meta placeholders --------------------------------------------------------

function metaValue(code: MetaCode, data: EntryData): string {
  const site = data.site;
  const parsed = data.plan.parsed;
  const hasValue = data.hasValue && data.status !== "thenable";
  switch (code) {
    case "x":
      return oneLine(sourceOf(data).expression ?? "");
    case "v":
      return sourceOf(data).variable ?? "";
    case "p":
      return site?.at ?? "";
    case "f":
      return site?.file ? basename(site.file) : "";
    case "l":
      return site?.line !== undefined ? `${site.line}:${site.column ?? 0}` : "";
    case "n":
      return data.scope ?? site?.fn ?? "";
    case "e":
      return formatDuration(data.durationMs);
    case "S":
      return data.status;
    case "T":
      return data.timestamp;
    case "D":
      return formatDateTime(data.timestamp);
    case "g":
      return parsed.tags.join(",");
    case "m":
      return formatBytes(data.memoryDeltaBytes);
    case "c": {
      if (!hasValue) return "-";
      const n = countOf(valueOf(data));
      return n === undefined ? "-" : String(n);
    }
    case "k":
      return hasValue ? typeOf(valueOf(data)) : "-";
  }
}

// --- layouts ------------------------------------------------------------------

/** Custom layout: the label (with placeholders) replaces the default layout. */
function renderCustom(data: EntryData): string {
  let out = "";
  let open = false; // a style is still active
  for (const tok of data.plan.parsed.tokens) {
    if (tok.kind === "text") out += tok.text;
    else if (tok.kind === "style") {
      out += styleSequence(tok.codes);
      open = leavesOpen(tok.codes);
    } else if (tok.kind === "meta") out += metaValue(tok.code, data);
    else {
      const text = renderCode(tok.code, data);
      out += text.includes("\n") ? `\n${text}\n` : text;
    }
  }
  const prefix = tagPrefix(data.plan.parsed.tags);
  const body = out.trim();
  // Styles never leak past the end of the entry.
  const reset = body && open && colorEnabled() ? RESET : "";
  return prefix && body ? `${prefix} ${body}${reset}` : prefix || `${body}${reset}`;
}

/** Default tree layout. */
function renderDefault(data: EntryData): string {
  const { plan, site } = data;
  const o = plan.options;
  const parsed = plan.parsed;

  const header = [tagPrefix(parsed.tags), styledTitle(parsed)].filter(Boolean).join(" ") || "(debuggy)";

  const rows: Array<[string, string]> = [];
  if (site?.at) rows.push(["at", site.at]);
  if (data.scope) rows.push(["scope", data.scope]);
  if (site?.fn) rows.push(["in", site.fn]);
  if (o.source === true) {
    const src = sourceOf(data);
    if (src.expression) rows.push(["expr", oneLine(src.expression)]);
    if (src.variable) rows.push(["var", src.variable]);
  }
  if (o.timestamp) rows.push(["when", data.timestamp]);
  if (plan.memory) rows.push(["memory", formatBytes(data.memoryDeltaBytes)]);
  // Label only (`debuggy(label)()`): no status, time or result to report.
  if (data.hasValue) {
    rows.push(["status", statusText(data)]);
    const time = formatDuration(data.durationMs, true);
    rows.push(["time", isSlow(data) ? `${time} ${paint("(SLOW)", 33)}` : time]);

    if (data.status === "rejected") {
      rows.push(["error", renderCode("o", data)]);
    } else if (data.status !== "thenable" && o.result) {
      const codes: ResultCode[] = parsed.results.length > 0 ? parsed.results : ["o"];
      rows.push(["result", codes.map((c) => renderCode(c, data)).join("\n")]);
    }
  }

  const dim = (s: string): string => paint(s, 2);
  const lines = [header];
  rows.forEach(([label, value], i) => {
    const conn = i === rows.length - 1 ? "└─" : "├─";
    const head = `  ${dim(conn)} ${label.padEnd(6)} :`;
    lines.push(value.includes("\n") ? `${head}\n${value}` : `${head} ${value}`);
  });
  return lines.join("\n");
}

/** Single-line layout. */
function renderCompact(data: EntryData): string {
  const { plan, site } = data;
  const o = plan.options;
  const parts: string[] = [];
  const prefix = tagPrefix(plan.parsed.tags);
  if (prefix) parts.push(prefix);
  if (plan.parsed.title) parts.push(styledTitle(plan.parsed));
  if (site?.at) parts.push(`at=${site.at}`);
  if (data.scope) parts.push(`scope=${data.scope}`);
  if (site?.fn) parts.push(`in=${site.fn}`);
  // Label only (`debuggy(label)()`): no status, time or result to report.
  if (data.hasValue) {
    parts.push(data.status);
    parts.push(formatDuration(data.durationMs) + (isSlow(data) ? " SLOW" : ""));

    if (data.status === "rejected") {
      parts.push(`error=${truncate(oneLine(errorText(data.error, false, o.depth)), o.maxLength)}`);
    } else if (data.status !== "thenable" && o.result) {
      const text = inspect(data.result, {
        depth: o.depth,
        colors: false,
        breakLength: Infinity,
        compact: true,
      });
      parts.push(`result=${truncate(oneLine(text), o.maxLength)}`);
    }
  }
  return parts.join(" ");
}

/** NDJSON line. */
function renderJsonLine(data: EntryData): string {
  const { plan, site } = data;
  const o = plan.options;
  const parsed = plan.parsed;
  const value = valueOf(data);

  const obj: Record<string, unknown> = {
    label: parsed.label,
    tags: parsed.tags,
    title: parsed.title,
    file: site?.file,
    line: site?.line,
    column: site?.column,
    function: site?.fn,
    scope: data.scope,
    status: data.status,
    durationMs: data.durationMs,
    timestamp: data.timestamp,
  };
  if (o.source === true) {
    const src = sourceOf(data);
    obj.expression = src.expression;
    obj.variable = src.variable;
  }
  if (data.status === "rejected") {
    const clipped = clipJson(data.error, o.maxLength);
    obj.error = clipped.value;
    if (clipped.truncated) obj.errorTruncated = true;
  } else if (data.hasValue && data.status !== "thenable" && o.result) {
    const clipped = clipJson(data.result, o.maxLength);
    obj.result = clipped.value;
    if (clipped.truncated) obj.resultTruncated = true;
    obj.resultType = typeOf(value);
    obj.resultCount = countOf(value);
  }
  if (data.memoryDeltaBytes !== undefined) obj.memoryDeltaBytes = data.memoryDeltaBytes;

  try {
    return JSON.stringify(obj, createSafeReplacer());
  } catch {
    return JSON.stringify({ label: parsed.label, status: data.status });
  }
}

/** Renders an entry as text according to its plan (no template involved). */
export function renderEntryText(data: EntryData): string {
  if (!ENABLED) return "";
  const { format } = data.plan.options;
  if (format === "json") return renderJsonLine(data);
  if (data.plan.layout === "custom") return renderCustom(data);
  if (format === "compact") return renderCompact(data);
  return renderDefault(data);
}
