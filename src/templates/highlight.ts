import type { TemplateFn } from "../types.ts";
import { classicLayout, hashLayout } from "./layouts.ts";

/**
 * Creates a template that paints the title with `style` (the letters of a
 * `<...>` style markup, e.g. `"Yk"` = yellow background, black text).
 *
 * @param layout `"hash"` (short, default) or `"classic"` (full report).
 */
export function highlight(style: string, layout: "hash" | "classic" = "hash"): TemplateFn {
  return (ctx) => {
    const header = ctx.style(`<${style}> ${ctx.fmt.escapeStyle(ctx.title)} <0>`);
    if (layout === "classic") classicLayout(ctx, header);
    else hashLayout(ctx, header);
  };
}

/** Title on a yellow background, short layout. */
export const Warning: TemplateFn = highlight("Yk", "hash");

/** Title on a red background, full layout. */
export const Danger: TemplateFn = highlight("Rw", "classic");
