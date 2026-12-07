import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { CrestSvgError, cleanCrestSvg, crestArtModuleOf, crestIndexModuleOf, manifestEntriesOf } from "./crestSvg.ts";

// Turns the owner's Crest set into the app's two generated modules (decision record 0035). Usage:
//   bun apps/app/scripts/importCrests.ts <setFolder> <outFolder>
// The set is read only and treated as untrusted data: its files are parsed, never run. Write real output outside
// the repository first (for example `$TMPDIR/crests`); `apps/app/src/crest/art/` receives it only once the owner approves.

const [setFolder, outFolder] = process.argv.slice(2);
if (setFolder === undefined || outFolder === undefined) {
  console.error("Usage: bun apps/app/scripts/importCrests.ts <setFolder> <outFolder>");
  process.exit(2);
}

try {
  const entries = manifestEntriesOf(JSON.parse(readFileSync(join(setFolder, "manifest.json"), "utf8")));
  const art = new Map<number, string>();
  for (const entry of entries) {
    // Only the file's name is used, so a manifest cannot point outside the set's `svg/` folder.
    const file = join(setFolder, "svg", basename(entry.svg));
    try {
      art.set(entry.number, cleanCrestSvg(readFileSync(file, "utf8"), entry.number));
    } catch (error) {
      if (error instanceof CrestSvgError) throw new CrestSvgError(`${file}: ${error.message}`);
      throw error;
    }
  }
  mkdirSync(outFolder, { recursive: true });
  const artModule = crestArtModuleOf(art);
  const index = crestIndexModuleOf(entries);
  writeFileSync(join(outFolder, "crestArt.generated.ts"), artModule);
  writeFileSync(join(outFolder, "crestIndex.generated.ts"), index);
  console.log(`${entries.length} Crests written to ${outFolder}`);
  console.log(
    `crestArt.generated.ts ${Buffer.byteLength(artModule)} bytes, crestIndex.generated.ts ${Buffer.byteLength(index)} bytes`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
