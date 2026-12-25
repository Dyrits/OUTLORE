// Checks CHG-1065: the packaged window would find every face in a web export. Run: bun <this file> <export folder>
import { existsSync, statSync } from "node:fs";
import { appFileOf } from "../../../apps/desktop/src/appFiles.ts";
import { webFontFaces } from "../../../apps/app/src/foundation/webFontRules.ts";
const exported = process.argv[2] ?? "";
for (const { file } of webFontFaces) {
  const path = appFileOf(exported, `/fonts/${file}`);
  console.log(file, path !== null && existsSync(path) ? statSync(path).size : "MISSING");
}
