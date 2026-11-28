import type { TemplateFn } from "../types.ts";
import { classicLayout } from "./layouts.ts";

/**
 * Full report: `#######` header, `at` / `File` / `Line` / timestamp rows, the value,
 * a separator and `executed time`.
 */
export const Classic: TemplateFn = (ctx) => {
  classicLayout(ctx, ctx.styledTitle);
};
