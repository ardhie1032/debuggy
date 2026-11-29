/**
 * Type definitions for `@en32/debuggy`.
 *
 * This module contains no runtime code.
 */

// ---------------------------------------------------------------------------
// Basic unions
// ---------------------------------------------------------------------------

/** Final status of a debugged value. */
export type Status = "sync" | "resolved" | "rejected" | "thenable";

/** How source text (expression / variable) is read. */
export type SourceMode = boolean | "auto";

/** Policy for non-native thenables (Knex, Mongoose Query, Prisma, ...). */
export type ThenableMode = "skip" | "wrap" | "observe";

/** Output format of a log entry. */
export type OutputFormat = "pretty" | "compact" | "json";

/** Result renderer placeholders: `%t %j %J %o %O %s`. */
export type ResultCode = "t" | "j" | "J" | "o" | "O" | "s";

/**
 * Style codes used inside `<...>` markup, e.g. `<hy>Warning<0>`.
 *
 * - Attributes: `0` reset, `h` bold, `d` dim, `u` underline.
 * - Foreground (lowercase): `k` black, `r` red, `g` green, `y` yellow,
 *   `b` blue, `m` magenta, `c` cyan, `w` white.
 * - Background (uppercase): `K R G Y B M C W`, same colors as above.
 */
export type StyleCode =
  | "0" | "h" | "d" | "u"
  | "k" | "r" | "g" | "y" | "b" | "m" | "c" | "w"
  | "K" | "R" | "G" | "Y" | "B" | "M" | "C" | "W";

/** Meta placeholders: `%x %v %p %f %l %n %e %S %T %D %g %m %c %k`. */
export type MetaCode =
  | "x" | "v" | "p" | "f" | "l" | "n" | "e" | "S" | "T" | "D" | "g" | "m" | "c" | "k";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

/** Log file settings (`DebuggyOptions.file`). */
export interface LogFileOptions {
  /**
   * File path, relative to `process.cwd()` or absolute. Missing directories are
   * created. Placeholders, resolved for every entry:
   *
   * - `{date}`: the entry date (`YYYY-MM-DD`, local time).
   * - `{tag}`: the tag name, one file per tag. `[SQL][SLOW]` is written to both
   *   `SQL` and `SLOW` files, an entry without tag to `default`, and characters
   *   unsafe in file names become `_` (`HTTP:users` -> `HTTP_users`).
   */
  path: string;
  /** Append to an existing file. Default `true`. `false` truncates it once per process. */
  append?: boolean;
  /** Also write to stderr. Default `true`. */
  console?: boolean;
  /**
   * Prefix the first line of each entry with `YYYY-MM-DD hh:mm:ss` (local time).
   * Default `true`. Never applied to `json` lines, which carry `timestamp`.
   */
  stamp?: boolean;
}

