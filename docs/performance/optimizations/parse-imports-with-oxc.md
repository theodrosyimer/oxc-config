# Parse the imports with oxc's parser

2026-12-22.

## Problem

Linting a few files took about a second, once per package, most of it before any file was read.
`eslint-plugin-import-x`, the JavaScript plugin that runs the import rules, reads a project's modules
with the parser its settings name. That was `@typescript-eslint/parser`, which loads TypeScript's whole
compiler, about 370 ms, at every run.

## Change

The presets' `import-x/parsers` setting names this package's own parser, `import-parser/index.js`, a
few lines over `oxc-parser`. `@typescript-eslint/parser` is no longer a dependency. Every rule stays.

## Method

oxlint 1.88 to 1.98 with `--type-aware --type-check --max-warnings=0` on two or three files, the two
parsers taking turns, 9 runs each, on a Mac with 10 processors at a load of 8 to 10. `oxc-parser`
0.163.0, `@typescript-eslint/parser` 8.76.0, `eslint-plugin-import-x` 4.19.0, Node 26.15.

## Measurements

| Project                          | Before, median (fastest) | After, median (fastest) |
| -------------------------------- | ------------------------ | ----------------------- |
| A package of a monorepo, 3 files | 1,113 ms (979)           | 717 ms (610)            |
| A command line, 3 files          | 918 ms (742)             | 526 ms (448)            |
| A library, 2 files               | 698 ms (639)             | 435 ms (380)            |

The findings, before and after:

| Linted                                                         | Before | After | Different |
| -------------------------------------------------------------- | ------ | ----- | --------- |
| The command line's source, and 22 files of planted mistakes    | 23     | 23    | none      |
| The library's source, and the same planted files               | 23     | 23    | none      |
| Four whole packages of the monorepo, every line oxlint printed | 80     | 80    | none      |

The first two rows count the import rules' findings.

Where a run's time went on the command line, before, medians of 5 to 9 runs on a busier machine: 918 ms
as set up, 391 ms without the import plugin, 279 ms without any JavaScript plugin. The type-aware rules
and the type check took 0.1 to 0.2 s of it.

## Ways refused

- **Dropping the import plugin.** The type check reports the same mistake for 6 of 9 planted in
  TypeScript, and none in JavaScript. It misses `no-duplicates`, `no-named-as-default` and
  `no-named-as-default-member`.
- **Loading only the 8 import rules in use**, in place of the whole plugin: 494 to 470 ms for
  `oxlint --fix` on one file, 443 to 417 ms for the check, medians of 13 runs, each pair overlapping.
  Too little for a plugin file to keep. The findings were the same.
- **oxlint's native import rules**: their resolver reads no `customConditions` (`base.js`).

## What keeps it

`base.test.js`: the parser the settings name loads no TypeScript compiler, and each wrong import is
still reported, in TypeScript and in JavaScript.
