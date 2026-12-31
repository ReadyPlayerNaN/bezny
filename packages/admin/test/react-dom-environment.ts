import { vi } from "vitest";

// Vitest uses explicit hook imports, so Testing Library does not install its
// suite-wide act flag. Leave React's missing-act diagnostics enabled.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

// jsdom has no layout engine. Tests that exercise resize behavior can replace
// this baseline observer; real geometry is checked in Chromium.
if (typeof window !== "undefined" && typeof ResizeObserver === "undefined") {
  Object.assign(globalThis, {
    ResizeObserver: class {
      observe = vi.fn<() => void>();
      unobserve = vi.fn<() => void>();
      disconnect = vi.fn<() => void>();
    },
  });
}
