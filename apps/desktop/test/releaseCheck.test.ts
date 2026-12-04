import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { installerNamesOf, tagRefusalsOf } from "../scripts/releaseCheck.ts";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const script = join(root, "apps", "desktop", "scripts", "check-release.ts");

/** Runs the check as the workflow does, and gives its exit code and what it printed. */
const check = (...args: string[]) => {
  const run = spawnSync(process.execPath, [script, ...args], {
    encoding: "utf8",
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
  });
  return { code: run.status, output: `${run.stdout}${run.stderr}` };
};

const digestOf = (content: string, encoding: "base64" | "hex") => createHash("sha512").update(content).digest(encoding);

/** A folder of release files as the workflow gathers them, with the checksums and update files naming `named`. */
const releaseFolder = (tag: string, named = tag) => {
  const folder = mkdtempSync(join(tmpdir(), "outlore-release-"));
  const contentOf = (index: number) => `installer ${index}`;
  const sums = installerNamesOf(tag).map((name, index) => {
    writeFileSync(join(folder, name), contentOf(index));
    return `${digestOf(contentOf(index), "hex")}  ${installerNamesOf(named)[index]}`;
  });
  writeFileSync(join(folder, "SHA512SUMS.txt"), `${sums.join("\n")}\n`);
  for (const [file, index] of [
    ["latest.yml", 2],
    ["latest-linux.yml", 3],
  ] as const) {
    const name = installerNamesOf(named)[index];
    const sha512 = digestOf(contentOf(index), "base64");
    const size = contentOf(index).length;
    writeFileSync(
      join(folder, file),
      `version: ${named}\nfiles:\n  - url: ${name}\n    sha512: ${sha512}\n    size: ${size}\npath: ${name}\nsha512: ${sha512}\nreleaseDate: '2026-12-03T20:40:00.000Z'\n`,
    );
  }
  return folder;
};

/** What GitHub is asked before the tag is checked, written where the script reads it. */
const answers = (releases: { isDraft: boolean; tagName: string }[], tags: string[]) => {
  const folder = mkdtempSync(join(tmpdir(), "outlore-release-answers-"));
  writeFileSync(join(folder, "releases.json"), JSON.stringify(releases));
  writeFileSync(join(folder, "tags.txt"), tags.map((tag) => `refs/tags/${tag}\n`).join(""));
  return [join(folder, "releases.json"), join(folder, "tags.txt")];
};

const published = (tagName: string) => ({ isDraft: false, tagName });

describe("checking the files before they are published", () => {
  it("passes a folder whose names, checksums and update files are those of the tag", () => {
    expect(check("files", "0.3.1-Experimental", releaseFolder("0.3.1-Experimental"))).toEqual({
      code: 0,
      output: "The release check passed.\n",
    });
  });

  it("refuses the renamed release: files named Experimental, checksums and update files naming Alpha", () => {
    const { code, output } = check("files", "0.3.0-Experimental", releaseFolder("0.3.0-Experimental", "0.3.0-Alpha"));
    expect(code).toBe(1);
    expect(output).toContain("SHA512SUMS.txt does not list Outlore-0.3.0-Experimental-android.apk.");
    expect(output).toContain("SHA512SUMS.txt lists Outlore-0.3.0-Alpha-android.apk, which is not an installer");
    expect(output).toContain("latest.yml is of version 0.3.0-Alpha, not 0.3.0-Experimental.");
    expect(output).toContain("latest-linux.yml names Outlore-0.3.0-Alpha-linux-x86_64.AppImage");
  });

  it("refuses files of another release than the tag", () => {
    const { code, output } = check("files", "0.3.1-Experimental", releaseFolder("0.3.0-Experimental"));
    expect(code).toBe(1);
    expect(output).toContain("Outlore-0.3.1-Experimental-mac-arm64.dmg is missing.");
    expect(output).toContain("Outlore-0.3.0-Experimental-mac-arm64.dmg is not a file of release 0.3.1-Experimental.");
  });

  it("refuses an installer that is not the one the checksums and the update file describe", () => {
    const folder = releaseFolder("0.3.1-Experimental");
    writeFileSync(join(folder, "Outlore-0.3.1-Experimental-win-x64.exe"), "another build");
    const { code, output } = check("files", "0.3.1-Experimental", folder);
    expect(code).toBe(1);
    expect(output).toContain("SHA512SUMS.txt lists another SHA-512 for Outlore-0.3.1-Experimental-win-x64.exe.");
    expect(output).toContain("latest.yml gives another SHA-512");
    expect(output).toContain("latest.yml gives another size");
  });
});

