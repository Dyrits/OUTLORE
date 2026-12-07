import { mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, join, sep } from "node:path";
import { crestArtModuleOf, crestIndexModuleOf, type ManifestEntry, manifestEntriesOf } from "./crestModules.ts";
import { CrestSvgError, cleanCrestSvg } from "./crestSvg.ts";

/** What an import wrote. */
export type CrestImportResult = { readonly artBytes: number; readonly count: number; readonly indexBytes: number };

const failureNaming = (path: string, error: unknown): unknown =>
  error instanceof CrestSvgError ? new CrestSvgError(`${path}: ${error.message}`) : error;

/** The real path of a Crest's file, which must lie inside the set's real `svg/` folder, itself inside the set: a link out of either is refused. */
const containedPathOf = (setFolder: string, entry: ManifestEntry): string => {
  // Only the file's name is used, so a manifest cannot point outside the set's `svg/` folder.
  const folder = realpathSync(join(setFolder, "svg"));
  if (!folder.startsWith(`${realpathSync(setFolder)}${sep}`))
    throw new CrestSvgError(`the svg folder is a link to ${folder}, outside the set`);
  const real = realpathSync(join(folder, basename(entry.svg)));
  if (!real.startsWith(`${folder}${sep}`))
    throw new CrestSvgError(`the file is a link to ${real}, outside the svg folder`);
  return real;
};

const cleanedEntry = (setFolder: string, entry: ManifestEntry): string => {
  const path = join(setFolder, "svg", basename(entry.svg));
  try {
    return cleanCrestSvg(readFileSync(containedPathOf(setFolder, entry), "utf8"), entry.number);
  } catch (error) {
    throw failureNaming(path, error);
  }
};

/** Reads the set's `manifest.json` and `svg/` folder (never its `png/`) and writes the two generated modules into `outFolder`. */
export const importCrestSet = (setFolder: string, outFolder: string): CrestImportResult => {
  const manifestPath = join(setFolder, "manifest.json");
  let entries: ReadonlyArray<ManifestEntry>;
  try {
    entries = manifestEntriesOf(JSON.parse(readFileSync(manifestPath, "utf8")));
  } catch (error) {
    throw failureNaming(manifestPath, error);
  }
  const art = new Map(entries.map((entry) => [entry.number, cleanedEntry(setFolder, entry)]));
  const artModule = crestArtModuleOf(art);
  const indexModule = crestIndexModuleOf(entries);
  mkdirSync(outFolder, { recursive: true });
  writeFileSync(join(outFolder, "crestArt.generated.ts"), artModule);
  writeFileSync(join(outFolder, "crestIndex.generated.ts"), indexModule);
  return { artBytes: Buffer.byteLength(artModule), count: entries.length, indexBytes: Buffer.byteLength(indexModule) };
};
