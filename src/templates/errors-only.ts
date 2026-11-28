import type { TemplateFn } from "../types.ts";
import { errorText, statusText, where } from "./shared.ts";

/**
 * Silent unless the value rejected. Leave wrappers in place everywhere and only
 * hear about failures. Set `stack: true` to include the error stack.
 */
export const ErrorsOnly: TemplateFn = (ctx) => {
  if (ctx.status !== "rejected") return;
  const origin = [ctx.at ?? "?", where(ctx)].filter(Boolean).join("  ");
  ctx.write(`${ctx.styledTitle} ${statusText(ctx)} ${origin}`, errorText(ctx));
};
