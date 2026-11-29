/**
 * Non-native thenables (query builders such as Knex, Mongoose Query, Prisma).
 *
 * Lazy thenables run their work on every `.then()`. The `thenable` option decides
 * how debuggy deals with them:
 *   skip    (default) log "thenable (not observed)" and return the same object
 *   wrap    return a Proxy that logs each execution exactly once per `.then()`
 *   observe call `.then()` once to log, and return the same object
 *
 * Run:
 *   DEBUGGY='*' bun examples/03-thenables.ts
 */

import { debuggy } from "../src/index.ts";
import { log } from "./_log.ts";

class LazyQuery implements PromiseLike<string[]> {
  executions = 0;

  where(_clause: string): this {
    return this; // chaining returns the same object
  }

  then<R1 = string[], R2 = never>(
    onFulfilled?: ((value: string[]) => R1 | PromiseLike<R1>) | null,
    onRejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): PromiseLike<R1 | R2> {
    this.executions++; // the query runs on every then()
    return Promise.resolve(["alice", "bob"]).then(onFulfilled, onRejected);
  }
}

// skip: nothing is executed by debuggy, only reported.
const skipped = new LazyQuery();
debuggy("[SQL] skip")(skipped);
log("skip executions:", skipped.executions); // 0

// wrap: the consumer's await triggers the single execution that gets logged.
const wrapped = new LazyQuery();
const rows = await debuggy("[SQL] wrap %t", { thenable: "wrap" })(wrapped.where("id > 1"));
log("wrap rows:", rows, "executions:", wrapped.executions); // 1

// observe: debuggy runs the query once; awaiting it again runs it a second time.
const observed = new LazyQuery();
debuggy("[SQL] observe", { thenable: "observe" })(observed);
log("observe executions after logging:", observed.executions); // 1
await observed; // your own await executes it again
log("observe executions after your await:", observed.executions); // 2
