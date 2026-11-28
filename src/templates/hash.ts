import type { TemplateFn } from "../types.ts";
import { hashLayout } from "./layouts.ts";

/** Short report: `######` header, a `# file:line:col` line and the value. */
export const Hash: TemplateFn = (ctx) => {
  hashLayout(ctx, ctx.styledTitle);
};
