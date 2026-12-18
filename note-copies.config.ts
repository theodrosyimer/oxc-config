// note-copies.config.ts
//
// The notes of the owner's vault this repository copies one way, for @thyi/note-copies: the React
// hooks policy page, the note's body without its frontmatter (convertToRepositoryPage).
// `pnpm vault-copies:sync` writes it; `pnpm vault-copies:check` refuses a copy that differs from
// its note, on the owner's machine (CI has no vault). The copy is also in oxfmt.config.ts's
// ignorePatterns, since it keeps its note's bytes, and policy-page.test.js holds the rules'
// messages equal to it in CI.

import { convertToRepositoryPage, defineNoteCopies } from '@thyi/note-copies'

export default defineNoteCopies({
  syncCommand: 'pnpm vault-copies:sync',
  copies: [
    {
      note: 'programming/20261218145407-react-hooks-policy.md',
      copy: 'docs/rules/react-hooks-policy.md',
      converter: convertToRepositoryPage,
    },
  ],
})
