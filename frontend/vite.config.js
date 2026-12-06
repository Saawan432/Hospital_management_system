/// <reference types="vitest" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            "@": new URL("./src", import.meta.url).pathname,
        },
    },
    server: {
        port: 5173,
        host: "0.0.0.0",
    },
    test: {
        globals: true,
        environment: "jsdom",
        setupFiles: "./src/__tests__/setup.ts",
    },
});
