# Changelog

All notable changes to `@en32/debuggy` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
the project adheres to [Semantic Versioning](https://semver.org/).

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
