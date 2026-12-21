/**
 * A top-level key's list in a JSONC text, a tsconfig.json's `include` or `exclude`: its entries,
 * and the list with entries added, every other character of the text kept, comments included.
 * The text is read token by token, a string or a comment skipped whole, so a `]` inside one
 * (`// the command line [and its tests]`) is no list's end: a pattern read up to the first `]`
 * wrote the entries into the comment. The same tokens read a whole JSONC text's value.
 */

type Token = { kind: 'string' | 'punctuation' | 'other'; text: string; start: number; end: number }

const PUNCTUATION = new Set(['{', '}', '[', ']', ':', ','])
const WHITESPACE = /\s/

/** Where the trivia (whitespace, a `//` or a block comment) starting at `index` ends. */
const skipTrivia = (text: string, index: number): number => {
  if (WHITESPACE.test(text[index] ?? '')) return index + 1

  if (text.startsWith('//', index)) {
    const end = text.indexOf('\n', index)

    return end === -1 ? text.length : end + 1
  }

  if (text.startsWith('/*', index)) {
    const end = text.indexOf('*/', index + 2)

    return end === -1 ? text.length : end + 2
  }

  return index
}

/** Where the string starting at `index` (its opening quote) ends, past its closing quote. */
const skipString = (text: string, index: number): number => {
  let cursor = index + 1

  while (cursor < text.length && text[cursor] !== '"') cursor += text[cursor] === '\\' ? 2 : 1

  return cursor + 1
}

/** The text's tokens, trivia left out. */
const tokenize = (text: string): Array<Token> => {
  const tokens: Array<Token> = []
  let index = 0

  while (index < text.length) {
    const afterTrivia = skipTrivia(text, index)

    if (afterTrivia !== index) {
      index = afterTrivia
      continue
    }
    const character = text[index] ?? ''
    let end = index + 1

    if (character === '"') end = skipString(text, index)
    else if (!PUNCTUATION.has(character))
      while (
        end < text.length &&
        !PUNCTUATION.has(text[end] ?? '') &&
        skipTrivia(text, end) === end
      )
        end += 1
    const kind = character === '"' ? 'string' : PUNCTUATION.has(character) ? 'punctuation' : 'other'
    tokens.push({ kind, text: text.slice(index, end), start: index, end })
    index = end
  }

  return tokens
}

/** A string token's value; none for any other token. */
const readStringToken = (token: Token): string | undefined => {
  if (token.kind !== 'string') return undefined
  const value: unknown = JSON.parse(token.text)

  return typeof value === 'string' ? value : undefined
}

/**
 * A whole JSONC text's value, as `JSON.parse` reads JSON: its comments and its trailing commas, a
 * tsconfig's, left out.
 */
export const parseJsonc = (text: string): unknown => {
  const tokens = tokenize(text)

  return JSON.parse(
    tokens
      .filter(
        (token, index) => token.text !== ',' || !['}', ']'].includes(tokens[index + 1]?.text ?? ''),
      )
      .map((token) => token.text)
      .join(''),
  )
}

/** A list's entries, and where an entry added after them goes. */
export type JsoncList = { entries: Array<string>; insertAt: number }

/** The entries of the list whose `[` is the token given, at `openingIndex`. */
const readList = (tokens: Array<Token>, openingIndex: number, opening: Token): JsoncList => {
  const entries: Array<string> = []
  let insertAt = opening.end
  let depth = 0

  for (const token of tokens.slice(openingIndex + 1)) {
    if (depth === 0 && token.text === ']') break

    if (token.text === '{' || token.text === '[') depth += 1
    else if (token.text === '}' || token.text === ']') depth -= 1
    const value = depth === 0 ? readStringToken(token) : undefined

    if (value !== undefined) {
      entries.push(value)
      insertAt = token.end
    }
  }

  return { entries, insertAt }
}

/** The list of the top-level key given, none when the text has no such list. */
export const findJsoncList = (text: string, key: string): JsoncList | undefined => {
  const tokens = tokenize(text)
  let depth = 0

  for (const [index, token] of tokens.entries()) {
    const opening = tokens[index + 2]

    if (
      depth === 1 &&
      readStringToken(token) === key &&
      tokens[index + 1]?.text === ':' &&
      opening?.text === '['
    )
      return readList(tokens, index + 2, opening)

    if (token.text === '{' || token.text === '[') depth += 1
    else if (token.text === '}' || token.text === ']') depth -= 1
  }

  return undefined
}

/** The text with the values added at the list's end, after its last entry. */
export const addToJsoncList = (text: string, list: JsoncList, values: Array<string>): string => {
  const added = values.map((value) => JSON.stringify(value)).join(', ')
  const separator = list.entries.length === 0 ? '' : ', '

  return `${text.slice(0, list.insertAt)}${separator}${added}${text.slice(list.insertAt)}`
}
