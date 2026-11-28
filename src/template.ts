/**
 * Template registry (`add / set / clear / remove / has`) and plan resolution.
 *
 * Template precedence (design 4.4):
 * 1. Template given as 2nd argument (registered name or inline function).
 * 2. Label contains placeholders.
 * 3. `options.template` (per call > `create()` > `configure()`).
 * 4. Global default template (`template.set`).
 * 5. Built-in layout.
 */

import { resolveOptions } from "./config.ts";
import { ENABLED, warnOnce } from "./runtime.ts";
import type {
  DebuggyOptions,
  ParsedLabel,
  Plan,
  TemplateApi,
  TemplateFn,
} from "./types.ts";

const registry = new Map<string, TemplateFn>();
let defaultName: string | undefined;

/** Public template API (`debuggy.template`). */
export const templateApi: TemplateApi = {
  add(name: string, fn: TemplateFn): void {
    if (!ENABLED) return;
    registry.set(name, fn);
  },
  set(name: string): void {
    if (!ENABLED) return;
    defaultName = name; // resolved lazily, so add / set order does not matter
  },
  clear(): void {
    if (!ENABLED) return;
    defaultName = undefined;
  },
  remove(name: string): void {
    if (!ENABLED) return;
    registry.delete(name);
  },
  has(name: string): boolean {
    if (!ENABLED) return false;
    return registry.has(name);
  },
};

/**
 * Decides how a label is rendered.
 *
 * @param parsed Parsed label.
 * @param tpl Template name or inline template function (2nd argument).
 * @param instanceDefaults Defaults of the `create()` instance.
 * @param callOptions Per-call options.
 */
export function resolvePlan(
  parsed: ParsedLabel,
  tpl: string | TemplateFn | undefined,
  instanceDefaults: DebuggyOptions | undefined,
  callOptions: DebuggyOptions | undefined,
): Plan {
  const options = resolveOptions(instanceDefaults, callOptions);
  const memory = options.memory || parsed.needsMemory;
  const plan: Plan = { parsed, options, layout: "default", memory };
  if (!ENABLED) return plan;

  // 1. Named or inline template
  if (typeof tpl === "function") {
    plan.template = tpl;
    plan.layout = "template";
    return plan;
  }
  if (typeof tpl === "string") {
    const fn = registry.get(tpl);
    if (fn) {
      plan.template = fn;
      plan.layout = "template";
      return plan;
    }
    warnOnce(`tpl:${tpl}`, `template "${tpl}" is not registered; ignoring it`);
  }

  // 2. Placeholders in the label
  if (parsed.hasPlaceholders) {
    plan.layout = parsed.hasMeta ? "custom" : "default";
    return plan;
  }

  // 3. Template option (per call > instance > configure)
  const optionTpl = options.template;
  if (typeof optionTpl === "function") {
    plan.template = optionTpl;
    plan.layout = "template";
    return plan;
  }
  if (typeof optionTpl === "string") {
    const fn = registry.get(optionTpl);
    if (fn) {
      plan.template = fn;
      plan.layout = "template";
      return plan;
    }
    warnOnce(
      `tpl-option:${optionTpl}`,
      `template option "${optionTpl}" is not registered; ignoring it`,
    );
  }

  // 4. Global default template
  if (defaultName !== undefined) {
    const fn = registry.get(defaultName);
    if (fn) {
      plan.template = fn;
      plan.layout = "template";
      return plan;
    }
    warnOnce(
      `tpl-default:${defaultName}`,
      `default template "${defaultName}" is not registered; using the built-in layout`,
    );
  }

  // 5. Built-in layout
  return plan;
}
