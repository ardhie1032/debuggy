import type { TemplateFn } from "../types.ts";
import { duration, hasValue, valueOf } from "./shared.ts";

/**
 * Title with duration, followed by the value as pretty JSON. JSON rendering is
 * safe for BigInt and circular references.
 */
export const Json: TemplateFn = (ctx) => {
  if (!ctx.hasResult) {
    ctx.write(ctx.styledTitle);
    return;
  }
  const body = hasValue(ctx) ? ctx.fmt.json(valueOf(ctx)) : "(thenable, not observed)";
  ctx.write(`${ctx.styledTitle} ${duration(ctx)}`, body);
};
