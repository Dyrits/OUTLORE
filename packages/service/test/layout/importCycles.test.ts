import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// Files that import each other cannot be read, tested, or moved apart, and whichever loads first reads the other
// before it has finished loading. Only imports that run count: `import type` and `export type` are erased.
const sourceFolder = join(import.meta.dirname, "../../src");
const sources = readdirSync(sourceFolder, { encoding: "utf8", recursive: true })
  .filter((path) => path.endsWith(".ts") && !path.endsWith(".d.ts"))
  .map((path) => join(sourceFolder, path));

const isErased = (statement: ts.ImportDeclaration | ts.ExportDeclaration) =>
  ts.isImportDeclaration(statement)
    ? statement.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword
    : statement.isTypeOnly;

/** The source files a file loads when it runs. */
const importsOf = (path: string) =>
  ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest).statements.flatMap((statement) => {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) return [];
    const specifier = statement.moduleSpecifier;
    if (specifier === void 0 || !ts.isStringLiteral(specifier) || isErased(statement)) return [];
    if (!specifier.text.startsWith(".")) return [];
    return [resolve(dirname(path), specifier.text)];
  });

/** The groups of files that reach each other through their imports (Tarjan's strongly connected components). */
const cyclesOf = (graph: ReadonlyMap<string, ReadonlyArray<string>>) => {
  const visited = new Map<string, number>();
  const stack: Array<string> = [];
  const cycles: Array<Array<string>> = [];
  const walk = (path: string): number => {
    const order = visited.size;
    visited.set(path, order);
    stack.push(path);
    let lowest = order;
    for (const next of graph.get(path) ?? []) {
      const seen = visited.get(next);
      if (seen === void 0) lowest = Math.min(lowest, walk(next));
      else if (stack.includes(next)) lowest = Math.min(lowest, seen);
    }
    if (lowest === order) {
      const group = stack.splice(stack.indexOf(path));
      if (group.length > 1) cycles.push(group.map((member) => relative(sourceFolder, member)).sort());
    }
    return lowest;
  };
  for (const path of graph.keys()) if (!visited.has(path)) walk(path);
  return cycles;
};

const graph = new Map(sources.map((path) => [path, importsOf(path)]));

describe("checking the service's imports", () => {
  it("reads the files each file imports, so the graph is not empty", () => {
    expect(graph.get(join(sourceFolder, "work/threads.ts"))).toContain(join(sourceFolder, "work/turnRunner.ts"));
  });

  // A specifier that is not a source file as written (`./x.js`, a folder) would end the walk there and hide a cycle.
  it("reads every relative import as a source file", () => {
    expect([...graph.values()].flat().filter((target) => !graph.has(target))).toEqual([]);
  });

  it("finds no cycle between files", () => {
    expect(cyclesOf(graph)).toEqual([]);
  });
});
