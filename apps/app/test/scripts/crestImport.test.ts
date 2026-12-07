import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { importCrestSet } from "../../scripts/crestImport";

const svg =
  '<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="a"/></defs><circle r="4" fill="url(#a)"/></svg>';

type FakeSet = { readonly out: string; readonly set: string };

// A real set folder in a temporary folder, with made-up Crests.
const fakeSetOf = (manifest: unknown, files: Readonly<Record<string, string>>): FakeSet => {
  const root = mkdtempSync(join(tmpdir(), "crests-"));
  const set = join(root, "set");
  mkdirSync(join(set, "svg"), { recursive: true });
  mkdirSync(join(set, "png"));
  writeFileSync(join(set, "manifest.json"), JSON.stringify(manifest));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(set, "svg", name), text);
  writeFileSync(join(set, "png", "001.png"), "not read");
  return { out: join(root, "out"), set };
};

const entries = [
  { family: "Test", id: 1, name: "One", shape: "Round", svg: "svg/001.svg", symbol: "Dot" },
  { family: "Test", id: 2, name: "Two", shape: "Shield", svg: "svg/002.svg", symbol: "Bar" },
];

describe("importing a Crest set", () => {
  it("writes the art and the index of every entry", () => {
    const { out, set } = fakeSetOf(entries, { "001.svg": svg, "002.svg": svg });
    const result = importCrestSet(set, out);
    expect(result.count).toBe(2);
    expect(readFileSync(join(out, "crestArt.generated.ts"), "utf8")).toContain('id=\\"c2-a\\"');
    expect(readFileSync(join(out, "crestIndex.generated.ts"), "utf8")).toContain('name: "Two"');
  });

  it("writes only the two generated modules and never reads the png folder", () => {
    const { out, set } = fakeSetOf(entries, { "001.svg": svg, "002.svg": svg });
    importCrestSet(set, out);
    expect(readdirSync(out).toSorted()).toEqual(["crestArt.generated.ts", "crestIndex.generated.ts"]);
  });

  it("reports the size of each module", () => {
    const { out, set } = fakeSetOf(entries, { "001.svg": svg, "002.svg": svg });
    const result = importCrestSet(set, out);
    expect(result.artBytes).toBe(Buffer.byteLength(readFileSync(join(out, "crestArt.generated.ts"), "utf8")));
    expect(result.indexBytes).toBe(Buffer.byteLength(readFileSync(join(out, "crestIndex.generated.ts"), "utf8")));
  });

  it("names the file of a Crest it refuses", () => {
    const { out, set } = fakeSetOf(entries, { "001.svg": svg, "002.svg": "<svg><script/></svg>" });
    expect(() => importCrestSet(set, out)).toThrow(join(set, "svg", "002.svg"));
  });

  it("names the manifest when an entry is wrong", () => {
    const { out, set } = fakeSetOf([{ ...entries[0], name: "" }], { "001.svg": svg });
    expect(() => importCrestSet(set, out)).toThrow(join(set, "manifest.json"));
  });

  it("reads a Crest's file by its name alone, whatever path the manifest gives", () => {
    const { out, set } = fakeSetOf([{ ...entries[0], svg: "../../outside/001.svg" }], { "001.svg": svg });
    expect(importCrestSet(set, out).count).toBe(1);
  });

  it("writes nothing when a Crest is refused", () => {
    const { out, set } = fakeSetOf(entries, { "001.svg": svg, "002.svg": "<svg><use/></svg>" });
    expect(() => importCrestSet(set, out)).toThrow("<use>");
    expect(() => readdirSync(out)).toThrow();
  });

  it("refuses a Crest's file that is a link to a file outside the set", () => {
    const { out, set } = fakeSetOf([entries[0]], {});
    const outside = join(set, "..", "private.svg");
    writeFileSync(outside, svg);
    symlinkSync(outside, join(set, "svg", "001.svg"));
    expect(() => importCrestSet(set, out)).toThrow("outside the svg folder");
  });

  it("refuses an svg folder that is a link to a folder outside the set", () => {
    const { out, set } = fakeSetOf([entries[0]], {});
    const elsewhere = join(set, "..", "elsewhere");
    mkdirSync(elsewhere);
    writeFileSync(join(elsewhere, "001.svg"), svg);
    renameSync(join(set, "svg"), join(set, "svg-original"));
    symlinkSync(elsewhere, join(set, "svg"));
    expect(() => importCrestSet(set, out)).toThrow("outside the set");
  });

  it("reads a Crest's file that is a link to another file of the svg folder", () => {
    const { out, set } = fakeSetOf([entries[0]], { "shared.svg": svg });
    symlinkSync(join(set, "svg", "shared.svg"), join(set, "svg", "001.svg"));
    expect(importCrestSet(set, out).count).toBe(1);
  });
});
