import type { TemplateFn } from "../types.ts";
import { hasValue, valueOf } from "./shared.ts";

/**
 * Title, call site and the value as a table (arrays of rows, objects).
 * Values that cannot be shown as a table fall back to `util.inspect`.
 */
export const Table: TemplateFn = (ctx) => {
  const body = !ctx.hasResult
    ? []
    : [hasValue(ctx) ? ctx.fmt.table(valueOf(ctx)) : "(thenable, not observed)"];
  ctx.write(ctx.styledTitle, `at ${ctx.at ?? "?"}`, ...body);
};
