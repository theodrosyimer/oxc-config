/**
 * The React hooks policy the two rules' messages print: what replaces `useState`, the cases that
 * are never an Effect, the four legitimate Effects and how one is written. Each list is a table or
 * a list of `docs/rules/react-hooks-policy.md`, cell for cell (`policy-page.test.js`); that page is
 * a one-way copy of the policy's note, written by `note-copies copy sync`, and the note owns the wording.
 */

/** `[case, use instead]`: the "Use instead of `useState`" table. */
export const USE_STATE_REPLACEMENTS = [
  ['A value computed from other state or props', 'Compute it during render'],
  [
    'Local state that changes',
    "`useReducer`, its events named after what happened: `{ _tag: 'QueryTyped', text }`",
  ],
  ['Form fields', 'TanStack Form'],
  ["Server data, and a mutation's status", 'TanStack Query, or TanStack DB for local-first data'],
  ['Navigable view state: a filter, a tab, an id', 'Router path or search parameters'],
  [
    'A value that does not change what renders: a timer id, the previous value, scroll position',
    '`useRef`, or a Reanimated shared value on React Native',
  ],
  ['An external store or browser API', "`useSyncExternalStore`, or the library's own hook"],
  ['A stable instance, such as a `QueryClient`', 'The dependency container, or module scope'],
  [
    'A draft several screens of one feature share (a routed wizard)',
    'A reducer and a feature Context',
  ],
  ['State shared beyond one feature', 'An XState atom, an XState Store or an XState machine'],
]

/** `[case, use instead]`: the "Never an Effect" table. */
export const NEVER_AN_EFFECT = [
  [
    'A value computed from props or state, or a chain of Effects that set state',
    'Compute it during render',
  ],
  [
    'An expensive calculation',
    'Compute it during render, and `useMemo` only after measuring its cost',
  ],
  ["Reset all of a component's state when a prop changes", 'Give the component a `key`'],
  [
    'Adjust part of the state when a prop changes',
    'Store the id and derive the rest during render',
  ],
  [
    "Logic a user's action causes: a POST, navigation, a toast, focus after a click, analytics of a click, logic two handlers share",
    'The event handler',
  ],
  [
    'Notify a parent of a change, or pass data up',
    "Call the parent's callback in the event handler, or lift the state up",
  ],
  [
    'Fetching data, dependent fetches, polling',
    'TanStack Query (`enabled`, `refetchInterval`) or TanStack DB',
  ],
  [
    'An external store or browser API with a readable snapshot: online status, a media query, `AppState`, a client-only flag',
    '`useSyncExternalStore`, with `getServerSnapshot` for the client-only flag',
  ],
  [
    'A value a library hook already provides',
    "That hook: `useWindowDimensions`, `useColorScheme`, Reanimated's `useReducedMotion`",
  ],
  [
    'Setup tied to one element: focus on mount, measuring, an observer, a widget mounted on a node',
    'A ref callback that returns its cleanup, `autoFocus`, or `onLayout` on React Native',
  ],
  ['Initialization once per app', 'Top-level code in a module, or the entry point'],
  [
    "The document's title or meta tags",
    'Render `<title>` and `<meta>`: React places them in `<head>`',
  ],
  [
    "A native header's options, its search bar included",
    'Render `<Stack.Screen options={…} />` in the screen (Expo Router)',
  ],
  [
    'Debouncing a typed value',
    '`useDeferredValue` for rendering, a debounced callback in the event handler for network work',
  ],
  ['A timer an event starts: an auto-dismiss, a retry delay', 'An XState delayed transition'],
  ['An animation on mount', "A declarative animation: Reanimated's `entering`, a CSS transition"],
]

/** `[case, examples]`: the "Legitimate Effects" table, the only Effects allowed. */
export const LEGITIMATE_EFFECTS = [
  [
    'Subscribe to an event source that has no readable snapshot and no library hook',
    'A keyboard shortcut, a click outside, window scroll, `BackHandler`, a notification listener, a socket subscription that lives as long as a screen',
  ],
  [
    'Keep a non-React imperative object that no single element owns in sync with props or state',
    'A map or player SDK (`map.setZoom(zoom)`), an imperative animation API',
  ],
  [
    'Start and stop work because the view is shown',
    "An impression event, a connection keyed by props, an interval that runs only while visible, and on a stack screen Expo Router's `useFocusEffect`, since a covered screen stays mounted",
  ],
  [
    'Measure layout before the browser paints, with `useLayoutEffect`',
    "A tooltip's position, when neither a ref callback nor `onLayout` can measure it",
  ],
]

/** The "Writing a legitimate Effect" list. */
export const EFFECT_HOOK_RULES = [
  'One Effect per `use-<name>.effect.ts` hook: each Effect is one synchronization process.',
  'Its cleanup undoes what its setup did.',
  'An effect hook holds no state: the component that calls it owns the reducer, and passes the callbacks the hook calls.',
  "A function the hook receives (a parameter, a value another hook returns, an Effect Event that calls one) is called only from a callback the Effect hands to the external system (a listener, an observer, a timer), never in the Effect's body; `useLayoutEffect` alone may report a measurement there.",
  'A value the Effect reads but must not react to goes through `useEffectEvent`, declared next to the Effect and never passed to another component or hook.',
  'The dependency list is never silenced.',
]

/** A table's rows as one line: `1. case → use instead; 2. …`, readable once a terminal flattens it. */
const toNumberedLine = (rows) =>
  rows.map(([subject, answer], index) => `${index + 1}. ${subject} → ${answer}`).join('; ')

export const USE_STATE_MESSAGE =
  '`useState` is replaced by `useReducer`: React calls the two equivalent, and a reducer is a pure function a test drives without React. ' +
  `Use instead: ${toNumberedLine(USE_STATE_REPLACEMENTS)}.`

/** What follows each `no-use-effect` message: every replacement, every legitimate case, how to write one. */
export const EFFECT_POLICY =
  `Never an Effect: ${toNumberedLine(NEVER_AN_EFFECT)}. ` +
  `Legitimate, and only in a use-<name>.effect.ts hook: ${toNumberedLine(LEGITIMATE_EFFECTS)}. ` +
  `Writing one: ${EFFECT_HOOK_RULES.join(' ')}`
