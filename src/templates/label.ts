import type { TemplateFn } from "../types.ts";

/**
 * Title and call site on one line, never the value:
 *
 * ```
 * [APP] Hello world  src/main.ts:12:3
 * ```
 *
 * Meant for label-only logs (`debuggy(label)()`) and for instances created with
 * `create({ template: Label })`.
 */
export const Label: TemplateFn = (ctx) => {
  const origin = ctx.at ? `  ${ctx.style(`<d>${ctx.fmt.escapeStyle(ctx.at)}<0>`)}` : "";
  ctx.write(`${ctx.styledTitle}${origin}`);
};
