/** Which TypeScript a package has: the major its version names, and whether it runs on 6. */

/** The major a version or a range names; 0 for none, as a missing TypeScript. */
export const getMajor = (version: string | undefined): number =>
  Number(/(\d+)\./.exec(version ?? '')?.[1] ?? '0')

/**
 * Whether TypeScript 6 is in a package's dependencies: its shipped code loads the compiler, so it
 * stays there. A `catalog:` version is the one the workspace's catalog holds.
 */
export const dependsOnTypeScript6 = (
  dependencies: Record<string, string> | undefined,
  catalog: Record<string, string> = {},
): boolean => {
  const version = dependencies?.['typescript']

  return getMajor(version === 'catalog:' ? catalog['typescript'] : version) === 6
}
