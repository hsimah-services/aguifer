// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useBoolean } from "./useBoolean.ts";

describe("useBoolean", () => {
  it("defaults to false", () => {
    const { result } = renderHook(() => useBoolean());
    expect(result.current[0]).toBe(false);
  });

  it("starts from the given initial value", () => {
    const { result } = renderHook(() => useBoolean(true));
    expect(result.current[0]).toBe(true);
  });

  it("calls a lazy initializer once, on the first render only", () => {
    const initializer = vi.fn(() => true);
    const { result, rerender } = renderHook(() => useBoolean(initializer));

    rerender();
    rerender();

    expect(result.current[0]).toBe(true);
    expect(initializer).toHaveBeenCalledTimes(1);
  });

  it("setTrue and setFalse set the value", () => {
    const { result } = renderHook(() => useBoolean(false));

    act(() => result.current[1].setTrue());
    expect(result.current[0]).toBe(true);

    act(() => result.current[1].setFalse());
    expect(result.current[0]).toBe(false);
  });

  it("toggle inverts the value", () => {
    const { result } = renderHook(() => useBoolean(false));

    act(() => result.current[1].toggle());
    expect(result.current[0]).toBe(true);

    act(() => result.current[1].toggle());
    expect(result.current[0]).toBe(false);
  });

  it("two toggles in one batch cancel out", () => {
    const { result } = renderHook(() => useBoolean(false));

    act(() => {
      result.current[1].toggle();
      result.current[1].toggle();
    });

    expect(result.current[0]).toBe(false);
  });

  it("setValue sets an explicit value", () => {
    const { result } = renderHook(() => useBoolean(false));

    act(() => result.current[1].setValue(true));
    expect(result.current[0]).toBe(true);

    act(() => result.current[1].setValue(false));
    expect(result.current[0]).toBe(false);
  });

  it("keeps the actions object and every action referentially stable across renders and updates", () => {
    const { result, rerender } = renderHook(() => useBoolean(false));
    const initialActions = result.current[1];
    const initialFunctions = { ...initialActions };

    rerender();
    act(() => result.current[1].toggle());
    rerender();

    expect(result.current[1]).toBe(initialActions);
    expect(result.current[1].setTrue).toBe(initialFunctions.setTrue);
    expect(result.current[1].setFalse).toBe(initialFunctions.setFalse);
    expect(result.current[1].toggle).toBe(initialFunctions.toggle);
    expect(result.current[1].setValue).toBe(initialFunctions.setValue);
  });
});
