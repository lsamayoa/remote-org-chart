import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const local = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": local("./src"), "server-only": local("./tests/server-only.ts") } },
  test: { include: ["tests/**/*.test.{ts,tsx}"] },
});
