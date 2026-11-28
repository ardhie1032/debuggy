import type { TemplateFn } from "../types.ts";
import { hasValue, valueOf } from "./shared.ts";

/**
 * Prints `variable = expression` read from the source, then the value:
 *
 * ```
 * [DEBUG] users = await db.users.findAll()
 *   [ { id: 1 } ]
 * ```
 *
 * Needs source reading (`source: false` leaves the left side empty).
 */
export const Expression: TemplateFn = (ctx) => {
  const left = ctx.variable ? `${ctx.variable} = ` : "";
  const expr = ctx.expr ?? "?";
  const body = !ctx.hasResult
    ? []
    : [hasValue(ctx) ? ctx.fmt.inspect(valueOf(ctx)) : "(thenable, not observed)"];
  ctx.write(ctx.styledTitle, ctx.style(`<d>${ctx.fmt.escapeStyle(left + expr)}<0>`), ...body);
};
