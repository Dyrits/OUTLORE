import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// A cycle among the Companion editors makes `bun run dev` print a "Require cycle" warning, and leaves a module reading
// another that has not finished loading. Only imports that run count: `import type` is erased.
const folder = join(import.meta.dirname, "../../src/editors");
const sources = readdirSync(folder).filter((name) => /\.tsx?$/.test(name));
const stemOf = (name: string) => name.replace(/\.tsx?$/, "");
const stems = new Set(sources.map(stemOf));

const importsOf = (name: string): string[] => {
  const text = readFileSync(join(folder, name), "utf8");
  const found = [...text.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+"\.\/([\w.]+)";/gms)];
  return found.map((match) => match[1] as string).filter((stem) => stems.has(stem));
};
const graph = new Map(sources.map((name) => [stemOf(name), importsOf(name)]));

const cycleFrom = (start: string): string[] | null => {
  const walk = (stem: string, path: string[]): string[] | null => {
    if (stem === start && path.length > 0) return [...path, stem];
    if (path.includes(stem)) return null;
    for (const next of graph.get(stem) ?? []) {
      const found = walk(next, [...path, stem]);
      if (found !== null) return found;
    }
    return null;
  };
  return walk(start, []);
};

describe("the Companion editors' imports", () => {
  it("read the files they import, so the graph is not empty", () => {
    expect(graph.get("presetChainRows")).toContain("runnerPanel");
  });

  it("form no cycle", () => {
    const cycles = [...graph.keys()].map(cycleFrom).filter((path) => path !== null);
    expect(cycles.map((path) => path?.join(" > "))).toEqual([]);
  });
});
