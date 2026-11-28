/**
 * `wrap` mode for non-native thenables (design 10.1).
 *
 * Lazy thenables (Knex, Mongoose Query, Prisma) execute on every `.then()`.
 * Instead of calling `.then` ourselves, we return a Proxy whose `then`,
 * `catch` and `finally` forward the consumer's call to the target exactly once
 * and log each execution.
 */

import { ENABLED } from "./runtime.ts";

/** Outcome of one thenable execution. */
export interface Outcome {
  status: "resolved" | "rejected";
  result?: unknown;
  error?: unknown;
}

/** Called at the start of each execution; returns the reporter for that run. */
export type BeginRun = () => (outcome: Outcome) => void;

type AnyFn = (...args: unknown[]) => unknown;

/** Proxy invariants forbid replacing a non-configurable, non-writable own property. */
function canIntercept(target: object, prop: string): boolean {
  const desc = Object.getOwnPropertyDescriptor(target, prop);
  if (!desc) return true;
  return desc.configurable === true || desc.writable === true;
}

/**
 * Wraps `target` in an instrumenting Proxy.
 *
 * @returns The proxy, or `undefined` when wrapping is impossible (frozen
 *          target, Proxy construction failure). Callers then fall back to `skip`.
 */
export function wrapThenable<T extends PromiseLike<unknown>>(
  target: T,
  begin: BeginRun,
): T | undefined {
  if (!ENABLED) return undefined;
  try {
    if (
      !canIntercept(target, "then") ||
      !canIntercept(target, "catch") ||
      !canIntercept(target, "finally")
    ) {
      return undefined;
    }

    // Every consumer then() is forwarded exactly once to target.then.
    // A new Promise is used (instead of chaining on the value returned by
    // target.then) so that spec-minimal thenables whose `then` returns nothing
    // also work. Rejections not handled by the consumer stay unhandled.
    const run = (onFulfilled?: unknown, onRejected?: unknown): Promise<unknown> => {
      const report = begin();
      return new Promise<unknown>((resolve, reject) => {
        target.then(
          (res) => {
            report({ status: "resolved", result: res });
            resolve(res);
          },
          (err: unknown) => {
            report({ status: "rejected", error: err });
            reject(err);
          },
        );
      }).then(onFulfilled as never, onRejected as never);
    };

    const proxy: T = new Proxy(target, {
      get(obj, prop) {
        if (prop === "then") return run;
        if (prop === "catch") {
          return (onRejected?: unknown) => run(undefined, onRejected);
        }
        if (prop === "finally") {
          return (onFinally?: AnyFn) =>
            run(
              (v: unknown) => Promise.resolve(onFinally?.()).then(() => v),
              (e: unknown) =>
                Promise.resolve(onFinally?.()).then(() => {
                  throw e;
                }),
            );
        }

        // receiver = target so getters and private fields keep working
        const value = Reflect.get(obj, prop, obj) as unknown;
        if (typeof value !== "function" || prop === "constructor") return value;
        return (...args: unknown[]): unknown => {
          const out = (value as AnyFn).apply(obj, args);
          return out === obj ? proxy : out; // chaining keeps instrumentation
        };
      },
    });
    return proxy;
  } catch {
    return undefined;
  }
}
