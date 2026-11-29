/**
 * Promise / thenable policy (design 10.1) and safe entry emission.
 *
 * - Native Promise: returns a derived Promise (unhandled rejections stay visible).
 * - Other thenable: `skip` (default), `wrap` (Proxy) or `observe`.
 * - Anything else: logged immediately, same object returned.
 */

import { types } from "node:util";
import { buildContext, buildEntry } from "./context.ts";
import { renderEntryText } from "./format.ts";
import { heapUsed } from "./memory.ts";
import { ENABLED, reportInternal } from "./runtime.ts";
import { output } from "./sink.ts";
import type { Outcome } from "./wrap.ts";
import { wrapThenable } from "./wrap.ts";
import type { CallSite, EntryData, Plan } from "./types.ts";

/** Input shared by every emission of one `debuggy(label)(value)` call. */
export interface SettleInput {
  plan: Plan;
  site: CallSite | undefined;
  /** Innermost `debuggy.scope()` name at `debuggy(label)` time. */
  scope: string | undefined;
  /** `performance.now()` at the start of the measurement. */
  start: number;
  /** Heap snapshot at the start (only when memory capture is active). */
  mem0: number | undefined;
  /** `false` for the label-only call `debuggy(label)()`. */
  hasValue: boolean;
}

interface Run {
  t0: number;
  mem0: number | undefined;
}

interface Partial_ {
  status: EntryData["status"];
  via: EntryData["via"];
  result?: unknown;
  error?: unknown;
}

/** Builds the entry and writes it. Never throws. */
function emit(input: SettleInput, run: Run, p: Partial_): void {
  if (!ENABLED) return;
  try {
    const { plan } = input;
    const data: EntryData = {
      plan,
      site: input.site,
      scope: input.scope,
      status: p.status,
      via: p.via,
      hasValue: input.hasValue,
      durationMs: performance.now() - run.t0,
      result: p.result,
      error: p.error,
      timestamp: new Date().toISOString(),
    };
    if (plan.memory && run.mem0 !== undefined) {
      const now = heapUsed();
      if (now !== undefined) data.memoryDeltaBytes = now - run.mem0;
    }

    const { logger } = plan.options;
    if (logger) {
      try {
        logger(buildEntry(data));
      } catch (err) {
        reportInternal("logger", err);
      }
    }
    if (plan.layout === "template" && plan.template) {
      plan.template(buildContext(data));
      return;
    }
    if (logger) return; // logger replaces the built-in output
    output(plan.options, renderEntryText(data), {
      json: plan.options.format === "json",
      timestamp: data.timestamp,
      tags: plan.parsed.tags,
      noFile: plan.parsed.noFile,
    });
  } catch (err) {
    reportInternal("template/renderer", err);
  }
}

function isNativePromise(value: unknown): value is Promise<unknown> {
  try {
    return types.isPromise(value);
  } catch {
    return false;
  }
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  if (value === null) return false;
  if (typeof value !== "object" && typeof value !== "function") return false;
  try {
    return typeof (value as { then?: unknown }).then === "function";
  } catch {
    return false;
  }
}

/**
 * Applies the Promise/thenable policy to `value` and returns the value that
 * the caller should receive.
 */
export function settle<T>(value: T, input: SettleInput): T {
  if (!ENABLED) return value;
  const first: Run = { t0: input.start, mem0: input.mem0 };

  try {
    // Label only: nothing to settle, log immediately.
    if (!input.hasValue) {
      emit(input, first, { status: "sync", via: "sync" });
      return value;
    }

    // Native Promise -> derived Promise
    if (isNativePromise(value)) {
      return value.then(
        (res) => {
          emit(input, first, { status: "resolved", via: "promise", result: res });
          return res;
        },
        (err: unknown) => {
          emit(input, first, { status: "rejected", via: "promise", error: err });
          throw err;
        },
      ) as T;
    }

    // Non-native thenable
    if (isThenable(value)) {
      const mode = input.plan.options.thenable;

      if (mode === "wrap") {
        let firstRun = true;
        const proxy = wrapThenable(value, () => {
          const run: Run = firstRun
            ? first
            : {
                t0: performance.now(),
                mem0: input.plan.memory ? heapUsed() : undefined,
              };
          firstRun = false;
          return (o: Outcome) =>
            emit(input, run, { status: o.status, via: "thenable", result: o.result, error: o.error });
        });
        if (proxy) return proxy as T;
        // fall through to `skip` when the proxy cannot be created
      } else if (mode === "observe") {
        try {
          value.then(
            (res) => emit(input, first, { status: "resolved", via: "thenable", result: res }),
            (err: unknown) => emit(input, first, { status: "rejected", via: "thenable", error: err }),
          );
        } catch (err) {
          reportInternal("observe", err);
        }
        return value;
      }

      emit(input, first, { status: "thenable", via: "thenable" });
      return value;
    }

    // Plain value
    emit(input, first, { status: "sync", via: "sync", result: value });
    return value;
  } catch (err) {
    reportInternal("settle", err);
    return value;
  }
}
