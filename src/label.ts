/**
 * Label parser: `[TAG1][TAG2] title with %placeholders and <hy>styles<0>`.
 *
 * Labels are parsed once per distinct string and cached. Style markup is only
 * recognized in the title part (after the leading tags).
 */

import { ENABLED, warnOnce } from "./runtime.ts";
import { matchStyle } from "./style.ts";
import type { MetaCode, ParsedLabel, ResultCode, Token } from "./types.ts";

const RESULT_CODES = new Set<string>(["t", "j", "J", "o", "O", "s"]);
const META_CODES = new Set<string>([
  "x", "v", "p", "f", "l", "n", "e", "S", "T", "D", "g", "m", "c", "k",
]);

const TAG_RE = /^\[([A-Za-z0-9_.:-]+)\]/;
const TAG_NAME_RE = /^[A-Za-z0-9_.:-]+$/;

/** Separators accepted between tags in the `tags` option and in filters. */
export const TAG_SEPARATOR_RE = /[\s,|]+/;
const CACHE_LIMIT = 1000;

const cache = new Map<string, ParsedLabel>();

const EMPTY: ParsedLabel = {
  label: "",
  tags: [],
  title: "",
  tokens: [],
  results: [],
  hasMeta: false,
  hasPlaceholders: false,
  hasStyle: false,
  needsMemory: false,
  noFile: false,
};

/** Marker placeholder: the entry is not written to the log file. */
const NO_FILE_CODE = "q";

/**
 * Splits the title part into text, style and placeholder tokens. `%q` is a marker
 * and produces no token, so it never counts as a placeholder (`noFile` is set).
 */
function tokenize(rest: string): { tokens: Token[]; noFile: boolean } {
  const tokens: Token[] = [];
  let noFile = false;
  let text = "";
  const flush = (): void => {
    if (text) tokens.push({ kind: "text", text });
    text = "";
  };

  for (let i = 0; i < rest.length; i++) {
    const ch = rest[i]!;
    if (ch === "<") {
      if (rest[i + 1] === "<") {
        text += "<"; // `<<` is a literal `<`
        i++;
        continue;
      }
      const style = matchStyle(rest, i);
      if (style) {
        flush();
        tokens.push({ kind: "style", codes: style.codes });
        i += style.length - 1;
        continue;
      }
      text += ch; // not a style tag: plain text (`Array<string>`)
      continue;
    }
    if (ch !== "%" || i === rest.length - 1) {
      text += ch;
      continue;
    }
    const next = rest[i + 1]!;
    if (next === "%") {
      text += "%";
      i++;
    } else if (next === NO_FILE_CODE) {
      flush();
      noFile = true;
      i++;
    } else if (RESULT_CODES.has(next)) {
      flush();
      tokens.push({ kind: "result", code: next as ResultCode });
      i++;
    } else if (META_CODES.has(next)) {
      flush();
      tokens.push({ kind: "meta", code: next as MetaCode });
      i++;
    } else {
      // Unknown placeholder: printed as-is.
      text += "%";
    }
  }
  flush();
  return { tokens, noFile };
}

/** Parses (and caches) a label. */
export function parseLabel(label: string): ParsedLabel {
  if (!ENABLED) return EMPTY;
  const key = typeof label === "string" ? label : String(label);

  const hit = cache.get(key);
  if (hit) return hit;

  const tags: string[] = [];
  let rest = key;
  for (;;) {
    const m = TAG_RE.exec(rest);
    if (!m) break;
    tags.push(m[1]!);
    rest = rest.slice(m[0].length);
  }
  rest = rest.replace(/^\s+/, "");

  const { tokens, noFile } = tokenize(rest);
  const results: ResultCode[] = [];
  let hasMeta = false;
  let hasStyle = false;
  let needsMemory = false;
  for (const tok of tokens) {
    if (tok.kind === "style") hasStyle = true;
    else if (tok.kind === "result") results.push(tok.code);
    else if (tok.kind === "meta") {
      hasMeta = true;
      if (tok.code === "m") needsMemory = true;
    }
  }

  const title = tokens
    .map((t) => (t.kind === "text" ? t.text : ""))
    .join("")
    .replace(/\s+/g, " ")
    .trim();

  const parsed: ParsedLabel = {
    label: key,
    tags,
    title,
    tokens,
    results,
    hasMeta,
    hasPlaceholders: results.length > 0 || hasMeta,
    hasStyle,
    needsMemory,
    noFile,
  };

  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(key, parsed);
  return parsed;
}

/**
 * Normalizes the `tags` option: `"HTTP|GET"`, `"API, V2"` or an array of such
 * strings become a list of distinct tags. Invalid tags are ignored with one warning.
 */
export function parseTagList(input: string | readonly string[] | undefined): string[] {
  if (!ENABLED || input === undefined) return [];
  const list = typeof input === "string" ? [input] : input;
  const out: string[] = [];
  for (const item of list) {
    for (const part of String(item).split(TAG_SEPARATOR_RE)) {
      if (!part) continue;
      if (!TAG_NAME_RE.test(part)) {
        warnOnce(`tag:${part}`, `ignoring invalid tag "${part}" in the tags option`);
        continue;
      }
      if (!out.includes(part)) out.push(part);
    }
  }
  return out;
}

/** `base` followed by the tags of `extra` that are not in `base` yet. */
export function mergeTags(base: readonly string[], extra: readonly string[]): string[] {
  if (extra.length === 0) return [...base];
  const out = [...base];
  for (const tag of extra) if (!out.includes(tag)) out.push(tag);
  return out;
}

const derivedCache = new Map<string, ParsedLabel>();

/**
 * Returns `parsed` with `tags` placed before its own tags (the tags of a
 * `create()` instance or of a call). The shared label cache is never mutated:
 * the result is a copy with its own `cacheKey` for the filter decision cache.
 */
export function withTags(parsed: ParsedLabel, tags: readonly string[]): ParsedLabel {
  if (!ENABLED || tags.length === 0) return parsed;
  const merged = mergeTags(tags, parsed.tags);
  const key = `${merged.join(",")}\u0001${parsed.label}`;
  const hit = derivedCache.get(key);
  if (hit) return hit;
  const derived: ParsedLabel = { ...parsed, tags: merged, cacheKey: key };
  if (derivedCache.size >= CACHE_LIMIT) derivedCache.clear();
  derivedCache.set(key, derived);
  return derived;
}
