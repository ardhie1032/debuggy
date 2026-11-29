/**
 * Text output sink: writes one rendered entry to stderr and/or a log file.
 *
 * Every text entry (built-in layouts and `ctx.write()` of templates) goes through
 * `output()`. Internal messages (`reportInternal`, `warnOnce`) stay on stderr only.
 * Nothing here ever throws: a failing file never affects the application.
 */

import { mkdirSync, openSync, writeSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { formatDateTime } from "./format.ts";
import { ENABLED, reportInternal, warnOnce, writeErr } from "./runtime.ts";
import type { DebuggyOptions, ResolvedOptions } from "./types.ts";

/** SGR color / style sequences (the only escape codes debuggy produces). */
const ANSI_RE = /\x1b\[[0-9;]*m/g;

/** `file` option with every default applied. */
interface FileTarget {
  path: string;
  append: boolean;
  console: boolean;
  stamp: boolean;
}

/** Information about the entry that is being written. */
export interface SinkEntry {
  /** The text is a JSON line (`format: "json"`): it already carries a timestamp. */
  json: boolean;
  /** ISO timestamp of the entry. */
  timestamp: string;
}

/** Open file descriptors by resolved path; `null` marks a path that failed. */
const handles = new Map<string, number | null>();

function normalize(file: DebuggyOptions["file"]): FileTarget | undefined {
  if (!file) return undefined;
  const o = typeof file === "string" ? { path: file } : file;
  if (!o.path) return undefined;
  return {
    path: o.path,
    append: o.append !== false,
    console: o.console !== false,
    stamp: o.stamp !== false,
  };
}

function fail(path: string, error: unknown): void {
  handles.set(path, null);
  const msg = error instanceof Error ? error.message : String(error);
  warnOnce(`file:${path}`, `cannot write log file "${path}": ${msg}`);
}

/** Opens (once per path) the file for appending; truncates when `append` is off. */
function handleFor(path: string, append: boolean): number | undefined {
  const cached = handles.get(path);
  if (cached !== undefined) return cached === null ? undefined : cached;
  try {
    mkdirSync(dirname(path), { recursive: true });
    const fd = openSync(path, append ? "a" : "w");
    handles.set(path, fd);
    return fd;
  } catch (error) {
    fail(path, error);
    return undefined;
  }
}

/** `YYYY-MM-DD` (local time) of an ISO timestamp, today when it is invalid. */
function dateOf(timestamp: string): string {
  const text = formatDateTime(timestamp) || formatDateTime(new Date().toISOString());
  return text.slice(0, 10);
}

/** Writes one entry to the file. Returns `false` when it could not be written. */
function writeFile(target: FileTarget, text: string, entry: SinkEntry): boolean {
  const path = resolve(target.path.split("{date}").join(dateOf(entry.timestamp)));
  const fd = handleFor(path, target.append);
  if (fd === undefined) return false;

  let body = text.replace(ANSI_RE, "");
  if (target.stamp && !entry.json && body !== "") {
    const stamp = formatDateTime(entry.timestamp);
    if (stamp) body = `${stamp} ${body}`;
  }
  const data = Buffer.from(body.endsWith("\n") ? body : `${body}\n`, "utf8");
  try {
    let offset = 0;
    while (offset < data.length) offset += writeSync(fd, data, offset);
    return true;
  } catch (error) {
    fail(path, error);
    return false;
  }
}

/**
 * Writes one rendered entry to stderr and/or the configured log file.
 *
 * Stderr is skipped only when `file.console` is `false` and the file was written;
 * if the file cannot be written the entry still goes to stderr, so it is not lost.
 */
export function output(options: ResolvedOptions, text: string, entry: SinkEntry): void {
  if (!ENABLED) return;
  const target = normalize(options.file);
  if (!target) {
    writeErr(text);
    return;
  }
  if (target.console) writeErr(text);
  let written = false;
  try {
    written = writeFile(target, text, entry);
  } catch (error) {
    reportInternal("log file", error);
  }
  if (!target.console && !written) writeErr(text);
}
