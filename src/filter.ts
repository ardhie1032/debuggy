/**
 * Tag filter: pattern compilation, matching, add / replace and a decision
 * cache that is invalidated by a filter version number.
 */

import { TAG_SEPARATOR_RE } from "./label.ts";
import { ENABLED, env } from "./runtime.ts";
import type { ParsedLabel } from "./types.ts";

interface Compiled {
  include: RegExp[];
  exclude: RegExp[];
  /** `*` present, or exclusion-only filter (`-SQL` is treated as `*,-SQL`). */
  matchAll: boolean;
}

let patterns: string[] = [];
let compiled: Compiled = { include: [], exclude: [], matchAll: false };
let version = 0;
const decisions = new Map<string, boolean>();

/** Normalizes a string / array input into a flat list of patterns. */
export function toPatterns(tags: string | readonly string[] | undefined): string[] {
  if (tags === undefined) return [];
  const list = typeof tags === "string" ? [tags] : tags;
  const out: string[] = [];
  for (const item of list) {
    for (const part of String(item).split(TAG_SEPARATOR_RE)) {
      if (part) out.push(part);
    }
  }
  return out;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}

function toRegExp(pattern: string): RegExp {
  const body = escapeRegExp(pattern.toLowerCase()).replace(/\*/g, ".*");
  return new RegExp(`^${body}$`, "i");
}

function compile(list: readonly string[]): Compiled {
  const include: RegExp[] = [];
  const exclude: RegExp[] = [];
  let star = false;
  for (const raw of list) {
    if (raw.startsWith("-")) {
      const rest = raw.slice(1);
      if (rest) exclude.push(toRegExp(rest));
    } else {
      if (raw === "*") star = true;
      include.push(toRegExp(raw));
    }
  }
  return {
    include,
    exclude,
    matchAll: star || (include.length === 0 && exclude.length > 0),
  };
}

function apply(next: string[]): void {
  patterns = next;
  compiled = compile(patterns);
  version++;
  decisions.clear();
}

function initialPatterns(): string[] {
  const fromEnv = toPatterns(env.DEBUGGY);
  return fromEnv.length > 0 ? fromEnv : ["*"];
}

if (ENABLED) apply(initialPatterns());

/** Current filter version (bumped on every change). */
export function filterVersion(): number {
  if (!ENABLED) return 0;
  return version;
}

/** Replaces the whole filter. Empty input disables every tag. */
export function setFilter(next: string[]): void {
  if (!ENABLED) return;
  apply([...new Set(next)]);
}

/** Adds patterns to the current filter (union, no duplicates). */
export function addFilter(extra: string[]): void {
  if (!ENABLED) return;
  if (extra.length === 0) return;
  const seen = new Set(patterns.map((p) => p.toLowerCase()));
  const merged = [...patterns];
  for (const p of extra) {
    const k = p.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      merged.push(p);
    }
  }
  apply(merged);
}

/** Restores the filter from the `DEBUGGY` environment variable (or `*`). */
export function resetFilter(): void {
  if (!ENABLED) return;
  apply(initialPatterns());
}

/** Disables every tag. */
export function disableFilter(): void {
  if (!ENABLED) return;
  apply([]);
}

function tagAllowed(tag: string): boolean {
  if (compiled.exclude.some((r) => r.test(tag))) return false;
  return compiled.matchAll || compiled.include.some((r) => r.test(tag));
}

/** Implements `debuggy.enabled(tag)`. */
export function isTagActive(tag: string): boolean {
  if (!ENABLED) return false;
  return tagAllowed(tag);
}

/**
 * Whether a parsed label passes the filter.
 *
 * - Multiple tags: active when any tag matches, unless any tag is excluded.
 * - No tags: active only when the filter contains `*`.
 */
export function isTagEnabled(parsed: ParsedLabel): boolean {
  if (!ENABLED) return false;
  const key = parsed.cacheKey ?? parsed.label;
  const cached = decisions.get(key);
  if (cached !== undefined) return cached;

  let ok: boolean;
  if (parsed.tags.length === 0) {
    ok = compiled.matchAll;
  } else if (parsed.tags.some((t) => compiled.exclude.some((r) => r.test(t)))) {
    ok = false;
  } else {
    ok =
      compiled.matchAll ||
      parsed.tags.some((t) => compiled.include.some((r) => r.test(t)));
  }
  decisions.set(key, ok);
  return ok;
}
