import {
  checksumsOf,
  compareVersions,
  parseVersion,
  sumsFileName,
} from "../../../packages/contracts/src/releaseChoice.ts";

// What the release workflow checks before it publishes (app-updates, Publishing a release). Renaming 0.3.0-Alpha to
// 0.3.0-Experimental left files whose checksums and update files still named the Alpha ones, so every updater failed
// (CHG-0970 and after). Every answer is a list of refusals in plain words, empty when the release may go on.

/** A file of the release as it lies on the machine that publishes: its size and both spellings of its SHA-512. */
export type ReleaseFile = {
  readonly base64: string;
  readonly hex: string;
  readonly size: number;
  /** The content of a checksum or update file; null for an installer. */
  readonly text: string | null;
};

/** The installers a release holds, named as `electron-builder.yml` and the workflow's Android job name them. */
export const installerNamesOf = (number: string) => [
  `Outlore-${number}-mac-arm64.dmg`,
  `Outlore-${number}-mac-x64.dmg`,
  `Outlore-${number}-win-x64.exe`,
  `Outlore-${number}-linux-x86_64.AppImage`,
  `Outlore-${number}-android.apk`,
];

/** The update files `electron-updater` reads, and the installer each one must name. */
const updateFilesOf = (number: string) => [
  { installer: `Outlore-${number}-win-x64.exe`, name: "latest.yml" },
  { installer: `Outlore-${number}-linux-x86_64.AppImage`, name: "latest-linux.yml" },
];

/** Every file a release carries. */
export const releaseFileNamesOf = (number: string) => [
  ...installerNamesOf(number),
  ...updateFilesOf(number).map((file) => file.name),
  sumsFileName,
];

const releaseTagPattern = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

const coreOf = (core: readonly number[]) => core.join(".");

/**
 * Whether the tag may be released at all: it names a release, no published release has it, and its number is higher
 * than that of every other tag and release, drafts included: one made on GitHub's pages has no tag until it is
 * published. The stage word after the number never counts, since for one number the words sort by the alphabet.
 */
export const tagRefusalsOf = ({
  releases,
  tag,
  tags,
}: {
  releases: readonly { readonly isDraft: boolean; readonly tagName: string }[];
  tag: string;
  tags: readonly string[];
}): string[] => {
  const version = releaseTagPattern.test(tag) ? parseVersion(tag) : null;
  if (version === null)
    return [`The tag ${tag} is not a release number such as 0.3.1 or 0.3.1-Experimental (no leading v).`];
  const published = releases.filter((release) => !release.isDraft).map((release) => release.tagName);
  if (published.includes(tag))
    return [
      `Release ${tag} is already published, so nothing was uploaded or changed. A published release is never renamed, re-uploaded or published twice: raise the number, tag that, and push the new tag.`,
    ];
  const number = { ...version, prerelease: [] };
  const drafts = releases.filter((release) => release.isDraft).map((release) => release.tagName);
  // A draft of this very tag is a run to resume.
  const taken = [...new Set([...tags, ...published, ...drafts])]
    .filter((other) => other !== tag)
    .flatMap((other) => {
      const found = parseVersion(other);
      return found === null || compareVersions({ ...found, prerelease: [] }, number) < 0 ? [] : [{ found, other }];
    })
    .sort((left, right) => compareVersions(right.found, left.found));
  const [highest] = taken;
  if (highest === undefined) return [];
  const isDraftOnly = !tags.includes(highest.other) && !published.includes(highest.other);
  return [
    `The number of ${tag} is not raised: ${isDraftOnly ? "the draft release " : ""}${highest.other} already uses ${coreOf(highest.found.core)}. Every release takes a higher number than all before it, whatever the word after it.${isDraftOnly ? " If that draft is not to be published, delete it on GitHub." : ""}`,
  ];
};

