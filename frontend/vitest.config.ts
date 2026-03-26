import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["json", "html", "text-summary"],
      reportsDirectory: "./coverage/unit",
      exclude: [
        "coverage/**",
        "dist/**",
        "e2e/**",
        "scripts/**",
        "playwright.config.ts",
        "playwright-fixture.ts",
        "postcss.config.js",
        "tailwind.config.ts",
        "vite.config.ts",
        "src/**/*.test.{ts,tsx}",
        "src/**/*.spec.{ts,tsx}",
        "src/test/**",
      ],
    },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
