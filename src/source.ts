/**
 * Source reading (design 9.3): extracts the wrapped expression text and the
 * destination variable name from the call site. Dependency-free heuristic;
 * any failure yields an empty result and never throws.
 *
 * The position reported by the stack is never trusted blindly: the text at that
 * position must be a curried call `name(...)(...)`. When it is not (columns that
 * differ between runtimes, non-ASCII lines, bundled output), the same line is
 * searched for the nearest such call. When nothing matches, a single warning is
 * written per file.
 */

import { readFileSync, statSync } from "node:fs";
import { ENABLED, warnOnce } from "./runtime.ts";
import type { CallSite, EntryData, SourceInfo } from "./types.ts";

interface CachedFile {
  mtimeMs: number;
  text: string;
}

const fileCache = new Map<string, CachedFile>();

function readFileCached(path: string): string | undefined {
  try {
    const mtimeMs = statSync(path).mtimeMs;
    const hit = fileCache.get(path);
    if (hit && hit.mtimeMs === mtimeMs) return hit.text;
    const text = readFileSync(path, "utf8");
    fileCache.set(path, { mtimeMs, text });
    return text;
  } catch {
    return undefined;
  }
}

// --- balanced scanning ------------------------------------------------------

const CLOSER: Record<string, string> = { "(": ")", "[": "]", "{": "}" };

/** Returns the index of the closing quote, or -1. */
function skipQuoted(src: string, start: number): number {
  const quote = src[start];
  for (let i = start + 1; i < src.length; i++) {
    const ch = src[i];
    if (ch === "\\") i++;
    else if (ch === quote) return i;
    else if (ch === "\n") return -1;
  }
  return -1;
}

/** Returns the index of the closing backtick, or -1. Handles `${...}`. */
function skipTemplate(src: string, start: number): number {
  for (let i = start + 1; i < src.length; i++) {
    const ch = src[i];
    if (ch === "\\") i++;
    else if (ch === "`") return i;
    else if (ch === "$" && src[i + 1] === "{") {
      const close = findClose(src, i + 1);
      if (close < 0) return -1;
      i = close;
    }
  }
  return -1;
}

const REGEX_PRECEDING_CHARS = "(,=:[!&|?{};+-*%<>~^";
const REGEX_PRECEDING_WORDS = new Set([
  "return", "typeof", "case", "in", "of", "void", "delete", "throw", "new", "else", "do",
  "await", "yield",
]);

/** Whether a `/` at `i` starts a regex literal (instead of a division). */
function canStartRegex(src: string, i: number): boolean {
  let k = i - 1;
  while (k >= 0 && /\s/.test(src[k]!)) k--;
  if (k < 0) return true;
  const ch = src[k]!;
  if (REGEX_PRECEDING_CHARS.includes(ch)) return true;
  if (!/[\w$]/.test(ch)) return false;
  let w = k;
  while (w > 0 && /[\w$]/.test(src[w - 1]!)) w--;
  return REGEX_PRECEDING_WORDS.has(src.slice(w, k + 1));
}

/** Returns the index of the closing `/` of a regex literal, or -1. */
function skipRegex(src: string, start: number): number {
  let inClass = false;
  for (let i = start + 1; i < src.length; i++) {
    const ch = src[i];
    if (ch === "\\") i++;
    else if (ch === "\n") return -1;
    else if (inClass) {
      if (ch === "]") inClass = false;
    } else if (ch === "[") inClass = true;
    else if (ch === "/") return i;
  }
  return -1;
}

/**
 * Finds the bracket matching the one at `open`, honoring strings, template
 * literals and comments. Returns -1 when not found.
 */
export function findClose(src: string, open: number): number {
  const stack: string[] = [];
  for (let i = open; i < src.length; i++) {
    const ch = src[i]!;
    if (ch === '"' || ch === "'") {
      i = skipQuoted(src, i);
      if (i < 0) return -1;
    } else if (ch === "`") {
      i = skipTemplate(src, i);
      if (i < 0) return -1;
    } else if (ch === "/" && src[i + 1] === "/") {
      const end = src.indexOf("\n", i);
      if (end < 0) return -1;
      i = end;
    } else if (ch === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      if (end < 0) return -1;
      i = end + 1;
    } else if (ch === "/" && canStartRegex(src, i)) {
      const end = skipRegex(src, i);
      if (end >= 0) i = end; // not a regex after all: treat `/` as an operator
    } else if (ch === "(" || ch === "[" || ch === "{") {
      stack.push(CLOSER[ch]!);
    } else if (ch === ")" || ch === "]" || ch === "}") {
      if (stack.pop() !== ch) return -1;
      if (stack.length === 0) return i;
    }
  }
  return -1;
}

