import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    exclude: [
      "node_modules/**",
      "pruebas_desarrollo/banner-studio/validation.test.mjs",
      "pruebas_desarrollo/certificate-studio/**",
    ],
  },
});
