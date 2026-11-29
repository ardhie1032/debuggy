/**
 * Builders for `TemplateContext` (templates) and `DebuggyEntry` (logger).
 * Expensive fields (`expr`, `variable`, `type`, `count`) are lazy getters.
 */

import { tagPrefix } from "./format.ts";
import { countOf, typeOf } from "./inspect.ts";
import { renderInspect, renderJson, renderTable } from "./render.ts";
import { ENABLED } from "./runtime.ts";
import { output } from "./sink.ts";
import { sourceOf } from "./source.ts";
import { applyStyle, escapeStyle, styledTitle } from "./style.ts";
import type { DebuggyEntry, EntryData, TemplateContext } from "./types.ts";

function valueOf(data: EntryData): unknown {
  return data.status === "rejected" ? data.error : data.result;
}

function hasValue(data: EntryData): boolean {
  return data.hasValue && data.status !== "thenable";
}

/** Builds the context passed to template functions. */
export function buildContext(data: EntryData): TemplateContext {
  const { plan, site } = data;
  const parsed = plan.parsed;
  const o = plan.options;

  const ctx = {
    label: parsed.label,
    tags: [...parsed.tags],
    title: parsed.title,
    styledTitle: styledTitle(parsed),
    at: site?.at,
    file: site?.file,
    line: site?.line,
    column: site?.column,
    fn: site?.fn,
    scope: data.scope,
    status: data.status,
    durationMs: data.durationMs,
    result: data.result,
    error: data.error,
    hasResult: data.hasValue,
    memoryDeltaBytes: data.memoryDeltaBytes,
    timestamp: data.timestamp,
    options: Object.freeze({ ...o }),
    fmt: {
      table: (value: unknown): string =>
        renderTable(value, o.maxRows) ?? renderInspect(value, o.depth, o.maxLength),
      json: (value: unknown, pretty = true): string =>
        renderJson(value, pretty, o.maxLength) ?? renderInspect(value, o.depth, o.maxLength),
      inspect: (value: unknown, depth: number | null = o.depth): string =>
        renderInspect(value, depth, o.maxLength),
      escapeStyle,
    },
    style: applyStyle,
    write: (...lines: string[]): void => {
      const prefix = tagPrefix(parsed.tags);
      const body = lines.join("\n");
      output(o, prefix ? `${prefix} ${body}` : body, {
        json: false,
        timestamp: data.timestamp,
        tags: parsed.tags,
        noFile: parsed.noFile,
      });
    },
  } as TemplateContext;

  Object.defineProperties(ctx, {
    expr: { enumerable: true, get: () => sourceOf(data).expression },
    variable: { enumerable: true, get: () => sourceOf(data).variable },
    type: { enumerable: true, get: () => (hasValue(data) ? typeOf(valueOf(data)) : undefined) },
    count: { enumerable: true, get: () => (hasValue(data) ? countOf(valueOf(data)) : undefined) },
  });
  return ctx;
}

/** Builds the structured entry passed to `logger`. */
export function buildEntry(data: EntryData): DebuggyEntry {
  if (!ENABLED) return { label: "", tags: [], title: "", status: data.status, durationMs: 0 };
  const { plan, site } = data;
  const parsed = plan.parsed;
  const o = plan.options;

  const entry: DebuggyEntry = {
    label: parsed.label,
    tags: [...parsed.tags],
    title: parsed.title,
    file: site?.file,
    line: site?.line,
    column: site?.column,
    function: site?.fn,
    scope: data.scope,
    status: data.status,
    durationMs: data.durationMs,
  };

  if (data.status === "rejected") {
    entry.error = data.error;
  } else if (hasValue(data) && o.result) {
    entry.result = data.result;
  }
  if (hasValue(data)) {
    entry.resultType = typeOf(valueOf(data));
    const count = countOf(valueOf(data));
    if (count !== undefined) entry.resultCount = count;
  }
  if (o.timestamp) entry.timestamp = data.timestamp;
  if (data.memoryDeltaBytes !== undefined) entry.memoryDeltaBytes = data.memoryDeltaBytes;

  Object.defineProperties(entry, {
    expression: { enumerable: true, get: () => sourceOf(data).expression },
    variable: { enumerable: true, get: () => sourceOf(data).variable },
  });
  return entry;
}
