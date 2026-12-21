import type { OxlintConfig } from 'oxlint'

export declare const baseIgnorePatterns: NonNullable<OxlintConfig['ignorePatterns']>
export declare const basePlugins: NonNullable<OxlintConfig['plugins']>
export declare const baseJsPlugins: NonNullable<OxlintConfig['jsPlugins']>
export declare const baseCategories: NonNullable<OxlintConfig['categories']>
export declare const baseRules: NonNullable<OxlintConfig['rules']>
export declare const baseSettings: NonNullable<OxlintConfig['settings']>
export declare const createBaseSettings: (options: {
  customConditions: ReadonlyArray<string>
}) => NonNullable<OxlintConfig['settings']>
export declare const baseTypeAwareRules: NonNullable<OxlintConfig['rules']>
export declare const typeAwareOffForJs: NonNullable<OxlintConfig['rules']>
export declare const jsOnlyRules: NonNullable<OxlintConfig['rules']>
export declare const baseOverrides: NonNullable<OxlintConfig['overrides']>
export declare const oxcBase: OxlintConfig
