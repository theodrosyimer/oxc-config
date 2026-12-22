/**
 * The setup's public contract: what a project can do with `oxc-config project setup`, and nothing of how
 * it works inside. The presets themselves are the package's root `.js` files.
 */
export * from '#/setup/contracts/command-line'
export * from '#/setup/contracts/get-contract-json-schemas'
export * from '#/setup/contracts/project-layout'
