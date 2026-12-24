/**
 * The name of the key a property holds or a member reads, `name` in `{ name: 1 }`, `{ 'name': 1 }`
 * and `manifest.name`; none for a computed key, whose name only the running code knows.
 */
export const getKeyName = (key, computed) => {
  if (computed) return undefined

  return key.type === 'Literal' ? String(key.value) : key.name
}
