# React hooks policy: `useReducer` instead of `useState`, an Effect only for an external system

React code holds no `useState`, and an Effect runs only to synchronize with an external system,
from a hook file of its own. Two lint rules of `@thyi/oxc-config` enforce it, and their messages
list the tables below word for word:

| Rule                               | Reports                                                                                                                                                                                                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `react-hooks-policy/no-use-state`  | `useState` from `react`: a named import, a re-export, `React.useState`, a destructuring of `React`                                                                                                                                                                  |
| `react-hooks-policy/no-use-effect` | `useEffect`, `useLayoutEffect` and Expo Router's `useFocusEffect` outside a `use-<name>.effect.ts` hook, and in one: a second Effect, a `useReducer`, a function the hook receives called in an Effect's body; `useInsertionEffect` and lifecycle wrappers anywhere |

## Use instead of `useState`

React calls `useState` and `useReducer` equivalent, and recommends a reducer when state updates
go wrong.[^reducer] A reducer is a pure function a test drives without React, and its events say
what happened, so `useReducer` is the one hook for local state. A free-form value gets one event
named after the user's action that changed it, never a setter.

| Case                                                                                       | Use instead                                                                        |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| A value computed from other state or props                                                 | Compute it during render                                                           |
| Local state that changes                                                                   | `useReducer`, its events named after what happened: `{ _tag: 'QueryTyped', text }` |
| Form fields                                                                                | TanStack Form                                                                      |
| Server data, and a mutation's status                                                       | TanStack Query, or TanStack DB for local-first data                                |
| Navigable view state: a filter, a tab, an id                                               | Router path or search parameters                                                   |
| A value that does not change what renders: a timer id, the previous value, scroll position | `useRef`, or a Reanimated shared value on React Native                             |
| An external store or browser API                                                           | `useSyncExternalStore`, or the library's own hook                                  |
| A stable instance, such as a `QueryClient`                                                 | The dependency container, or module scope                                          |
| A draft several screens of one feature share (a routed wizard)                             | A reducer and a feature Context                                                    |
| State shared beyond one feature                                                            | An XState atom, an XState Store or an XState machine                               |

A ref holds what does not change the rendered output: React's own list is timeout ids, DOM
elements, and "other objects that aren't necessary to calculate the JSX".[^refs]

## Never an Effect

An Effect lets a component "synchronize with some external system like a non-React widget,
network, or the browser DOM"; with no external system involved, "you shouldn't need an
Effect".[^might-not-need] Each case below has no external system, or has a tool made for it.

| Case                                                                                                                           | Use instead                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| A value computed from props or state, or a chain of Effects that set state                                                     | Compute it during render                                                                     |
| An expensive calculation                                                                                                       | Compute it during render, and `useMemo` only after measuring its cost                        |
| Reset all of a component's state when a prop changes                                                                           | Give the component a `key`                                                                   |
| Adjust part of the state when a prop changes                                                                                   | Store the id and derive the rest during render                                               |
| Logic a user's action causes: a POST, navigation, a toast, focus after a click, analytics of a click, logic two handlers share | The event handler                                                                            |
| Notify a parent of a change, or pass data up                                                                                   | Call the parent's callback in the event handler, or lift the state up                        |
| Fetching data, dependent fetches, polling                                                                                      | TanStack Query (`enabled`, `refetchInterval`) or TanStack DB                                 |
| An external store or browser API with a readable snapshot: online status, a media query, `AppState`, a client-only flag        | `useSyncExternalStore`, with `getServerSnapshot` for the client-only flag                    |
| A value a library hook already provides                                                                                        | That hook: `useWindowDimensions`, `useColorScheme`, Reanimated's `useReducedMotion`          |
| Setup tied to one element: focus on mount, measuring, an observer, a widget mounted on a node                                  | A ref callback that returns its cleanup, `autoFocus`, or `onLayout` on React Native          |
| Initialization once per app                                                                                                    | Top-level code in a module, or the entry point                                               |
| The document's title or meta tags                                                                                              | Render `<title>` and `<meta>`: React places them in `<head>`                                 |
| A native header's options, its search bar included                                                                             | Render `<Stack.Screen options={…} />` in the screen (Expo Router)                            |
| Debouncing a typed value                                                                                                       | `useDeferredValue` for rendering, a debounced callback in the event handler for network work |
| A timer an event starts: an auto-dismiss, a retry delay                                                                        | An XState delayed transition                                                                 |
| An animation on mount                                                                                                          | A declarative animation: Reanimated's `entering`, a CSS transition                           |

Rows 1 to 8 and 11 are React's own list.[^might-not-need] React's other answer to row 4, setting
state during render, is refused by `react/set-state-in-render`. A ref callback may return its
cleanup since React 19.[^ref-cleanup] React renders `<title>` into `<head>` from any
component.[^title] Expo Router applies `<Stack.Screen options>` rendered inside a page as that
screen's options.[^expo-options] `useDeferredValue` "doesn't require choosing any fixed delay", and
"does not by itself prevent extra network requests".[^deferred]

## Legitimate Effects

These four are the only ones, and each lives in a hook file of its own, `use-<name>.effect.ts`
(with a platform suffix when it has one: `use-<name>.effect.native.ts`), exporting `use<Name>`,
named after what it synchronizes with. The list is closed: a case it does not hold is refused,
and is added here before any code uses it.

| Case                                                                                       | Examples                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Subscribe to an event source that has no readable snapshot and no library hook             | A keyboard shortcut, a click outside, window scroll, `BackHandler`, a notification listener, a socket subscription that lives as long as a screen                                      |
| Keep a non-React imperative object that no single element owns in sync with props or state | A map or player SDK (`map.setZoom(zoom)`), an imperative animation API                                                                                                                 |
| Start and stop work because the view is shown                                              | An impression event, a connection keyed by props, an interval that runs only while visible, and on a stack screen Expo Router's `useFocusEffect`, since a covered screen stays mounted |
| Measure layout before the browser paints, with `useLayoutEffect`                           | A tooltip's position, when neither a ref callback nor `onLayout` can measure it                                                                                                        |

