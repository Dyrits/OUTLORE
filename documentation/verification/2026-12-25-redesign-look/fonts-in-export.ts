// Checks CHG-1065: the packaged window would find every face in a web export. Run: bun <this file> <export folder>
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { appFileOf } from "../../../apps/desktop/src/appFiles.ts";
import { webFontFaces } from "../../../apps/app/src/foundation/webFontRules.ts";
const [, , folder] = process.argv;
if (folder === undefined) throw new Error("Give the folder of the web export.");
// appFileOf compares the joined path with its root as written, so the root is made absolute and plain first.
const exported = resolve(folder);
for (const { file } of webFontFaces) {
  const path = appFileOf(exported, `/fonts/${file}`);
  console.log(file, path !== null && existsSync(path) ? statSync(path).size : "MISSING");
}
