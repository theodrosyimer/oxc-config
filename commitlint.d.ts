/** A commitlint rule: its level (0 off, 1 warning, 2 error), when it applies, and its value. */
type CommitlintRule = readonly [0 | 1 | 2, 'always' | 'never', unknown?]

export declare const COMMIT_TYPES: Array<string>
declare const commitlintConfig: { extends: Array<string>; rules: Record<string, CommitlintRule> }
export default commitlintConfig
