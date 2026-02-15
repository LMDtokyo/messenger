import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.ts",
  timeout: 60_000,
  retries: 0,
  workers: 1,
  fullyParallel: false,

  outputDir: "../../test-results/e2e-artifacts",

  reporter: [
    ["html", { outputFolder: "../../test-results/e2e-html", open: "never" }],
    ["json", { outputFile: "../../test-results/e2e-results.json" }],
    ["list"],
  ],

  use: {
    baseURL: process.env.TEST_API_URL ?? "http://localhost:8080",
  },

  projects: [
    {
      name: "signal-e2e",
      testMatch: "signal-flow.spec.ts",
    },
  ],
});
