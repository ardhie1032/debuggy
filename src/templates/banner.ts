import type { TemplateFn } from "../types.ts";

/**
 * A highlighted box with the title only, e.g. to mark where a run starts.
 * The value is passed through as usual and is not printed.
 */
export const Banner: TemplateFn = (ctx) => {
  const text = `    ${ctx.title}    `;
  const blank = " ".repeat(text.length);
  const line = (s: string): string => ctx.style(`<Bw>${ctx.fmt.escapeStyle(s)}<0>`);
  ctx.write(line(blank), line(text), line(blank), "");
};
