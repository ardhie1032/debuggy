/**
 * Label parser: `[TAG1][TAG2] title with %placeholders and <hy>styles<0>`.
 *
 * Labels are parsed once per distinct string and cached. Style markup is only
 * recognized in the title part (after the leading tags).
 */

import { ENABLED } from "./runtime.ts";
import { matchStyle } from "./style.ts";
import type { MetaCode, ParsedLabel, ResultCode, Token } from "./types.ts";

const RESULT_CODES = new Set<string>(["t", "j", "J", "o", "O", "s"]);
const META_CODES = new Set<string>([
  "x", "v", "p", "f", "l", "n", "e", "S", "T", "D", "g", "m", "c", "k",
]);

const TAG_RE = /^\[([A-Za-z0-9_.:-]+)\]/;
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
};

/** Splits the title part into text, style and placeholder tokens. */
function tokenize(rest: string): Token[] {
  const tokens: Token[] = [];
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
  return tokens;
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

  const tokens = tokenize(rest);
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
  };

  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(key, parsed);
  return parsed;
}
