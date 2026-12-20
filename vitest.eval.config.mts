import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

// `npm run eval:receipts`. Apart from the tests: it talks to the real AI and spends credit.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: ["evals/**/*.eval.ts"],
    // .env.local, where the key lives.
    env: loadEnv("", process.cwd(), ["GEMINI_", "RECEIPT"]),
    testTimeout: 15 * 60_000,
  },
});