const checksumRefusalsOf = (number: string, files: ReadonlyMap<string, ReleaseFile>) => {
  const text = files.get(sumsFileName)?.text;
  if (text === undefined || text === null) return [];
  const listed = checksumsOf(text);
  const installers = installerNamesOf(number);
  return [
    ...installers.flatMap((name) => {
      const file = files.get(name);
      const hash = listed.get(name);
      if (hash === undefined) return [`${sumsFileName} does not list ${name}.`];
      return file === undefined || file.hex === hash ? [] : [`${sumsFileName} lists another SHA-512 for ${name}.`];
    }),
    ...[...listed.keys()]
      .filter((name) => !installers.includes(name))
      .map((name) => `${sumsFileName} lists ${name}, which is not an installer of release ${number}.`),
  ];
};

/** The values an update file gives under a key, at any depth, without the quotes YAML may put around them. */
const valuesOf = (text: string, key: string) =>
  [...text.matchAll(new RegExp(`^[ \\t]*(?:- )?${key}:[ \\t]*(.*?)[ \\t\\r]*$`, "gm"))].map((match) =>
    (match[1] ?? "").replace(/^(['"])(.*)\1$/, "$2"),
  );

const updateFileRefusalsOf = (number: string, files: ReadonlyMap<string, ReleaseFile>) =>
  updateFilesOf(number).flatMap(({ installer, name }) => {
    const text = files.get(name)?.text;
    if (text === undefined || text === null) return [];
    const refusals: string[] = [];
    const [version] = valuesOf(text, "version");
    if (version !== number) refusals.push(`${name} is of version ${version ?? "none"}, not ${number}.`);
    for (const key of ["url", "path"]) {
      const named = valuesOf(text, key);
      if (named.length === 0) refusals.push(`${name} gives no ${key}.`);
      for (const other of named.filter((value) => value !== installer))
        refusals.push(`${name} names ${other}, not ${installer}.`);
    }
    const file = files.get(installer);
    const hashes = valuesOf(text, "sha512");
    if (hashes.length === 0) refusals.push(`${name} gives no SHA-512.`);
    if (file !== undefined && hashes.some((hash) => hash !== file.base64))
      refusals.push(`${name} gives another SHA-512 than that of ${installer}.`);
    if (file !== undefined && valuesOf(text, "size").some((size) => Number(size) !== file.size))
      refusals.push(`${name} gives another size than that of ${installer}.`);
    return refusals;
  });

/** Whether the files to upload are those of the tag: their names, the checksums, and the update files. */
export const folderRefusalsOf = (tag: string, files: ReadonlyMap<string, ReleaseFile>): string[] => {
  const expected = releaseFileNamesOf(tag);
  return [
    ...expected
      .filter((name) => (files.get(name)?.size ?? 0) === 0)
      .map((name) => `${name} is ${files.has(name) ? "empty" : "missing"}.`),
    ...[...files.keys()]
      .filter((name) => !expected.includes(name))
      .map((name) => `${name} is not a file of release ${tag}.`),
    ...checksumRefusalsOf(tag, files),
    // An update file names its installer twice: one refusal says it once.
    ...new Set(updateFileRefusalsOf(tag, files)),
  ];
};

/**
 * Whether the draft holds exactly the files just checked, by name and size, before it is published: a draft that was
 * renamed or resumed can keep files an earlier run left.
 */
export const assetRefusalsOf = (
  tag: string,
  files: ReadonlyMap<string, ReleaseFile>,
  assets: readonly { readonly name: string; readonly size: number }[],
): string[] => [
  ...assets
    .filter((asset) => !files.has(asset.name))
    .map((asset) => `The draft of ${tag} holds ${asset.name}, which is not a file of this release: delete it there.`),
  ...[...files].flatMap(([name, file]) => {
    const asset = assets.find((candidate) => candidate.name === name);
    if (asset === undefined) return [`The draft of ${tag} lacks ${name}.`];
    return asset.size === file.size ? [] : [`The draft of ${tag} holds ${name} with another size than the file built.`];
  }),
];