// --- extraction -------------------------------------------------------------

const CALL_RE = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\s*\(/;
const IDENT_CHAR_RE = /[\w$.]/;
const ASSIGN_RE =
  /(?:^|[\s;,({])(?:(?:const|let|var)\s+)?([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)(?:\s*:\s*[^=\n;]+?)?\s*=\s*(?:await\s+)?$/;

function lineStartOffset(src: string, line: number): number {
  let offset = 0;
  for (let l = 1; l < line; l++) {
    const next = src.indexOf("\n", offset);
    if (next < 0) return -1;
    offset = next + 1;
  }
  return offset;
}

/**
 * Extracts expression and variable for the curried call whose callee starts at
 * `start`. Returns `undefined` when the text there is not `name(...)(...)`.
 */
function extractFrom(src: string, start: number): SourceInfo | undefined {
  const head = CALL_RE.exec(src.slice(start, start + 200));
  if (!head) return undefined;

  const open1 = start + head[0].length - 1;
  const close1 = findClose(src, open1);
  if (close1 < 0) return undefined;

  let j = close1 + 1;
  while (j < src.length && /\s/.test(src[j]!)) j++;
  if (src[j] !== "(") return undefined; // not the curried `debuggy(...)(value)` shape

  const close2 = findClose(src, j);
  if (close2 < 0) return undefined;

  const expression = src
    .slice(j + 1, close2)
    .replace(/\s*\n\s*/g, " ")
    .trim();

  const prefix = src.slice(Math.max(0, start - 200), start);
  const assign = ASSIGN_RE.exec(prefix);

  const info: SourceInfo = {};
  if (expression) info.expression = expression;
  if (assign) info.variable = assign[1]!;
  return info;
}

/** Extracts from the exact position reported by the stack. */
function extractAt(src: string, offset: number): SourceInfo | undefined {
  // Position may point at the identifier, its last segment or the `(`.
  let start = offset;
  if (src[start] === "(") {
    while (start > 0 && /\s/.test(src[start - 1]!)) start--;
  }
  while (start > 0 && IDENT_CHAR_RE.test(src[start - 1]!)) start--;
  return extractFrom(src, start);
}

const LINE_CALL_RE = /[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\s*\(/g;

/** Fallback: the curried call on the reported line nearest to `offset`. */
function extractOnLine(src: string, lineOffset: number, offset: number): SourceInfo | undefined {
  let end = src.indexOf("\n", lineOffset);
  if (end < 0) end = src.length;
  const line = src.slice(lineOffset, end);

  let best: SourceInfo | undefined;
  let bestDistance = Infinity;
  for (const m of line.matchAll(LINE_CALL_RE)) {
    const start = lineOffset + (m.index ?? 0);
    const info = extractFrom(src, start);
    if (!info) continue;
    const distance = Math.abs(start - offset);
    if (distance < bestDistance) {
      best = info;
      bestDistance = distance;
    }
  }
  return best;
}

/** Reads the source file at `site` and extracts expression / variable. */
export function readSourceInfo(site: CallSite | undefined): SourceInfo {
  if (!ENABLED) return {};
  try {
    if (!site?.absFile || !site.line) return {};
    const src = readFileCached(site.absFile);
    if (src === undefined) return {};
    const lineOffset = lineStartOffset(src, site.line);
    if (lineOffset < 0) return {};
    const offset = lineOffset + Math.max(0, (site.column ?? 1) - 1);
    const info = extractAt(src, offset) ?? extractOnLine(src, lineOffset, offset);
    if (!info) {
      warnOnce(
        `source:${site.absFile}`,
        `could not find the debuggy(...)(...) call at ${site.at ?? site.absFile}; ` +
          "%x and %v are unavailable there. The position may not match the source " +
          "(bundled code without source maps, or a stale file).",
      );
      return {};
    }
    return info;
  } catch {
    return {};
  }
}

/** Lazy, cached source info of an entry (honors `source: false`). */
export function sourceOf(data: EntryData): SourceInfo {
  if (data.source) return data.source;
  const info = data.plan.options.source === false ? {} : readSourceInfo(data.site);
  data.source = info;
  return info;
}
