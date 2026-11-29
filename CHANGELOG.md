# Changelog

All notable changes to `@en32/debuggy` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
the project adheres to [Semantic Versioning](https://semver.org/).

## [3.2.0]

### Added

- `file` option (`DebuggyOptions`, `LogFileOptions`): mirrors the text output to a
  log file, without colors. A string is the path; the object form adds `append`
  (default `true`), `console` (default `true`, also write to stderr) and `stamp`
  (default `true`, prefix the first line of each entry with `YYYY-MM-DD hh:mm:ss`).
  `{date}` in the path becomes `YYYY-MM-DD`. `file: false` disables an inherited file.
  Works with the built-in layouts and with templates (`ctx.write()`); `json` lines
  get no prefix. Writes are synchronous, directories are created, a failing file
  produces one warning and entries keep going to stderr. No-op in production.
- `DEBUGGY_FILE` environment variable: default log file path.
- `%D` meta placeholder: local date and time as `YYYY-MM-DD hh:mm:ss`. `%T` is
  unchanged (ISO, UTC).
- `LogFileOptions` type export.
- Example `examples/10-log-file.ts`.
- `{tag}` in the `file` path: one log file per tag. `[SQL][SLOW]` is written to
  `SQL` and `SLOW` files (stderr only once), an entry without tag to `default`, and
  characters that are unsafe in file names become `_` (`HTTP:users` is
  `HTTP_users`). It combines with `{date}` in any order (`logs/{tag}-{date}.log`,
  `logs/{date}/{tag}.log`). Without `{tag}` nothing changes.
- `tags` option (`DebuggyOptions`) for `create()` and single calls: adds tags to
  every label so labels need no `[TAG]` blocks (`debuggy.create({ tags: "SQL" })`).
  Several tags are separated by a comma, `|` or a space, or passed as an array.
  Effective tags are the instance tags, the call tags and the label tags, without
  duplicates; they feed the filter, the output prefix, `entry.tags` / `ctx.tags`
  and `{tag}`. Chained `create()` calls accumulate tags. Not available in
  `configure()`. `create({ tags })` returns a function that does not require tags
  in its labels, and with union tags every value is type-checked.
- `%q` label marker: the entry is not written to the log file. The terminal,
  `logger` and templates are unaffected, it never counts as a placeholder, and
  `%%q` is a literal `%q`.
- `ValidateTagList` and `SplitTags` type exports.
- Example `examples/11-log-per-tag.ts`.

### Changed

- `maxLength` now limits every rendered result or error text:
  - `format: "json"` lines: a `result` or `error` whose JSON is longer than
    `maxLength` becomes truncated text and the line gets `resultTruncated` or
    `errorTruncated: true` (the line stays valid JSON). `resultType` and
    `resultCount` still describe the original value.
  - `compact` layout: error messages are truncated.
  - Ready-made templates: string results (`Classic`, `Hash`, `Warning`, `Danger`,
    `Debug`, `Info`) and error text, including stacks with `stack: true`
    (`ErrorsOnly`, `Classic` family), are truncated.
  - Set `maxLength: 0` to disable the limit. `%t` rows and cells and `logger`
    entries are unchanged.
- `debuggy.enable()` and `enable.add()` also accept `|` as a separator
  (`"SQL|HTTP"`), and their literal type validation (`ValidateList`) splits on
  commas, `|` and spaces. `GlobalOptions` no longer includes `tags`.

## [3.1.0]

### Added

- `template` option (`DebuggyOptions`): a registered template name or an inline
  function that acts as the default template of one instance or call. Use it
  with `create({ template })` so instances no longer share one default template.
  Precedence: template argument, placeholders in the label, `options.template`
  (per call > `create()` > `configure()`), global default (`template.set`),
  built-in layout.
- Label-only calls: `debuggy(label)()` logs the label, call site and scope
  without a value. `debuggy(label)(undefined)` still counts as a value.
  - `Passthrough` gains the overload `(): void`.
  - `TemplateContext.hasResult` is `false` for label-only entries.
  - `pretty` and `compact` layouts omit `status`, `time` and `result`; `json`
    omits `result`, `resultType` and `resultCount`; `logger` entries omit
    `result`, `resultType` and `resultCount`.
  - Result placeholders (`%t %j %J %o %O %s`) render as empty text; `%c` and
    `%k` render as `-`.
  - The ready-made templates `Minimal`, `Table`, `Json`, `Location`,
    `Expression`, `Classic`, `Hash`, `Warning`, `Danger`, `Debug` and `Info`
    skip the value (and the duration) for label-only entries.
- `Label` template (also registered as `label`): title and call site on one line.
- Example `examples/09-instances-and-label-only.ts`.

### Changed

- `debuggy(label)()` called without a value no longer prints `status`, `time`
  and `result : undefined` in the default layouts.

## [3.0.2]

### Added

- `@en32/debuggy/global` entry (`src/global.ts`): registers `debuggy` on
  `globalThis` and declares its global type, so it can be imported once in the
  main file and used everywhere without per-file imports or a custom `.d.ts`.
- README and API documentation for global usage.

### Changed

- `package.json`: `sideEffects` is now `["./src/global.ts"]` (was `false`) so
  bundlers do not drop the global registration. All other modules stay
  side-effect free in practice.
- `package.json`: new `exports` entry `./global`.
