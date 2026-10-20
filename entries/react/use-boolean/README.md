---
id: react/use-boolean
version: 1.0.0
summary: React hook for boolean state with referentially stable setTrue, setFalse, toggle and setValue actions.
useWhen:
  - boolean state in a component
  - toggle open or closed state
  - show or hide a modal, menu, popover or disclosure
  - pass stable callbacks to memoized children
notFor:
  - state with more than two values
  - state that must be controlled by a parent prop
aliases: [use-toggle, useToggle, toggle-state, use-disclosure, use-flag]
requires:
  react: ">=18"
portable: false
implementations:
  typescript:
    version: 1.0.0
    file: typescript/useBoolean.ts
    test: typescript/useBoolean.test.tsx
    conformsTo: 1.0.0
changelog:
  1.0.0: Initial version.
---

# use-boolean

`const [isOpen, { setTrue, setFalse, toggle, setValue }] = useBoolean(false)`

## Gotchas this entry exists to get right

- **Stable actions.** The actions object and every function on it keep their identity for the component's lifetime,
  so they are safe in dependency arrays and as props to `React.memo` children.
- **`toggle` uses a functional update.** Reading the current value from the closure breaks when `toggle` is called twice
  in one batch (two toggles must cancel out) and forces a changing identity.
- **Lazy initial value.** Pass a function to defer expensive initialisation; it runs once.

If you are about to write `useToggle`, use this instead: it covers the same ground.
