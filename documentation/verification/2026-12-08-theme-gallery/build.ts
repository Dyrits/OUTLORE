// bun documentation/verification/2026-12-08-theme-gallery/build.ts <checkout to draw> <output folder>
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const [checkout, out] = process.argv.slice(2).map((path) => resolve(path));
if (checkout === undefined || out === undefined) throw new Error("usage: build.ts <checkout> <output folder>");
const app = join(checkout, "apps/app");
const fileOf = (base: string) =>
  [".web.tsx", ".web.ts", ".tsx", ".ts", "/index.ts"].map((extension) => base + extension).find(existsSync);

const result = await Bun.build({
  define: { __DEV__: "false", "process.env.EXPO_OS": '"web"', "process.env.NODE_ENV": '"development"' },
  entrypoints: [join(import.meta.dir, "entry.tsx")],
  outdir: out,
  plugins: [
    {
      name: "web",
      setup(build) {
        build.onResolve({ filter: /^app-source\// }, (args) => ({
          path: fileOf(join(app, "src", args.path.slice("app-source/".length))) as string,
        }));
        build.onResolve({ filter: /^react-native$/ }, () => ({ path: Bun.resolveSync("react-native-web", app) }));
        build.onResolve({ filter: /^react-native-svg$/ }, () => ({ path: join(app, "test/fixtures/svgStandIn.ts") }));
        build.onResolve({ filter: /^(react|react-dom)(\/.*)?$/ }, (args) => ({ path: Bun.resolveSync(args.path, app) }));
        build.onResolve({ filter: /^\./ }, (args) => {
          const path = fileOf(resolve(dirname(args.importer), args.path));
          return path === undefined ? undefined : { path };
        });
      },
    },
  ],
  target: "browser",
});
if (!result.success) throw new Error(result.logs.join("\n"));
await Bun.write(
  join(out, "index.html"),
  '<!doctype html><meta charset="utf-8"><body style="margin:0"><div id="root"></div><script type="module" src="./entry.js"></script>',
);
