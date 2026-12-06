import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const privateDirectories = ["backend", "docs", "people", "dist"].map((directory) =>
  `${fileURLToPath(new URL(directory, import.meta.url))}/**`,
);
const proxy = { "/api": { target: "http://127.0.0.1:8000", changeOrigin: false } };

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  server: {
    host: "127.0.0.1",
    port: 3000,
    proxy,
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", ...privateDirectories],
    },
  },
  preview: { host: "127.0.0.1", proxy },
});
