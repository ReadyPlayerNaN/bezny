import path from "node:path";

import { defineConfig } from "vitest/config";

import { externalSelectViewportStyles } from "./select-viewport-styles.js";

// Bundle the scroll-lock integration and every Base consumer of Radix's
// dismissal stack so the shipped package includes the nested Escape fix.
const modalPrimitives = new Set([
  "@radix-ui/react-alert-dialog",
  "@radix-ui/react-context-menu",
  "@radix-ui/react-dialog",
  "@radix-ui/react-dismissable-layer",
  "@radix-ui/react-dropdown-menu",
  "@radix-ui/react-menu",
  "@radix-ui/react-popover",
  "@radix-ui/react-select",
  "@radix-ui/react-toast",
  "@radix-ui/react-tooltip",
]);
const externalDependencies =
  /^(?:react|react-dom|react-hook-form|lucide-react|@radix-ui\/react-[\w-]+)(?:\/.*)?$/u;

export default defineConfig({
  build: {
    lib: {
      cssFileName: "style",
      entry: path.resolve(import.meta.dirname, "src/index.ts"),
      fileName: "index",
      formats: ["es"],
    },
    rolldownOptions: {
      external: (id) =>
        externalDependencies.test(id) && !modalPrimitives.has(id),
    },
    sourcemap: true,
  },
  plugins: [externalSelectViewportStyles()],
  resolve: {
    alias: [
      {
        find: /^react-remove-scroll$/u,
        replacement: path.resolve(
          import.meta.dirname,
          "src/layout/scroll-lock.tsx"
        ),
      },
    ],
  },
  test: {
    environment: "node",
    include: ["test/**/*.test.tsx"],
    server: {
      deps: {
        inline: [
          /@radix-ui\/react-(?:alert-dialog|context-menu|dialog|dropdown-menu|menu|popover|select)(?:\/|$)/u,
        ],
      },
    },
    setupFiles: ["test/dom-observers.ts"],
  },
});
