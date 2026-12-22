import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// La interfaz se sirve bajo cualquier ruta (por ejemplo /soporte/): todo va con rutas relativas.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { outDir: "../web", emptyOutDir: true, chunkSizeWarningLimit: 900 },
  server: { proxy: Object.fromEntries(["/api", "/version", "/sso"].map((r) => [r, "http://127.0.0.1:3000"])) },
  test: { environment: "node" },
});
