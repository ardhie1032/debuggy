/**
 * `@en32/debuggy/templates`: ready-made templates.
 *
 * ```ts
 * import { debuggy } from "@en32/debuggy";
 * import { Table } from "@en32/debuggy/templates";
 *
 * await debuggy("[SQL] users", Table)(db.users.findAll());
 * ```
 *
 * Register them by name with `debuggy.template.add(name, template)`; the
 * `templates` record below is meant for that.
 */

import type { TemplateFn } from "../types.ts";
import { Banner } from "./banner.ts";
import { Classic } from "./classic.ts";
import { ErrorsOnly } from "./errors-only.ts";
import { Expression } from "./expression.ts";
import { Hash } from "./hash.ts";
import { Danger, Warning, highlight } from "./highlight.ts";
import { Json } from "./json.ts";
import { Label } from "./label.ts";
import { Debug, Info, level } from "./level.ts";
import { Location } from "./location.ts";
import { Minimal } from "./minimal.ts";
import { Table } from "./table.ts";
import { Timing } from "./timing.ts";

export { compose } from "./compose.ts";
export {
  Banner,
  Classic,
  Danger,
  Debug,
  ErrorsOnly,
  Expression,
  Hash,
  Info,
  Json,
  Label,
  Location,
  Minimal,
  Table,
  Timing,
  Warning,
  highlight,
  level,
};

/** Every ready-made template under a lower-case registration name. */
export const templates: Readonly<Record<string, TemplateFn>> = {
  minimal: Minimal,
  timing: Timing,
  table: Table,
  json: Json,
  label: Label,
  location: Location,
  expression: Expression,
  errorsOnly: ErrorsOnly,
  classic: Classic,
  hash: Hash,
  banner: Banner,
  warning: Warning,
  danger: Danger,
  debug: Debug,
  info: Info,
};
