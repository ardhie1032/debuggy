/**
 * Helpers shared by the ready-made templates (not part of the public API).
 */

import { formatDuration } from "../format.ts";
import { truncate } from "../render.ts";
import type { TemplateContext } from "../types.ts";

/** The settled value: the error for rejected entries, otherwise the result. */
export function valueOf(ctx: TemplateContext): unknown {
  return ctx.status === "rejected" ? ctx.error : ctx.result;
}

/** `false` for non-native thenables that were not observed (there is no value). */
export function hasValue(ctx: TemplateContext): boolean {
  return ctx.status !== "thenable";
}

/** `12.48ms` / `1.23s`. */
export function duration(ctx: TemplateContext): string {
  return formatDuration(ctx.durationMs);
}

/** Scope name when set, otherwise the function name from the stack. */
export function where(ctx: TemplateContext): string | undefined {
  return ctx.scope ?? ctx.fn;
}

/** Status word with color: green when resolved, red when rejected. */
export function statusText(ctx: TemplateContext): string {
  if (ctx.status === "resolved") return ctx.style("<g>resolved<0>");
  if (ctx.status === "rejected") return ctx.style("<r>rejected<0>");
  return ctx.status;
}

/** Human readable error text (limited by `maxLength`); includes the stack when `stack: true` is set. */
export function errorText(ctx: TemplateContext): string {
  const error = ctx.error;
  if (error instanceof Error) {
    const text =
      ctx.options.stack && error.stack ? error.stack : `${error.name}: ${error.message}`;
    return truncate(text, ctx.options.maxLength);
  }
  return ctx.fmt.inspect(error);
}
