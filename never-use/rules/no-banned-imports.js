/**
 * Reports an import of a package the owner never uses, each message naming its replacement: the
 * global CLAUDE.md's "Never Use" list (Jest, Axios, Prisma, Moment.js, date-fns, `@nestjs/cqrs`)
 * and its Tech Stack (Vitest, native fetch, Drizzle, Temporal). NativeWind, on the same list, is
 * the React Native preset's `react-native/no-banned-imports`, so it is never reported twice; `Date`,
 * a global, is the base preset's `no-restricted-globals`. A plugin rule instead of
 * `no-restricted-imports`, whose custom message Oxlint prints only as a separate `help:` line.
 *
 * A package used only through its command line or a config file (the `jest` binary, Prisma's CLI)
 * has no import to refuse, and stays uncovered.
 */
import { defineRule } from '@oxlint/plugins'

const jest = (source) =>
  `\`${source}\` is Jest, and tests here run on Vitest. Fix: import { describe, it, expect, vi } from 'vitest'.`

const axios = () =>
  "`axios` is replaced by the native fetch. Fix: call fetch(url, { method, headers, body, signal }) and parse the response's body with the endpoint's Zod schema."

const prisma = (source) =>
  `\`${source}\` is Prisma, and persistence here is Drizzle ORM. Fix: query through drizzle-orm with the postgres driver: db.select() / db.insert() / db.update(), or db.execute(sql\`…\`) for raw SQL.`

const temporal = (source) =>
  `\`${source}\` is replaced by Temporal. Fix: Temporal.ZonedDateTime for a moment with its time zone, Temporal.Instant for one without, Temporal.Duration for an amount of time.`

const cqrs = () =>
  "`@nestjs/cqrs` is not used: a slice's command or query runs through its own handler. Fix: inject the slice's handler by its abstract-class token ({Action}HandlerAbstract) and call its execute()."

/** Each banned package by name, with the message its import gets. */
const MESSAGE_BY_PACKAGE = new Map([
  ['jest', jest],
  ['axios', axios],
  ['prisma', prisma],
  ['@prisma/client', prisma],
  ['moment', temporal],
  ['moment-timezone', temporal],
  ['date-fns', temporal],
  ['date-fns-tz', temporal],
  ['@nestjs/cqrs', cqrs],
])

/** Each banned scope, every package in it banned, with the message its import gets. */
const MESSAGE_BY_SCOPE = new Map([
  ['@jest', jest],
  ['@date-fns', temporal],
])

/** The package a module specifier names: its scope and name, the subpath left out. */
const getPackageName = (source) => {
  const segments = source.split('/')

  return source.startsWith('@') ? segments.slice(0, 2).join('/') : segments[0]
}

/** The message for an import of `source`, none when its package is not banned. */
const getMessage = (source) => {
  const name = getPackageName(source)
  const message =
    MESSAGE_BY_PACKAGE.get(name) ??
    MESSAGE_BY_SCOPE.get(name.startsWith('@') ? name.split('/')[0] : '')

  return message?.(source)
}

export default defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'Disallow the packages the owner never uses, naming their replacement' },
    schema: [],
  },
  createOnce(context) {
    /** Reports the string literal naming a module when its package is banned. */
    const check = (literal) => {
      if (literal?.type !== 'Literal' || typeof literal.value !== 'string') return
      const message = getMessage(literal.value)

      if (message) context.report({ node: literal, message })
    }

    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      CallExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'require') return

        check(node.arguments[0])
      },
    }
  },
})