/** Per-call / per-instance / global options. */
export interface DebuggyOptions {
  /**
   * Tags added to every label of an instance (`create()`) or of one call, so the
   * labels do not need `[TAG]` blocks. Separate several tags with a comma, `|` or a
   * space: `"HTTP|GET"`, `"API, V2"`, or pass an array. They go before the tags of
   * the label (duplicates are dropped) and count everywhere a label tag does: the
   * filter, the output prefix, `entry.tags` and the `{tag}` log file placeholder.
   *
   * Chained `create()` calls accumulate their tags. Not available in `configure()`.
   */
  tags?: string | readonly string[];
  /** Source reading mode. Default `"auto"` (lazy). */
  source?: SourceMode;
  /** Non-native thenable policy. Default `"skip"`. */
  thenable?: ThenableMode;
  /** Inspect depth used by `%o`. Default `2`. */
  depth?: number;
  /**
   * Maximum length in characters of each rendered result or error text, in the
   * built-in layouts, `json` lines (an oversized value becomes truncated text
   * and the line gets `resultTruncated` / `errorTruncated: true`) and the
   * ready-made templates. `0` disables the limit. Default `2000`. Not applied
   * to `%t` table rows and cells (`maxRows`) or to `logger` entries.
   */
  maxLength?: number;
  /** Maximum number of rows rendered by `%t`. Default `50`. */
  maxRows?: number;
  /** Output format. Default `"pretty"`. */
  format?: OutputFormat;
  /** Include a timestamp row in the default layout / entry. */
  timestamp?: boolean;
  /** Capture heap delta (enabled automatically when `%m` is used). */
  memory?: boolean;
  /** Show the result. Default `true`. */
  result?: boolean;
  /** Show the stack of rejected errors. */
  stack?: boolean;
  /** Mark entries slower than this many milliseconds as SLOW. */
  slowMs?: number;
  /** Receives every entry. When set, built-in output is suppressed. */
  logger?: (entry: DebuggyEntry) => void;
  /**
   * Mirrors the text output (without colors) to a file; a string is the path.
   * `false` disables a file inherited from `create()`, `configure()` or the
   * `DEBUGGY_FILE` environment variable. With `logger` and no template there is
   * no text output, so nothing is written to the file.
   */
  file?: string | false | LogFileOptions;
  /**
   * Default template of an instance or a call: a registered name or an inline
   * function. It ranks below the template argument and below labels with
   * placeholders, and above the global default (`debuggy.template.set`).
   * Unlike `template.set`, it never affects other instances.
   */
  template?: string | TemplateFn;
}

/** Options accepted by `debuggy.configure()`. */
export type GlobalOptions = Omit<DebuggyOptions, "tags">;

/** Options after all layers are merged. */
export interface ResolvedOptions {
  source: SourceMode;
  thenable: ThenableMode;
  depth: number;
  maxLength: number;
  maxRows: number;
  format: OutputFormat;
  timestamp: boolean;
  memory: boolean;
  result: boolean;
  stack: boolean;
  slowMs?: number;
  logger?: (entry: DebuggyEntry) => void;
  file?: string | false | LogFileOptions;
  template?: string | TemplateFn;
}

// ---------------------------------------------------------------------------
// Templates, context and entries
// ---------------------------------------------------------------------------

/** Context passed to custom templates. */
export interface TemplateContext {
  /** Original label. */
  label: string;
  tags: string[];
  /** Title with placeholders and style markup removed (always plain text). */
  title: string;
  /**
   * Title with its style markup applied. Contains ANSI escape codes only when
   * colors are enabled; otherwise it equals `title`.
   */
  styledTitle: string;
  /** `"src/services/user.ts:42:19"` */
  at?: string;
  file?: string;
  line?: number;
  column?: number;
  /** `"UserService.list"` or `"UserService.list › <anonymous>"`. */
  fn?: string;
  /** Name given by the innermost active `debuggy.scope()`, if any. */
  scope?: string;
  /** Lazy: reads the source file on first access (unless `source: false`). */
  expr?: string;
  /** Lazy: same as `expr`. */
  variable?: string;
  status: Status;
  durationMs: number;
  result?: unknown;
  error?: unknown;
  /**
   * `false` when the wrapper was called without a value: `debuggy(label)()`.
   * `debuggy(label)(undefined)` passes a value, so it is `true`.
   */
  hasResult: boolean;
  /** Same as `%k` (lazy). */
  type?: string;
  /** Same as `%c` (lazy). */
  count?: number;
  /** Only set when memory capture is active. */
  memoryDeltaBytes?: number;
  timestamp: string;
  options: Readonly<ResolvedOptions>;

  /** Built-in renderers. */
  fmt: {
    table(value: unknown): string;
    json(value: unknown, pretty?: boolean): string;
    inspect(value: unknown, depth?: number | null): string;
    /** Escapes `<` so dynamic text is not read as style markup by `style()`. */
    escapeStyle(text: string): string;
  };

