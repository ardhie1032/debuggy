/**
 * `debuggy`: wraps an expression, logs contextual information and passes the
 * original value through.
 *
 * ```ts
 * const users = await debuggy(`[SQL] Userdata %t`)(User.findAll());
 * ```
 *
 * Every function starts with the early-return guard from design 8.2, so that
 * everything is a no-op in production while values still pass through.
 */

import { captureCallSite } from "./callsite.ts";
import { assignDefined, configureGlobal } from "./config.ts";
import {
  addFilter,
  disableFilter,
  isTagActive,
  isTagEnabled,
  resetFilter,
  setFilter,
  toPatterns,
} from "./filter.ts";
import { mergeTags, parseLabel, parseTagList, withTags } from "./label.ts";
import { heapUsed } from "./memory.ts";
import { ENABLED, identity } from "./runtime.ts";
import { settle } from "./settle.ts";
import { currentScope, runScope } from "./scope.ts";
import { resolvePlan, templateApi } from "./template.ts";
import type {
  DebuggyOptions,
  GlobalOptions,
  RegisteredTag,
  RequireTagDefault,
  TemplateFn,
  TypedDebuggy,
} from "./types.ts";

type TagInput = string | readonly string[] | undefined;

/** `debuggy.enable(tags?)`: replaces the active filter. */
function enableImpl(tags?: TagInput): void {
  if (!ENABLED) return;
  setFilter(toPatterns(tags === undefined ? "*" : tags));
}

/** `debuggy.enable.add(tags)`: adds patterns to the active filter. */
function enableAddImpl(tags: TagInput): void {
  if (!ENABLED) return;
  addFilter(toPatterns(tags));
}

const enable = Object.assign(enableImpl, { add: enableAddImpl });

/** Members shared by every instance (filter and templates are global per process). */
const shared = {
  enable,
  disable(): void {
    if (!ENABLED) return;
    disableFilter();
  },
  reset(): void {
    if (!ENABLED) return;
    resetFilter();
  },
  enabled(tag: string): boolean {
    if (!ENABLED) return false;
    return isTagActive(tag);
  },
  template: templateApi,
  scope: runScope,
  configure(options: Partial<GlobalOptions>): void {
    if (!ENABLED) return;
    configureGlobal(options);
  },
};

/**
 * Builds a debuggy function. The returned function passes *itself* to
 * `captureCallSite`, so the reported position stays correct for any instance.
 */
function build(defaults: DebuggyOptions | undefined, baseTags: readonly string[]): unknown {
  const instance = (
    label: string,
    a?: string | TemplateFn | DebuggyOptions,
    b?: DebuggyOptions,
  ) => {
    if (!ENABLED) return identity; // guard: mode
    const [tpl, callOptions] =
      typeof a === "string" || typeof a === "function"
        ? ([a, b] as const)
        : ([undefined, a] as const);

    // Effective tags: `create({ tags })` + `{ tags }` of this call + tags of the label.
    let parsed = parseLabel(label);
    const callTags = callOptions?.tags === undefined ? [] : parseTagList(callOptions.tags);
    const tags = callTags.length > 0 ? mergeTags(baseTags, callTags) : baseTags;
    if (tags.length > 0) parsed = withTags(parsed, tags);
    if (!isTagEnabled(parsed)) return identity; // guard: tag filter, before stack/timer

    const plan = resolvePlan(parsed, tpl, defaults, callOptions);

    // Capture first: the first stack access can be slow (source maps), and that
    // cost must not be counted in the measured duration.
    const site = captureCallSite(instance);
    const scope = currentScope(); // read synchronously, before any await
    const start = performance.now();
    const mem0 = plan.memory ? heapUsed() : undefined;

    let first = true;
    return function <T>(value?: T): T | undefined {
      if (!ENABLED) return value;
      // `debuggy(label)()` has no value: only the label is logged.
      const hasValue = arguments.length > 0;
      // First use measures from `debuggy(label)`; later uses from their own call.
      const t0 = first ? start : performance.now();
      const m0 = first ? mem0 : plan.memory ? heapUsed() : undefined;
      first = false;
      return settle(value, { plan, site, scope, start: t0, mem0: m0, hasValue });
    };
  };

  return Object.assign(instance, shared, {
    create(more?: DebuggyOptions): unknown {
      if (!ENABLED) return debuggy;
      // `tags` accumulate through chained `create()` calls; other options override.
      const { tags, ...rest } = more ?? {};
      return build(assignDefined({ ...defaults }, rest), mergeTags(baseTags, parseTagList(tags)));
    },
  });
}

/** The default `debuggy` instance. */
export const debuggy = build(undefined, []) as TypedDebuggy<RegisteredTag, RequireTagDefault>;