describe("checking the draft before it is published", () => {
  const draft = (folder: string, extra: { name: string; size: number }[] = []) => {
    const names = [...installerNamesOf("0.3.1-Experimental"), "latest.yml", "latest-linux.yml", "SHA512SUMS.txt"];
    const assets = [...names.map((name) => ({ name, size: readFileSync(join(folder, name)).length })), ...extra];
    const file = join(mkdtempSync(join(tmpdir(), "outlore-release-draft-")), "release.json");
    writeFileSync(file, JSON.stringify({ assets }));
    return file;
  };

  it("passes a draft holding exactly the files built", () => {
    const folder = releaseFolder("0.3.1-Experimental");
    expect(check("assets", "0.3.1-Experimental", folder, draft(folder)).code).toBe(0);
  });

  it("refuses a draft holding a file left from another name", () => {
    const folder = releaseFolder("0.3.1-Experimental");
    const left = draft(folder, [{ name: "Outlore-0.3.1-Alpha-android.apk", size: 3 }]);
    const { code, output } = check("assets", "0.3.1-Experimental", folder, left);
    expect(code).toBe(1);
    expect(output).toContain("holds Outlore-0.3.1-Alpha-android.apk");
  });
});

describe("checking the tag", () => {
  const tags = ["0.2.15-Pre-Alpha", "0.3.0-Alpha", "0.3.0-Experimental"];

  it("refuses a release that is already published, saying why and what to do", () => {
    const { code, output } = check("tag", "0.3.0-Experimental", ...answers([published("0.3.0-Experimental")], tags));
    expect(code).toBe(1);
    expect(output).toContain("Release 0.3.0-Experimental is already published");
    expect(output).toContain("raise the number");
  });

  it("refuses a new word on a number already taken, even one that sorts higher", () => {
    for (const tag of ["0.3.0-Zeta", "0.3.0", "0.2.16-Pre-Alpha"]) {
      expect(tagRefusalsOf({ releases: [], tag, tags: [...tags, tag] }), tag).toEqual([
        expect.stringContaining("is not raised"),
      ]);
    }
  });

  it("counts a published release whose tag is gone", () => {
    const refusals = tagRefusalsOf({ releases: [published("0.4.0")], tag: "0.3.1", tags: [...tags, "0.3.1"] });
    expect(refusals).toEqual([expect.stringContaining("0.4.0 already uses 0.4.0")]);
  });

  it("counts a draft made on GitHub's pages, which has no tag yet", () => {
    const releases = [{ isDraft: true, tagName: "0.4.0" }];
    expect(tagRefusalsOf({ releases, tag: "0.3.1", tags: [...tags, "0.3.1"] })).toEqual([
      expect.stringContaining("the draft release 0.4.0 already uses 0.4.0"),
    ]);
  });

  it("passes a raised number, resuming its own draft", () => {
    const releases = [published("0.2.15-Pre-Alpha"), { isDraft: true, tagName: "0.3.1-Experimental" }];
    expect(check("tag", "0.3.1-Experimental", ...answers(releases, [...tags, "0.3.1-Experimental"])).code).toBe(0);
  });

  it("refuses a tag that is not a release number", () => {
    expect(tagRefusalsOf({ releases: [], tag: "v0.3.1", tags: [] })).toEqual([
      expect.stringContaining("not a release number"),
    ]);
  });

  it("refuses a list of tags that lacks the tag itself", () => {
    expect(check("tag", "0.3.1", ...answers([], [])).output).toContain("does not hold 0.3.1");
  });

  it("puts an answer of GitHub it cannot read on the run's summary page", () => {
    const [releases = "", listed = ""] = answers([], ["0.3.1"]);
    writeFileSync(releases, "{}");
    expect(check("tag", "0.3.1", releases, listed)).toEqual({
      code: 1,
      output: "::error::GitHub's release list could not be read.\n",
    });
  });
});

describe("publishing a release", () => {
  const workflow = readFileSync(join(root, ".github", "workflows", "package.yml"), "utf8");
  const jobOf = (name: string, next: string) =>
    workflow.slice(workflow.indexOf(`\n  ${name}:`), workflow.indexOf(`\n  ${next}:`));

  it("checks the tag before building", () => {
    expect(jobOf("check", "package")).toContain('check-release.ts tag "$RELEASE_TAG"');
  });

  it("checks the tag, the files and the draft before the release is public", () => {
    const releaseJob = jobOf("release", "relay");
    const steps = [
      'check-release.ts tag "$RELEASE_TAG"',
      'check-release.ts files "$RELEASE_TAG" installers',
      "gh release upload",
      'check-release.ts assets "$RELEASE_TAG" installers',
      "--draft=false",
    ].map((step) => releaseJob.indexOf(step));
    expect(steps.every((at) => at >= 0)).toBe(true);
    expect(steps).toEqual([...steps].sort((left, right) => left - right));
  });
});