  /**
   * Applies style markup (`"<hy>Warning<0>"`) to `markup`. The markup is removed
   * when colors are disabled. `write()` never parses markup; call this explicitly.
   */
  style(markup: string): string;

  /** Writes to the debuggy output stream (stderr) with a consistent tag prefix. */
  write(...lines: string[]): void;
}

/** A template function. */
export type TemplateFn = (ctx: TemplateContext) => void;

/** Structured entry given to `logger` and used by the `json` format. */
export interface DebuggyEntry {
  label: string;
  tags: string[];
  title: string;
  /** Lazy getter, depends on the `source` mode. */
  expression?: string;
  /** Lazy getter, depends on the `source` mode. */
  variable?: string;
  file?: string;
  line?: number;
  column?: number;
  function?: string;
  /** Name given by the innermost active `debuggy.scope()`, if any. */
  scope?: string;
  status: Status;
  durationMs: number;
  result?: unknown;
  resultType?: string;
  resultCount?: number;
  error?: unknown;
  timestamp?: string;
  memoryDeltaBytes?: number;
}

/** Template registry API. */
export interface TemplateApi {
  add(name: string, fn: TemplateFn): void;
  set(name: string): void;
  clear(): void;
  remove(name: string): void;
  has(name: string): boolean;
}

// ---------------------------------------------------------------------------
// Compile-time tag validation (optional)
// ---------------------------------------------------------------------------

/**
 * Global tag registry. Augment it to get compile-time validation:
 *
 * ```ts
 * declare module "@en32/debuggy" {
 *   interface TagRegistry { SQL: true; POST: true }
 * }
 * ```
 */
export interface TagRegistry {}

/** Global config. Augment with `requireTag: true` to require tagged labels. */
export interface DebuggyConfig {}

export type RegisteredTag = [keyof TagRegistry] extends [never]
  ? string
  : Extract<keyof TagRegistry, string>;

export type RequireTagDefault = DebuggyConfig extends { requireTag: true } ? true : false;

/** Validates the leading `[TAG]` blocks of a literal label. */
export type ValidateLabel<
  L extends string,
  T extends string,
  Req extends boolean,
  Orig extends string = L,
> = string extends L
  ? Orig
  : L extends `[${infer Tag}]${infer Rest}`
    ? Tag extends T
      ? Rest extends `[${string}`
        ? ValidateLabel<Rest, T, Req, Orig>
        : Orig
      : never
    : Req extends true
      ? never
      : Orig;

export type TagPattern<T extends string> =
  | T
  | `-${T}`
  | "*"
  | `${string}*`
  | `-${string}*`;

type NormalizeSeparators<S extends string> = S extends `${infer A}|${infer B}`
  ? NormalizeSeparators<`${A},${B}`>
  : S extends `${infer A} ${infer B}`
    ? NormalizeSeparators<`${A},${B}`>
    : S;

type SplitList<S extends string> = S extends `${infer H},${infer R}`
  ? H extends ""
    ? SplitList<R>
    : [H, ...SplitList<R>]
  : S extends ""
    ? []
    : [S];

/** Splits `"A|B, C"` into `["A", "B", "C"]` (comma, `|` and space separate). */
export type SplitTags<S extends string> = SplitList<NormalizeSeparators<S>>;

/** Validates a filter string such as `"SQL, -POST"` or `"SQL|HTTP:*"`. */
export type ValidateList<
  S extends string,
  T extends string,
  Orig extends string = S,
> = string extends S ? Orig : SplitTags<S>[number] extends TagPattern<T> ? Orig : never;

/** Validates the value of the `tags` option: every tag must be a known tag. */
export type ValidateTagList<
  S extends string,
  T extends string,
  Orig extends string = S,
> = string extends S ? Orig : SplitTags<S>[number] extends T ? Orig : never;

/**
 * Function returned by `debuggy(label)`. With a value it logs and returns that
 * value; without one (`debuggy(label)()`) it logs the label only.
 */
