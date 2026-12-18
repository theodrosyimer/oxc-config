/**
 * What an Effect's body does when it runs, read from the syntax alone: which functions the effect
 * hook receives, and which of them the body calls before handing anything to the external system.
 * `no-use-effect` reports those calls in a `use-<name>.effect.ts` hook: they write a value computed
 * in the Effect back into the component's state, the copy React's set-state rules cannot see once
 * the state lives in a reducer the hook does not hold.
 */

const FUNCTION_TYPES = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
])

/** The names a binding pattern declares: `a`, `{ a, b: c }`, `[a, ...b]`, `a = 1`. */
const getPatternNames = (pattern) => {
  if (pattern.type === 'Identifier') return [pattern.name]

  if (pattern.type === 'AssignmentPattern') return getPatternNames(pattern.left)

  if (pattern.type === 'RestElement') return getPatternNames(pattern.argument)

  if (pattern.type === 'ArrayPattern')
    return pattern.elements.filter((element) => element !== null).flatMap(getPatternNames)

  if (pattern.type !== 'ObjectPattern') return []

  return pattern.properties.flatMap((property) =>
    getPatternNames(property.type === 'RestElement' ? property.argument : property.value),
  )
}

/** A call of a hook: `useWizardDraft()`. */
const isHookCall = (node) =>
  node?.type === 'CallExpression' &&
  node.callee.type === 'Identifier' &&
  /^use[A-Z0-9]/.test(node.callee.name)

/** An Effect Event: `useEffectEvent(() => …)`, its callback what runs when the Effect calls it. */
const isEffectEvent = (node) =>
  isHookCall(node) && node.callee.name === 'useEffectEvent' && node.arguments.length > 0

/** The variables the hook's body declares with a hook's result: `const { dispatch } = useDraft()`. */
const getHookDeclarators = (hookFunction) => {
  const statements = hookFunction.body.type === 'BlockStatement' ? hookFunction.body.body : []

  return statements
    .filter((statement) => statement.type === 'VariableDeclaration')
    .flatMap((declaration) => declaration.declarations)
    .filter((declarator) => isHookCall(declarator.init))
}

/**
 * The names of the functions the hook receives: its parameters, and what the hooks it calls
 * return, an Effect Event's aside.
 */
const getReceivedNames = (hookFunction) => {
  const fromHooks = getHookDeclarators(hookFunction)
    .filter((declarator) => !isEffectEvent(declarator.init))
    .flatMap((declarator) => getPatternNames(declarator.id))

  return new Set([...hookFunction.params.flatMap(getPatternNames), ...fromHooks])
}

/** The hook's Effect Events by name, each its callback: `const notify = useEffectEvent(() => …)`. */
const getEffectEvents = (hookFunction) =>
  new Map(
    getHookDeclarators(hookFunction)
      .filter((declarator) => isEffectEvent(declarator.init) && declarator.id.type === 'Identifier')
      .map((declarator) => [declarator.id.name, declarator.init.arguments[0]]),
  )

/**
 * Each node a function's body reaches when it runs: a function it creates is handed to `onNode`,
 * never entered.
 */
const walkSynchronously = (body, onNode) => {
  const visit = (node) => {
    if (Array.isArray(node)) {
      node.forEach(visit)

      return
    }

    if (node === null || typeof node !== 'object' || typeof node.type !== 'string') return

    onNode(node)

    if (FUNCTION_TYPES.has(node.type)) return

    for (const [key, value] of Object.entries(node)) {
      if (key !== 'parent') visit(value)
    }
  }
  visit(body)
}

/** The calls a function's body makes when it runs, the functions it creates left out. */
const getSynchronousCalls = (body) => {
  const calls = []
  walkSynchronously(body, (node) => {
    if (node.type === 'CallExpression') calls.push(node)
  })

  return calls
}

/** The functions a body declares by name: `const notify = () => …`, `function notify() {}`. */
const getLocalFunctions = (body) => {
  const locals = new Map()
  walkSynchronously(body, (node) => {
    if (node.type === 'FunctionDeclaration' && node.id !== null) locals.set(node.id.name, node)

    if (node.type !== 'VariableDeclarator' || node.id.type !== 'Identifier') return

    if (node.init === null || !FUNCTION_TYPES.has(node.init.type)) return

    locals.set(node.id.name, node.init)
  })

  return locals
}

/** What reads a layout measurement: `getBoundingClientRect()`, `offsetHeight`, `scrollTop`… */
const MEASUREMENTS = new Set([
  'getBoundingClientRect',
  'offsetWidth',
  'offsetHeight',
  'offsetTop',
  'offsetLeft',
  'clientWidth',
  'clientHeight',
  'scrollWidth',
  'scrollHeight',
  'scrollTop',
  'scrollLeft',
])

/** Whether a call hands on a layout measurement: one of its arguments reads one. */
const reportsMeasurement = (call) => {
  let reads = false
  walkSynchronously(call.arguments, (node) => {
    if (node.type !== 'MemberExpression' || node.computed) return

    if (MEASUREMENTS.has(node.property.name)) reads = true
  })

  return reads
}

/**
 * The function an Effect runs: its first argument, or the function a `useCallback` there wraps, as
 * Expo Router's `useFocusEffect(useCallback(() => …, […]))` is written.
 */
const getEffectCallback = (effectCall) => {
  const [argument] = effectCall.arguments
  const callback =
    argument?.type === 'CallExpression' && argument.callee.name === 'useCallback'
      ? argument.arguments[0]
      : argument

  return callback !== undefined && FUNCTION_TYPES.has(callback.type) ? callback : undefined
}

/**
 * The calls of a received function the Effect's body makes when it runs, as `{ node, name }`.
 * `hookFunction` is the function the Effect call sits in; a layout Effect (`isLayoutEffect`) may
 * hand on a measurement it reads.
 */
export const findReceivedCalls = (hookFunction, effectCall, isLayoutEffect) => {
  const callback = getEffectCallback(effectCall)

  if (callback === undefined || hookFunction === undefined) return []

  const received = getReceivedNames(hookFunction)
  // An Effect Event runs where the Effect calls it, as a function the Effect declares would
  const locals = new Map([...getEffectEvents(hookFunction), ...getLocalFunctions(callback.body)])

  /** The received function a call reaches when it runs: its own callee, or one a local function reaches. */
  const getReachedName = (call, entered) => {
    if (call.callee.type !== 'Identifier') return undefined

    const { name } = call.callee

    if (received.has(name)) return name

    const local = locals.get(name)

    if (local === undefined || entered.has(local)) return undefined

    entered.add(local)

    return getSynchronousCalls(local.body)
      .map((inner) => getReachedName(inner, entered))
      .find((reached) => reached !== undefined)
  }

  return getSynchronousCalls(callback.body).flatMap((call) => {
    if (isLayoutEffect && reportsMeasurement(call)) return []

    const name = getReachedName(call, new Set())

    return name === undefined ? [] : [{ node: call, name }]
  })
}
