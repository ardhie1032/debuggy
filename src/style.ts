/**
 * Style markup: `<hy>Warning<0>` becomes ANSI SGR sequences.
 *
 * Syntax (inside the title part of a label, or in `ctx.style()`):
 *
 * - `<` + one or more style letters + `>`: `<hy>`, `<r>`, `<0>`.
 * - `<<` is a literal `<` (like `%%`).
 * - Anything else that starts with `<` is plain text (`Array<string>`).
 *
 * Styles stay active until `<0>` or the end of the text; an automatic reset is
 * appended so a style never leaks into the following output. When colors are
 * disabled (no TTY, `NO_COLOR`) the markup is removed and no escape codes are
 * written.
 */

import { ENABLED, colorEnabled } from "./runtime.ts";
import type { ParsedLabel, StyleCode } from "./types.ts";

/** ANSI reset sequence. */
export const RESET = "\x1b[0m";

/** SGR parameter of every style code (single source of truth for the syntax). */
const SGR: Readonly<Record<StyleCode, number>> = {
  // Reset and attributes
  "0": 0, // reset
  h: 1, // bold ("highlight")
  d: 2, // dim
  u: 4, // underline

  // Foreground
  k: 30, // black
  r: 31, // red
  g: 32, // green
  y: 33, // yellow
  b: 34, // blue
  m: 35, // magenta
  c: 36, // cyan
  w: 37, // white

  // Background
  K: 40, // black
  R: 41, // red
  G: 42, // green
  Y: 43, // yellow
  B: 44, // blue
  M: 45, // magenta
  C: 46, // cyan
  W: 47, // white
};

/** Sticky matcher built from the table above: `<hy>`, `<0>`, ... */
const STYLE_RE = new RegExp(`<([${Object.keys(SGR).join("")}]+)>`, "y");

/** A style tag found in a string. */
export interface StyleMatch {
  codes: StyleCode[];
  /** Length of the whole tag, including `<` and `>`. */
  length: number;
}

/** Matches a style tag that starts exactly at `index`. */
export function matchStyle(src: string, index: number): StyleMatch | undefined {
  if (!ENABLED) return undefined;
  STYLE_RE.lastIndex = index;
  const m = STYLE_RE.exec(src);
  if (!m) return undefined;
  return { codes: [...m[1]!] as StyleCode[], length: m[0].length };
}

/** Whether a style tag leaves a style active (its last code is not a reset). */
export function leavesOpen(codes: readonly StyleCode[]): boolean {
  return codes[codes.length - 1] !== "0";
}

/** ANSI sequence for `codes`, or `""` when colors are disabled. */
export function styleSequence(codes: readonly StyleCode[]): string {
  if (!ENABLED || !colorEnabled()) return "";
  return `\x1b[${codes.map((c) => SGR[c]).join(";")}m`;
}

/** Title of a parsed label with its style markup applied (plain when colors are off). */
export function styledTitle(parsed: ParsedLabel): string {
  if (!ENABLED) return "";
  if (!parsed.title || !parsed.hasStyle || !colorEnabled()) return parsed.title;

  let out = "";
  let open = false;
  for (const tok of parsed.tokens) {
    if (tok.kind === "text") out += tok.text;
    else if (tok.kind === "style") {
      out += styleSequence(tok.codes);
      open = leavesOpen(tok.codes);
    }
  }
  // Escape sequences contain no whitespace, so collapsing is safe here.
  const text = out.replace(/\s+/g, " ").trim();
  return open ? text + RESET : text;
}

/**
 * Applies style markup to arbitrary text (`ctx.style()`).
 * Markup is removed when colors are disabled.
 */
export function applyStyle(markup: string): string {
  if (!ENABLED) return "";
  const text = String(markup);
  const colors = colorEnabled();
  let out = "";
  let open = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === "<") {
      if (text[i + 1] === "<") {
        out += "<";
        i++;
        continue;
      }
      const m = matchStyle(text, i);
      if (m) {
        if (colors) {
          out += styleSequence(m.codes);
          open = leavesOpen(m.codes);
        }
        i += m.length - 1;
        continue;
      }
    }
    out += ch;
  }
  return open ? out + RESET : out;
}

/** Escapes `<` so that dynamic text is never read as style markup. */
export function escapeStyle(text: string): string {
  if (!ENABLED) return "";
  return String(text).replace(/</g, "<<");
}
