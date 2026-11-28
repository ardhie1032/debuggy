import type { TemplateFn } from "../types.ts";
import { hasValue, valueOf, where } from "./shared.ts";

/**
 * Where did this come from? `file:line:col` and function (or scope) first, then
 * the value. Handy while hunting for a log line in a large code base.
 */
export const Location: TemplateFn = (ctx) => {
  const origin = [ctx.at ?? "?", where(ctx)].filter(Boolean).join("  ");
  const body = !ctx.hasResult
    ? []
    : [hasValue(ctx) ? ctx.fmt.inspect(valueOf(ctx)) : "(thenable, not observed)"];
  ctx.write(`${ctx.styledTitle}  ${ctx.style(`<d>${ctx.fmt.escapeStyle(origin)}<0>`)}`, ...body);
};