React's patterns for an Effect are these: controlling a non-React widget, subscribing to events,
triggering animations, fetching data, sending analytics.[^synchronizing] Fetching data has its
tool in the table above. `useFocusEffect`'s cleanup "runs when the screen loses focus — not on
unmount".[^focus] `useLayoutEffect` "can hurt performance. Prefer useEffect when
possible."[^layout] A hidden `<Activity>` "unmounts effects" since React 19.2, so an Effect runs
while its view is shown either way.[^activity]

## Never, with no exception

- `useInsertionEffect`: it "is for CSS-in-JS library authors".
- A lifecycle wrapper: `useMount`, `useUnmount`, `useEffectOnce`, or any imported `use…Effect` but `useFocusEffect`.

React's reasons: the first is for injecting styles before layout,[^insertion] and "Custom
'lifecycle' Hooks like `useMount` don't fit well into the React paradigm", since the dependency
lint "only checks direct `useEffect` calls".[^custom-hooks]

## Writing a legitimate Effect

- One Effect per `use-<name>.effect.ts` hook: each Effect is one synchronization process.
- Its cleanup undoes what its setup did.
- An effect hook holds no state: the component that calls it owns the reducer, and passes the callbacks the hook calls.
- A function the hook receives (a parameter, a value another hook returns, an Effect Event that calls one) is called only from a callback the Effect hands to the external system (a listener, an observer, a timer), never in the Effect's body; `useLayoutEffect` alone may report a measurement there.
- A value the Effect reads but must not react to goes through `useEffectEvent`, declared next to the Effect and never passed to another component or hook.
- The dependency list is never silenced.

"Each Effect in your code should represent a separate and independent synchronization
process."[^lifecycle] `useEffectEvent` ships in React 19.2;[^activity] its limits: "Only call them
from inside Effects", "Never pass them to other components or Hooks", and "Do not use
`useEffectEvent` to avoid specifying dependencies".[^effect-event] On the dependency list: "We
recommend never suppressing the linter."[^separating]

## Gotchas

- `useSyncExternalStore` reads its snapshot synchronously: "repeated calls to `getSnapshot` must
  return the same value" while the store has not changed.[^sync-store] An API that answers only
  asynchronously, such as React Native's `AccessibilityInfo.isReduceMotionEnabled()`, needs a
  library hook or the first legitimate case.
- `@tanstack/eslint-plugin-query`'s `stable-query-client` fix (5.108.7) rewrites a `QueryClient`
  built in a component into `React.useState(() => …)`, which `no-use-state` then reports: build it
  in the dependency container or at module scope.
- Oxlint's `react/set-state-in-effect` and `react/no-deriving-state-in-effects` see a `useState`
  setter only, never a `useReducer` dispatch (measured on oxlint 1.97.0, as
  eslint-plugin-react-hooks 7.1.1's own `set-state-in-effect`). `no-use-effect` closes it by
  syntax: an effect hook holds no reducer, and a function it receives is never called in an
  Effect's body. What syntax cannot see is a method that changes state on an object the hook
  receives or imports (`store.send(…)`, `atom.set(…)`), which reads as an SDK's `map.setZoom(zoom)`:
  telling them apart takes the types, which Oxlint gives no JS plugin, so a type-aware check of
  the TypeScript compiler closes it.
- A hook from a library that runs an Effect inside it (`useQuery`, `useWindowDimensions`) is a
  tool made for its case, not an Effect of the project's code.

[^reducer]: React, "Extracting State Logic into a Reducer", Comparing useState and useReducer — https://react.dev/learn/extracting-state-logic-into-a-reducer
[^refs]: React, "Referencing Values with Refs", When to use refs — https://react.dev/learn/referencing-values-with-refs
[^might-not-need]: React, "You Might Not Need an Effect" — https://react.dev/learn/you-might-not-need-an-effect
[^ref-cleanup]: React, Common components, `ref` callback function — https://react.dev/reference/react-dom/components/common
[^title]: React, `<title>` — https://react.dev/reference/react-dom/components/title
[^expo-options]: Expo, Expo Router Stack, Set screen options dynamically — https://docs.expo.dev/router/advanced/stack/
[^deferred]: React, `useDeferredValue` — https://react.dev/reference/react/useDeferredValue
[^synchronizing]: React, "Synchronizing with Effects" — https://react.dev/learn/synchronizing-with-effects
[^focus]: Expo, Expo Router `useFocusEffect` — https://github.com/expo/expo/blob/main/packages/expo-router/src/useFocusEffect.ts
[^layout]: React, `useLayoutEffect` — https://react.dev/reference/react/useLayoutEffect
[^activity]: React, "React 19.2" — https://react.dev/blog/2025/10/01/react-19-2
[^insertion]: React, `useInsertionEffect` — https://react.dev/reference/react/useInsertionEffect
[^custom-hooks]: React, "Reusing Logic with Custom Hooks" — https://react.dev/learn/reusing-logic-with-custom-hooks
[^lifecycle]: React, "Lifecycle of Reactive Effects" — https://react.dev/learn/lifecycle-of-reactive-effects
[^effect-event]: React, `useEffectEvent` — https://react.dev/reference/react/useEffectEvent
[^separating]: React, "Separating Events from Effects" — https://react.dev/learn/separating-events-from-effects
[^sync-store]: React, `useSyncExternalStore` — https://react.dev/reference/react/useSyncExternalStore
