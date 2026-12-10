import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: "./",
    include: ["**/*.e2e-spec.ts"],
    // Los archivos comparten la base de datos: uno detrás de otro.
    fileParallelism: false,
  },
});
