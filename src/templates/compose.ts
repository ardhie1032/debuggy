import type { TemplateFn } from "../types.ts";

/**
 * Runs several templates in order for the same entry.
 *
 * ```ts
 * debuggy("[SQL] users", compose(Minimal, ErrorsOnly))(query);
 * ```
 */
export function compose(...templates: readonly TemplateFn[]): TemplateFn {
  return (ctx) => {
    for (const template of templates) template(ctx);
  };
}
