import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: process.env.DOCKER ? "0.0.0.0" : "::",
    port: process.env.DOCKER ? 5173 : 8080,
    watch: {
      usePolling: process.env.DOCKER === "true", // Enable polling for Docker
      interval: 1000, // Poll every 1 second
    },
    hmr: {
      host: process.env.DOCKER ? "localhost" : "localhost",
      port: process.env.DOCKER ? 5173 : 8080,
      protocol: "ws",
      overlay: true, // Show errors in browser
    },
    proxy: {
      "/api": {
        target: process.env.VITE_API_URL?.replace("/api", "") || "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom"], // Prevent multiple React instances
  },
  optimizeDeps: {
    include: ["react", "react-dom"], // Ensure React is pre-bundled
  },
}));
