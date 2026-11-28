import type { TemplateFn } from "../types.ts";
import { duration, where } from "./shared.ts";

/**
 * Timing focused: title, function and duration. Entries slower than `slowMs`
 * are marked `SLOW` (set `slowMs` per call, per instance or with `configure()`).
 */
export const Timing: TemplateFn = (ctx) => {
  const { slowMs } = ctx.options;
  const slow = slowMs !== undefined && ctx.durationMs > slowMs;
  const parts = [ctx.styledTitle, where(ctx), duration(ctx)];
  if (slow) parts.push(ctx.style("<hr>SLOW<0>"));
  ctx.write(parts.filter(Boolean).join(" "));
};
