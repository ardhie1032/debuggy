/**
 * Instances with their own default template, and label-only calls.
 *
 * In your own project:
 *
 *   import { debuggy } from "@en32/debuggy";
 *   import { Label } from "@en32/debuggy/templates";
 *
 * Run:
 *   DEBUGGY='*' bun examples/09-instances-and-label-only.ts
 */

import { debuggy } from "../src/index.ts";
import { Label } from "../src/templates/index.ts";

type DebugTag = "APP" | "SQL";

// Built-in layout.
const dbg = debuggy.create<DebugTag, true>();

// Own default template. `dbg` is not affected.
const idbg = debuggy.create<DebugTag, true>({ template: Label });

// An inline template works too; check `hasResult` before printing the value.
const custom = debuggy.create<DebugTag, true>({
  template: (ctx) =>
    ctx.write(
      ctx.hasResult
        ? `${ctx.styledTitle} -> ${ctx.fmt.json(ctx.result, false)}`
        : ctx.styledTitle,
    ),
});

// Label only: no value, no status, no time.
dbg("[APP] label only, built-in layout")();
idbg("[APP] label only, Label template")();
custom("[APP] label only, inline template")();

// With a value everything works as before.
dbg("[SQL] value, built-in layout")({ id: 1 });
custom("[SQL] value, inline template")({ id: 1 });

// An explicit `undefined` is a value, not a label-only call.
dbg("[APP] explicit undefined")(undefined);

// A label with placeholders wins over the instance template.
idbg("[SQL] placeholders win %j")({ id: 2 });
