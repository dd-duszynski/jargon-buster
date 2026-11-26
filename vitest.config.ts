import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "astro:env/server": path.resolve(import.meta.dirname, "src/test/astro-env-stub.ts"),
    },
  },
});
