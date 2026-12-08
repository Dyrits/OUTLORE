import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Runs the measurement apart from the project's tests, which never include this folder. From the repository root:
// ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run \
//   --config documentation/verification/2026-12-08-host-dots/vitest.config.ts

const root = fileURLToPath(new URL("../../../", import.meta.url));

// biome-ignore lint/style/noDefaultExport: Vitest loads its configuration by its default export.
export default defineConfig({
  resolve: {
    alias: [
      { find: "react-native-svg", replacement: `${root}apps/app/test/fixtures/svgStandIn.ts` },
      { find: /^react-native$/, replacement: "react-native-web" },
    ],
  },
  root,
  test: {
    include: ["documentation/verification/2026-12-08-host-dots/*.test.ts"],
    setupFiles: ["vitest.setup.ts"],
    testTimeout: 3 * 60 * 60 * 1000,
  },
});
