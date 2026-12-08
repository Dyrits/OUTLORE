import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// These tests start real processes and wait on real time, so they fail when the machine is busy: they run one file at a time, apart from the rest.
const timing = ["packages/service/test/harness/**/*.test.ts", "packages/service/test/lore/**/*.test.ts"];

export default defineConfig({
  // A screen renders in a test as web markup: react-native is react-native-web, and the vector drawing renders nothing.
  // The phone's secure store, which only the device's own modules import, is held in memory.
  resolve: {
    alias: [
      {
        find: "expo-secure-store",
        replacement: fileURLToPath(new URL("apps/app/test/fixtures/secureStoreStandIn.ts", import.meta.url)),
      },
      {
        find: "react-native-svg",
        replacement: fileURLToPath(new URL("apps/app/test/fixtures/svgStandIn.ts", import.meta.url)),
      },
      { find: /^react-native$/, replacement: "react-native-web" },
    ],
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          exclude: timing,
          include: [
            ".agents/hooks/*.test.ts",
            ".agents/vitest/*.test.ts",
            "packages/*/test/**/*.test.ts",
            "apps/app/test/**/*.test.ts",
            "apps/desktop/test/**/*.test.ts",
          ],
          name: "parallel",
        },
      },
      { extends: true, test: { fileParallelism: false, include: timing, name: "timing" } },
    ],
    // The default report, plus the tests the retry hid.
    reporters: ["default", "./.agents/vitest/retriedReporter.ts"],
    // A test that fails under load passes on a second try; one that is really broken fails every time.
    retry: 2,
    // Clears the shell's harness account folders, so no one has to start the run with `env -u`.
    setupFiles: ["vitest.setup.ts"],
    testTimeout: 20_000,
  },
});
