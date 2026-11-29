import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

export const useCollectionControlEnvironment = (
  applications: { dispose: () => void }[],
  reset?: () => void
) => {
  beforeEach(() => {
    vi.spyOn(window, "scrollTo").mockReturnValue();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = vi.fn<() => void>();
        unobserve = vi.fn<() => void>();
        disconnect = vi.fn<() => void>();
      }
    );
    Object.defineProperties(Element.prototype, {
      hasPointerCapture: { configurable: true, value: () => false },
      releasePointerCapture: { configurable: true, value: vi.fn<() => void>() },
      scrollIntoView: { configurable: true, value: vi.fn<() => void>() },
      setPointerCapture: { configurable: true, value: vi.fn<() => void>() },
    });
  });
  afterEach(() => {
    cleanup();
    for (const application of applications.splice(0)) {
      application.dispose();
    }
    reset?.();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
};
