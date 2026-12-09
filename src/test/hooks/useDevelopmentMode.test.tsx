import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDevelopmentMode } from "@/hooks/useDevelopmentMode";

describe("tab-local development mode", () => {
  beforeEach(() => { sessionStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(10000); });
  afterEach(() => vi.useRealTimers());

  it("requires seven presses within five seconds, survives refresh and turns off immediately", () => {
    const { result, unmount } = renderHook(useDevelopmentMode);
    for (let i = 0; i < 6; i++) act(() => result.current.pressToEnable());
    expect(result.current.enabled).toBe(false);
    act(() => vi.advanceTimersByTime(5001));
    act(() => result.current.pressToEnable());
    expect(result.current.enabled).toBe(false);
    for (let i = 0; i < 6; i++) act(() => result.current.pressToEnable());
    expect(result.current.enabled).toBe(true);
    unmount();
    const refreshed = renderHook(useDevelopmentMode);
    expect(refreshed.result.current.enabled).toBe(true);
    act(() => refreshed.result.current.disable());
    expect(refreshed.result.current.enabled).toBe(false);
    refreshed.unmount();
    expect(renderHook(useDevelopmentMode).result.current.enabled).toBe(false);
  });
});
