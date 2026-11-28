/**
 * Value inspection helpers: `%k` (type label) and `%c` (element count).
 */

import { ENABLED } from "./runtime.ts";

function isTypedArray(value: unknown): value is ArrayLike<unknown> & { constructor: { name: string } } {
  return ArrayBuffer.isView(value) && !(value instanceof DataView);
}

function constructorName(value: object): string | undefined {
  const proto = Object.getPrototypeOf(value) as { constructor?: { name?: string } } | null;
  if (proto === null) return undefined;
  return proto.constructor?.name || undefined;
}

/** Type label of a value, e.g. `Array(3)`, `Map(2)`, `Object`, `User`, `string`. */
export function typeOf(value: unknown): string {
  if (!ENABLED) return "-";
  if (value === null) return "null";
  if (value === undefined) return "undefined";

  switch (typeof value) {
    case "string":
      return "string";
    case "function":
      return "Function";
    case "object":
      break;
    default:
      return typeof value;
  }

  const obj = value as object;
  if (Array.isArray(obj)) return `Array(${obj.length})`;
  if (obj instanceof Map) return `Map(${obj.size})`;
  if (obj instanceof Set) return `Set(${obj.size})`;
  if (isTypedArray(obj)) return `${obj.constructor.name}(${obj.length})`;
  if (obj instanceof Error) return obj.name || "Error";

  const name = constructorName(obj);
  if (name === undefined || name === "Object") return "Object";
  return name;
}

/** Element count of a value, or `undefined` when the value has no count. */
export function countOf(value: unknown): number | undefined {
  if (!ENABLED) return undefined;
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string") return value.length;
  if (typeof value !== "object") return undefined;

  const obj = value as object;
  if (Array.isArray(obj)) return obj.length;
  if (obj instanceof Map || obj instanceof Set) return obj.size;
  if (isTypedArray(obj)) return obj.length;
  if (obj instanceof Error) return undefined;
  return Object.keys(obj).length;
}
