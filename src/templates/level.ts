import type { TemplateFn } from "../types.ts";
import { classicLayout } from "./layouts.ts";

/**
 * Creates a full-layout template whose title is prefixed with a level name:
 * `####### INFO: General Info`.
 */
export function level(name: string): TemplateFn {
  return (ctx) => {
    classicLayout(ctx, `${name}: ${ctx.styledTitle}`);
  };
}

/** `DEBUG: title` */
export const Debug: TemplateFn = level("DEBUG");

/** `INFO: title` */
export const Info: TemplateFn = level("INFO");
