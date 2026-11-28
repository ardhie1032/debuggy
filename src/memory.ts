/**
 * Heap snapshot helper and byte-delta formatting (`%m`).
 */

import { ENABLED } from "./runtime.ts";

/** Current `heapUsed` in bytes, or `undefined` when unsupported. */
export function heapUsed(): number | undefined {
  if (!ENABLED) return undefined;
  try {
    if (typeof process === "undefined" || typeof process.memoryUsage !== "function") {
      return undefined;
    }
    return process.memoryUsage().heapUsed;
  } catch {
    return undefined;
  }
}

/** Formats a signed byte delta, e.g. `+1.2MB`. Returns `-` when unknown. */
export function formatBytes(delta: number | undefined): string {
  if (!ENABLED) return "-";
  if (delta === undefined || !Number.isFinite(delta)) return "-";

  const sign = delta < 0 ? "-" : "+";
  const abs = Math.abs(delta);
  const units = ["B", "KB", "MB", "GB"];
  let value = abs;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const text = unit === 0 ? String(Math.round(value)) : value.toFixed(1);
  return `${sign}${text}${units[unit]}`;
}
