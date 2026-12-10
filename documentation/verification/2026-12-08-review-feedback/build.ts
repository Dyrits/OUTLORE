// bun documentation/verification/2026-12-08-review-feedback/build.ts <checkout to draw> <output folder> <page: notch | cards | menus | chooser | composer>
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

const [checkout, out] = process.argv.slice(2, 4).map((path) => resolve(path as string));
const page = process.argv[4];
if (checkout === undefined || out === undefined || page === undefined) throw new Error("usage: build.ts <checkout> <output folder> <page>");
const app = join(checkout, "apps/app");
const fileOf = (base: string) =>
  [".web.tsx", ".web.ts", ".tsx", ".ts", "/index.ts"].map((extension) => base + extension).find(existsSync) as string;

const result = await Bun.build({
  define: { __DEV__: "false", global: "globalThis", "process.env.EXPO_OS": '"web"', "process.env.NODE_ENV": '"development"' },
  entrypoints: [join(import.meta.dir, `${page}.tsx`)],
  format: "iife",
  naming: `${page}.js`,
  outdir: out,
  plugins: [
    {
      name: "web",
      setup(build) {
        build.onResolve({ filter: /^app-source\// }, (args) => ({
          path: fileOf(join(app, "src", args.path.slice("app-source/".length))),
        }));
        build.onResolve({ filter: /^react-native$/ }, () => ({ path: Bun.resolveSync("react-native-web", app) }));
        build.onResolve({ filter: /^react-native-svg$/ }, () => ({ path: join(app, "test/fixtures/svgStandIn.ts") }));
        build.onResolve({ filter: /^(react|react-dom)(\/.*)?$/ }, (args) => ({ path: Bun.resolveSync(args.path, app) }));
      },
    },
  ],
  target: "browser",
});
if (!result.success) throw new Error(result.logs.join("\n"));
await Bun.write(
  join(out, `${page}.html`),
  `<!doctype html><meta charset="utf-8"><style>html,body,#root{height:100%;margin:0}#root{display:flex;flex-direction:column}</style><div id="root"></div><script src="${page}.js"></script>`,
);
