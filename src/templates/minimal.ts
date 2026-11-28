import type { TemplateFn } from "../types.ts";
import { duration, statusText } from "./shared.ts";

/**
 * One line, no result: `[TAG] title resolved 12.48ms`.
 * Useful to see that something ran and how long it took.
 */
export const Minimal: TemplateFn = (ctx) => {
  if (!ctx.hasResult) {
    ctx.write(ctx.styledTitle);
    return;
  }
  ctx.write(`${ctx.styledTitle} ${statusText(ctx)} ${duration(ctx)}`);
};
