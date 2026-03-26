import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { qrcode } from "vite-plugin-qrcode";
import istanbul from "vite-plugin-istanbul";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    watch: {
      ignored: ["**/coverage/**"],
    },
    proxy: {
      "/api": {
        target:
          "https://example.com",
        changeOrigin: true,
        rewrite: (path) => path,
      },
    },
  },
  plugins: [
    qrcode(),
    react(),
    istanbul({
      include: "src/**/*",
      exclude: [
        "node_modules",
        "src/**/*.test.*",
        "src/**/*.spec.*",
        "src/test/**",
        "e2e/**",
      ],
      requireEnv: true,
      forceBuildInstrument: false,
    }),
    mode === "development" && componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
  },
}));
