import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { installerNamesOf } from "../scripts/releaseCheck.ts";

// What the release check takes for granted about files it does not read when it runs.

const root = fileURLToPath(new URL("../../..", import.meta.url));
const read = (...path: string[]) => readFileSync(join(root, ...path), "utf8");

/** Every module a script loads, following its relative imports, and every other specifier any of them names. */
const importsOf = (path: string, seen = new Set<string>()): string[] => {
  if (seen.has(path)) return [];
  seen.add(path);
  const specifiers = [...readFileSync(path, "utf8").matchAll(/(?:\bfrom|^import)\s+"([^"]+)"/gm)].map(
    (match) => match[1] ?? "",
  );
  return specifiers.flatMap((specifier) =>
    specifier.startsWith(".") ? importsOf(resolve(dirname(path), specifier), seen) : [specifier],
  );
};

describe("naming the installers", () => {
  const number = "0.3.1-Experimental";

  it("expects the desktop installers under the names electron-builder gives them", () => {
    const builder = read("apps", "desktop", "electron-builder.yml");
    const [, product = ""] = /^productName: (.+)$/m.exec(builder) ?? [];
    const [, template = ""] = /^artifactName: "(.+)"$/m.exec(builder) ?? [];
    const built = [
      { arch: "arm64", ext: "dmg", os: "mac" },
      { arch: "x64", ext: "dmg", os: "mac" },
      { arch: "x64", ext: "exe", os: "win" },
      // electron-builder spells the Linux x64 AppImage's architecture this way.
      { arch: "x86_64", ext: "AppImage", os: "linux" },
    ].map((target) =>
      Object.entries({ ...target, productName: product, version: number }).reduce(
        (name, [key, value]) => name.replace(`\${${key}}`, value),
        template,
      ),
    );
    expect(installerNamesOf(number).filter((name) => !name.endsWith(".apk"))).toEqual(built);
  });

  it("expects the APK under the name the workflow's Android job gives it", () => {
    const [, named = ""] = /name="(Outlore-\$\(node [^\n]+\)-android\.apk)"/.exec(
      read(".github", "workflows", "package.yml"),
    ) ?? [""];
    expect(installerNamesOf(number)).toContain(named.replace(/\$\(node .+\)/, number));
  });
});

describe("running the release check without installed packages", () => {
  it("loads nothing but its own files and Node's modules", () => {
    const imports = importsOf(join(root, "apps", "desktop", "scripts", "check-release.ts"));
    expect(imports).toContain("node:fs");
    expect(imports.filter((specifier) => !specifier.startsWith("node:"))).toEqual([]);
  });
});
