/**
 * Layouts used by `Classic`, `Hash`, `Highlight` and `Level` (not part of the
 * public API). Each takes an already styled header and writes one entry.
 */

import { formatDuration } from "../format.ts";
import { truncate } from "../render.ts";
import type { TemplateContext } from "../types.ts";
import { errorText, hasValue, where } from "./shared.ts";

const SEPARATOR = "-".repeat(21);

/**
 * The value as text (limited by `maxLength`): strings as-is, errors as text,
 * anything else as JSON/inspect.
 * `undefined` for the label-only call `debuggy(label)()`, which has no value.
 */
export function bodyText(ctx: TemplateContext): string | undefined {
  if (!ctx.hasResult) return undefined;
  if (!hasValue(ctx)) return "(thenable, not observed)";
  if (ctx.status === "rejected") return errorText(ctx);
  if (typeof ctx.result === "string") return truncate(ctx.result, ctx.options.maxLength);
  return ctx.fmt.json(ctx.result);
}

/** `09/06/2025, 01:07:57` */
function stamp(ctx: TemplateContext): string {
  return new Date(ctx.timestamp).toLocaleString("en-GB", { hour12: false });
}

function row(ctx: TemplateContext, label: string, value: string, color: string): string {
  const text = `${ctx.style(`<g>${label.padEnd(5)}<0>`)} : `;
  return text + ctx.style(`<${color}>${ctx.fmt.escapeStyle(value)}<0>`);
}

/**
 * ```
 * ####### UI Update
 * at    : refresh
 * File  : examples/logger.ts
 * Line  : 63
 * ----- : [09/06/2025, 01:07:57]
 * The UI has been successfully refreshed.
 * ---------------------
 * executed time: 0.10ms
 * ```
 */
export function classicLayout(ctx: TemplateContext, header: string): void {
  const body = bodyText(ctx);
  ctx.write(
    `####### ${header}`,
    row(ctx, "at", where(ctx) ?? "anonymous", "c"),
    row(ctx, "File", ctx.file ?? "?", "m"),
    row(ctx, "Line", String(ctx.line ?? "?"), "w"),
    row(ctx, "-----", `[${stamp(ctx)}]`, "d"),
    // Label only: no value and no meaningful duration.
    ...(body === undefined
      ? [`${SEPARATOR}\n\n`]
      : [
          body,
          SEPARATOR,
          // Two trailing newlines leave one blank line between entries.
          `executed time: ${formatDuration(ctx.durationMs)}\n\n`,
        ]),
  );
}

/**
 * ```
 * ###### User fetched
 * # examples/custom.ts:30:1
 * 1 2 3
 * ```
 */
export function hashLayout(ctx: TemplateContext, header: string): void {
  const body = bodyText(ctx);
  const origin = ctx.style(`<d># ${ctx.fmt.escapeStyle(ctx.at ?? "?")}<0>`);
  if (body === undefined) {
    ctx.write(`###### ${header}`, `${origin}\n\n`);
    return;
  }
  ctx.write(`###### ${header}`, origin, `${body}\n\n`);
}
