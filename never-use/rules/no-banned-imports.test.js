import { RuleTester } from 'oxlint/plugins-dev'
import { describe, it } from 'vitest'

import rule from './no-banned-imports.js'

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester({ languageOptions: { parserOptions: { lang: 'ts' } } })

const jest = (source) =>
  `\`${source}\` is Jest, and tests here run on Vitest. Fix: import { describe, it, expect, vi } from 'vitest'.`
const axios =
  "`axios` is replaced by the native fetch. Fix: call fetch(url, { method, headers, body, signal }) and parse the response's body with the endpoint's Zod schema."
const prisma = (source) =>
  `\`${source}\` is Prisma, and persistence here is Drizzle ORM. Fix: query through drizzle-orm with the postgres driver: db.select() / db.insert() / db.update(), or db.execute(sql\`…\`) for raw SQL.`
const temporal = (source) =>
  `\`${source}\` is replaced by Temporal. Fix: Temporal.ZonedDateTime for a moment with its time zone, Temporal.Instant for one without, Temporal.Duration for an amount of time.`
const cqrs =
  "`@nestjs/cqrs` is not used: a slice's command or query runs through its own handler. Fix: inject the slice's handler by its abstract-class token ({Action}HandlerAbstract) and call its execute()."

ruleTester.run('no-banned-imports', rule, {
  valid: [
    'import { describe, it, expect, vi } from "vitest";',
    'import { drizzle } from "drizzle-orm/postgres-js";',
    'import { Temporal } from "temporal-polyfill";',
    'import { Module } from "@nestjs/common";',
    // A name that only starts like a banned package's is another package
    'import { jestLike } from "jest-like";',
    'import { client } from "axios-mock-free";',
    'import { dates } from "@date-fns-like/core";',
  ],
  invalid: [
    { code: 'import { jest } from "@jest/globals";', errors: [{ message: jest('@jest/globals') }] },
    { code: 'import "jest";', errors: [{ message: jest('jest') }] },
    { code: 'import axios from "axios";', errors: [{ message: axios }] },
    { code: 'const axios = require("axios");', errors: [{ message: axios }] },
    { code: 'const { get } = await import("axios");', errors: [{ message: axios }] },
    {
      code: 'import { PrismaClient } from "@prisma/client";',
      errors: [{ message: prisma('@prisma/client') }],
    },
    { code: 'export { Prisma } from "prisma";', errors: [{ message: prisma('prisma') }] },
    { code: 'import moment from "moment";', errors: [{ message: temporal('moment') }] },
    {
      code: 'import { tz } from "moment-timezone";',
      errors: [{ message: temporal('moment-timezone') }],
    },
    { code: 'import { format } from "date-fns";', errors: [{ message: temporal('date-fns') }] },
    {
      code: 'import { format } from "date-fns/format";',
      errors: [{ message: temporal('date-fns/format') }],
    },
    {
      code: 'import { TZDate } from "@date-fns/tz";',
      errors: [{ message: temporal('@date-fns/tz') }],
    },
    { code: 'export * from "date-fns-tz";', errors: [{ message: temporal('date-fns-tz') }] },
    { code: 'import { CqrsModule } from "@nestjs/cqrs";', errors: [{ message: cqrs }] },
  ],
})
