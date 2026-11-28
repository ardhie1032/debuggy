/**
 * `@en32/debuggy/global`: registers `debuggy` on `globalThis`.
 *
 * Import it once in your entry file (for example `index.ts`); every other file
 * can then call `debuggy(...)` without importing it:
 *
 * ```ts
 * // index.ts
 * import "@en32/debuggy/global";
 * ```
 *
 * This module also declares the global type, so no extra `.d.ts` file is needed.
 * Because it must run for its side effect, it is listed in `sideEffects` of
 * `package.json` and must be imported before any module that uses `debuggy` at
 * top level.
 */

import { debuggy as instance } from "./debuggy.ts";

declare global {
  // `var` is required: only `var` declarations become properties of `globalThis`.
  // eslint-disable-next-line no-var
  var debuggy: typeof instance;
}

globalThis.debuggy = instance;
