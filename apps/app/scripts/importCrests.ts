import { importCrestSet } from "./crestImport.ts";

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
  const { artBytes, count, indexBytes } = importCrestSet(setFolder, outFolder);
  console.log(`${count} Crests written to ${outFolder}`);
  console.log(`crestArt.generated.ts ${artBytes} bytes, crestIndex.generated.ts ${indexBytes} bytes`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
