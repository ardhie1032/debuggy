/**
 * Output helper shared by the examples.
 *
 * `log` prints like `console.log` only while debuggy is active (same rules as the
 * library: `NODE_ENV=production` wins, otherwise a non-empty `DEBUGGY` or
 * `NODE_ENV=development` enables it). Otherwise it is silent, so without
 * `DEBUGGY` an example prints nothing at all.
 */

const env = typeof process !== "undefined" ? process.env : {};

const active =
  env.NODE_ENV !== "production" && (Boolean(env.DEBUGGY) || env.NODE_ENV === "development");

export const log: (...args: unknown[]) => void = active ? console.log.bind(console) : () => {};
