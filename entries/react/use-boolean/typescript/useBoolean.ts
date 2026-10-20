import { useMemo, useState } from "react";

export type UseBooleanActions = {
  /** Sets the value to `true`. */
  setTrue: () => void;
  /** Sets the value to `false`. */
  setFalse: () => void;
  /** Inverts the current value. Safe to call repeatedly within one batch. */
  toggle: () => void;
  /** Sets the value explicitly. */
  setValue: (nextValue: boolean) => void;
};

/**
 * Boolean state with referentially stable actions.
 *
 * Behaviour:
 * - The returned `actions` object and each function on it keep the same identity for the component's lifetime,
 *   so they can be used in dependency arrays and passed to memoized children without causing re-renders.
 * - `toggle` uses a functional state update, so two calls in one batch cancel out and it never reads a stale value.
 * - `initialValue` may be a function; it is called once, on the first render only (lazy initialisation).
 *
 * @param initialValue The starting value, or a function returning it. Defaults to `false`.
 * @returns A `[value, actions]` tuple.
 *
 * @example
 * const [isMenuOpen, { toggle: toggleMenu, setFalse: closeMenu }] = useBoolean();
 *
 * @snippet react/use-boolean@1.0.0
 */
export function useBoolean(initialValue: boolean | (() => boolean) = false): [boolean, UseBooleanActions] {
  const [value, setValue] = useState<boolean>(initialValue);

  // useState's setter is already stable, so empty dependencies are correct; the memo keeps the object stable too.
  const actions = useMemo<UseBooleanActions>(
    () => ({
      setTrue: () => setValue(true),
      setFalse: () => setValue(false),
      toggle: () => setValue((currentValue) => !currentValue),
      setValue,
    }),
    [],
  );

  return [value, actions];
}
