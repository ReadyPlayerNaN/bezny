import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  build: {
    rolldownOptions: {
      input: {
        components: path.resolve(import.meta.dirname, "components.html"),
        index: path.resolve(import.meta.dirname, "index.html"),
      },
    },
  },
  test: {
    environment: "jsdom",
    include: ["test/**/*.test.tsx"],
    setupFiles: ["test/browser-environment.ts"],
  },
});
