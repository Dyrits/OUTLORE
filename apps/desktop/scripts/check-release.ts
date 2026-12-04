// The release workflow's checks, run before anything is published (releaseCheck.ts):
//   bun apps/desktop/scripts/check-release.ts tag <tag> <releases.json> <tags.txt>
//   bun apps/desktop/scripts/check-release.ts files <tag> <folder>
//   bun apps/desktop/scripts/check-release.ts assets <tag> <folder> <release.json>
// `releases.json` is `gh release list --json tagName,isDraft`, `tags.txt` one tag or `refs/tags/<tag>` a line, and
// `release.json` is `gh release view <tag> --json assets`. Each refusal is printed and the run fails.
import { createHash } from "node:crypto";
import { createReadStream, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
// The release job runs this without installing packages, so neither these files nor what they import may need one.
import { isRecord } from "../../../packages/contracts/src/objects.ts";
import { assetRefusalsOf, folderRefusalsOf, type ReleaseFile, tagRefusalsOf } from "./releaseCheck.ts";

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));

/** A list read from GitHub's answer; anything of another shape stops the run rather than passing as empty. */
const listOf = <Item>(value: unknown, isItem: (item: unknown) => item is Item, what: string): Item[] => {
  if (!Array.isArray(value) || !value.every(isItem)) throw new Error(`GitHub's ${what} could not be read.`);
  return value;
};

const isRelease = (item: unknown): item is { isDraft: boolean; tagName: string } =>
  isRecord(item) && typeof item.isDraft === "boolean" && typeof item.tagName === "string";

const isAsset = (item: unknown): item is { name: string; size: number } =>
  isRecord(item) && typeof item.name === "string" && typeof item.size === "number";

const readFolder = async (folder: string) => {
  const files = new Map<string, ReleaseFile>();
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    const hash = createHash("sha512");
    for await (const chunk of createReadStream(path)) hash.update(chunk);
    const digest = hash.digest();
    files.set(name, {
      base64: digest.toString("base64"),
      hex: digest.toString("hex"),
      size: statSync(path).size,
      text: /\.(txt|yml)$/.test(name) ? readFileSync(path, "utf8") : null,
    });
  }
  return files;
};

const refusalsOf = async ([command, tag, first, second]: string[]): Promise<string[]> => {
  if (command === "tag" && tag !== undefined && first !== undefined && second !== undefined) {
    const tags = readFileSync(second, "utf8")
      .split("\n")
      .map((line) => line.trim().replace(/^refs\/tags\//, ""))
      .filter((line) => line !== "");
    // The tag being released is itself listed: an empty list means the question to GitHub went wrong.
    if (!tags.includes(tag)) return [`The list of tags does not hold ${tag}, so the numbers taken are unknown.`];
    return tagRefusalsOf({ releases: listOf(readJson(first), isRelease, "release list"), tag, tags });
  }
  if (command === "files" && tag !== undefined && first !== undefined)
    return folderRefusalsOf(tag, await readFolder(first));
  if (command === "assets" && tag !== undefined && first !== undefined && second !== undefined) {
    const release = readJson(second);
    const assets = listOf(isRecord(release) ? release.assets : null, isAsset, "file list");
    return assetRefusalsOf(tag, await readFolder(first), assets);
  }
  return ["Usage: check-release.ts tag|files|assets <tag> <paths…> (see the file's first lines)."];
};

// A list or folder that cannot be read refuses the release too, with its reason on the summary page.
const refusals = await refusalsOf(process.argv.slice(2)).catch((error: Error) => [error.message]);
// GitHub shows a line that starts with `::error::` on the run's summary page.
for (const refusal of refusals) console.error(`::error::${refusal}`);
if (refusals.length > 0) process.exitCode = 1;
else console.log("The release check passed.");
