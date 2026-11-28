/**
 * Call site capture (design 9.2).
 *
 * The stack is captured synchronously inside `debuggy(label)` using
 * `Error.captureStackTrace`, so async methods keep their original frame.
 * Only the string `stack` is parsed; `Error.prepareStackTrace` is never touched.
 *
 * Node.js and Bun (>= 1.4) both emit V8-style frames (`at fn (file:line:col)`),
 * so only that format is parsed.
 *
 * The reported position and function name always belong to the same frame: the
 * nearest frame outside this library. Names are never borrowed from other frames,
 * because after an `await` the surrounding frames (framework dispatchers, async
 * continuations) describe a different function than the one that called debuggy.
 */

import { dirname, isAbsolute, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { ENABLED } from "./runtime.ts";
import type { CallSite } from "./types.ts";

const LIB_DIR = dirname(fileURLToPath(import.meta.url));
const STACK_LIMIT = 25;

/** @internal */
export interface RawFrame {
  name?: string;
  file?: string;
  line?: number;
  column?: number;
}

const LOC_RE = /^(.*):(\d+):(\d+)$/;

function parseLocation(loc: string): Pick<RawFrame, "file" | "line" | "column"> {
  const m = LOC_RE.exec(loc);
  if (!m) return { file: loc };
  return { file: m[1]!, line: Number(m[2]), column: Number(m[3]) };
}

function cleanName(name: string | undefined): string | undefined {
  if (!name) return undefined;
  let out = name.trim();
  out = out.replace(/^async\s+/, "");
  out = out.replace(/\s+\[as [^\]]+\]$/, "");
  return out || undefined;
}

/** Parses a V8 / Bun frame line (without leading whitespace). */
export function parseV8Frame(line: string): RawFrame | undefined {
  if (!line.startsWith("at ")) return undefined;
  const body = line.slice(3).trim();
  if (!body) return undefined;

  const open = body.indexOf(" (");
  if (body.endsWith(")") && open > 0) {
    const name = body.slice(0, open);
    const loc = body.slice(open + 2, -1);
    if (name === "eval" || loc.startsWith("eval at")) {
      return { name: "eval" }; // location is not a real file
    }
    return { name: cleanName(name), ...parseLocation(loc) };
  }
  // `at file:line:col` or `at async file:line:col` (anonymous / top-level)
  return { ...parseLocation(body.replace(/^async\s+/, "")) };
}

/** Parses a `stack` string into raw frames. */
export function parseFrames(stack: string | undefined): RawFrame[] {
  if (!stack) return [];
  const frames: RawFrame[] = [];
  for (const raw of stack.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const frame = parseV8Frame(line);
    if (frame) frames.push(frame);
  }
  return frames;
}

function toPath(file: string): string {
  if (file.startsWith("file://")) {
    try {
      return fileURLToPath(file);
    } catch {
      return file;
    }
  }
  return file;
}

const NON_USER_RE = /^(node:|bun:|native\b|internal\/|<anonymous>|\[eval|eval at)/;

function isUserFrame(f: RawFrame): boolean {
  if (!f.file || f.line === undefined) return false;
  if (NON_USER_RE.test(f.file)) return false;
  const abs = toPath(f.file);
  if (abs.startsWith(LIB_DIR + sep)) return false; // our own frames
  return true;
}

function isAnonymous(name: string | undefined): boolean {
  if (!name) return true;
  return (
    name === "eval" ||
    name === "module code" ||
    name === "global code" ||
    name.endsWith("<anonymous>")
  );
}

/**
 * Computes the `%n` name from user frames (nearest first).
 *
 * Only the nearest user frame is considered, so the name always matches the
 * reported position. Anonymous functions (inline handlers, callbacks, module top
 * level) are reported as `<anonymous>`; use `debuggy.scope()` for a reliable name.
 */
export function resolveFunctionName(user: RawFrame[]): string | undefined {
  const first = user[0];
  if (!first) return undefined;
  return isAnonymous(first.name) ? "<anonymous>" : first.name;
}

function displayPath(abs: string): string {
  const cwd = typeof process !== "undefined" ? process.cwd() : "";
  let out = abs;
  if (cwd) {
    const rel = relative(cwd, abs);
    if (rel && !rel.startsWith("..") && !isAbsolute(rel)) out = rel;
  }
  return out.split("\\").join("/");
}

/**
 * Captures the call site of `publicFn`'s caller.
 *
 * @param publicFn Frames up to and including this function are discarded.
 */
export function captureCallSite(publicFn: Function): CallSite | undefined {
  if (!ENABLED) return undefined;
  const prevLimit = Error.stackTraceLimit;
  try {
    Error.stackTraceLimit = STACK_LIMIT;
    const holder: { stack?: string } = {};
    Error.captureStackTrace(holder, publicFn);
    const frames = parseFrames(holder.stack);
    const user = frames.filter(isUserFrame);
    if (user.length === 0) return undefined;

    const top = user[0]!;
    const absFile = toPath(top.file!);
    const file = displayPath(absFile);
    return {
      file,
      absFile,
      line: top.line,
      column: top.column,
      fn: resolveFunctionName(user),
      at: `${file}:${top.line}:${top.column}`,
    };
  } catch {
    return undefined; // no position, no error
  } finally {
    Error.stackTraceLimit = prevLimit;
  }
}