export interface Passthrough {
  (): void;
  <V>(value: V): V;
}

export interface EnableFn<T extends string> {
  <S extends string>(tags?: (S & ValidateList<S, T>) | readonly TagPattern<T>[]): void;
  add<S extends string>(tags: (S & ValidateList<S, T>) | readonly TagPattern<T>[]): void;
}

/** The public `debuggy` function type. */
export interface TypedDebuggy<
  T extends string = RegisteredTag,
  Req extends boolean = RequireTagDefault,
> {
  <L extends string>(label: L & ValidateLabel<L, T, Req>, options?: DebuggyOptions): Passthrough;
  <L extends string>(
    label: L & ValidateLabel<L, T, Req>,
    template: string | TemplateFn,
    options?: DebuggyOptions,
  ): Passthrough;

  enable: EnableFn<T>;
  disable(): void;
  reset(): void;
  enabled(tag: T): boolean;
  template: TemplateApi;
  configure(options: Partial<GlobalOptions>): void;
  /**
   * Runs `fn` inside a named scope that follows async continuations
   * (`AsyncLocalStorage`). Entries created inside report the name as `scope`
   * and `%n`. In production it just calls `fn`.
   */
  scope<R>(name: string, fn: () => R): R;
  /**
   * Returns a new function with its own defaults. With `tags`, the labels need no
   * `[TAG]` blocks any more, so the returned function does not require them.
   */
  create<T2 extends string = T, R2 extends boolean = Req, S extends string = string>(
    defaults?: Omit<DebuggyOptions, "tags"> & {
      tags?: (S & ValidateTagList<S, T2>) | readonly (S & ValidateTagList<S, T2>)[];
    },
  ): TypedDebuggy<T2, string extends S ? R2 : false>;
}

// ---------------------------------------------------------------------------
// Internal structures (exported for sibling modules; not part of the public API)
// ---------------------------------------------------------------------------

/** @internal */
export type Token =
  | { kind: "text"; text: string }
  | { kind: "style"; codes: StyleCode[] }
  | { kind: "result"; code: ResultCode }
  | { kind: "meta"; code: MetaCode };

/** @internal Parsed label, cached per label string. */
export interface ParsedLabel {
  label: string;
  tags: string[];
  /** Set on copies that carry extra tags: key of the filter decision cache. */
  cacheKey?: string;
  /** Title with placeholders and style markup removed; `%%` and `<<` collapsed. */
  title: string;
  tokens: Token[];
  /** Result renderers in order of appearance. */
  results: ResultCode[];
  hasMeta: boolean;
  /** Result or meta placeholders only; style markup never counts. */
  hasPlaceholders: boolean;
  /** The label contains style markup. */
  hasStyle: boolean;
  needsMemory: boolean;
  /** The label contains `%q`: the entry is kept out of the log file. */
  noFile: boolean;
}

/** @internal Call site information captured at `debuggy(label)` time. */
export interface CallSite {
  /** Display path (relative to cwd when possible). */
  file?: string;
  /** Absolute path, used to read sources. */
  absFile?: string;
  line?: number;
  column?: number;
  fn?: string;
  at?: string;
}

/** @internal How a label will be rendered. */
export interface Plan {
  parsed: ParsedLabel;
  options: ResolvedOptions;
  template?: TemplateFn;
  layout: "template" | "custom" | "default";
  memory: boolean;
}

/** @internal Lazily extracted source information. */
export interface SourceInfo {
  expression?: string;
  variable?: string;
}

/** @internal Raw data of one log entry. */
export interface EntryData {
  plan: Plan;
  site?: CallSite;
  scope?: string;
  status: Status;
  via: "sync" | "promise" | "thenable";
  /** `false` for the label-only call `debuggy(label)()`. */
  hasValue: boolean;
  durationMs: number;
  result?: unknown;
  error?: unknown;
  memoryDeltaBytes?: number;
  timestamp: string;
  source?: SourceInfo;
}
