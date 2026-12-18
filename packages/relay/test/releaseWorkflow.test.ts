import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The release pipeline also puts the relay Worker and the web app online (CHG-0289), so a browser's page and the
// installed app come from the same tag. These read the workflow's text; the run itself is GitHub's.

const workflow = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", ".github", "workflows", "package.yml"),
  "utf8",
);
const job = workflow.slice(workflow.indexOf("\n  relay:"));
const checkJob = workflow.slice(workflow.indexOf("\n  check:"), workflow.indexOf("\n  package:"));

describe("the release workflow's check job", () => {
  it("builds the web export, so a broken export fails before a tag, not after the release is public (ST-H-01)", () => {
    expect(checkJob).toContain("bun run site");
    expect(checkJob).not.toContain("wrangler");
  });
});

describe("the release workflow's installer job", () => {
  const packageJob = workflow.slice(workflow.indexOf("\n  package:"), workflow.indexOf("\n  android:"));

  it("stamps the tag into the app's release before the screens are exported, so the window knows its own release (Update host)", () => {
    const stamp = packageJob.indexOf("apps/app/package.json");
    expect(stamp).toBeGreaterThan(-1);
    expect(packageJob).toContain("RELEASE_TAG");
    expect(stamp).toBeLessThan(packageJob.indexOf("bun run package"));
  });
});

describe("the release workflow's publish step", () => {
  const releaseJob = workflow.slice(workflow.indexOf("\n  release:"), workflow.indexOf("\n  relay:"));

  it("uploads the Outlore installers and update files only, with no copy under the former Iskios name (SP-H-13)", () => {
    expect(releaseJob).toContain("gh release upload");
    expect(releaseJob).not.toContain("Iskios");
    expect(releaseJob).not.toContain("legacy");
  });
});

describe("the release workflow's relay job", () => {
  it("exists, and runs only for a pushed tag, after the installers are published", () => {
    expect(workflow).toContain("\n  relay:");
    expect(job).toMatch(/needs: release/);
    expect(job).toMatch(/if: github\.event_name == 'push' && github\.ref_type == 'tag'/);
  });

  it("stamps the tag into the web app's release, so the page and the installed app agree", () => {
    expect(job).toContain("apps/app/package.json");
    expect(job).toContain("RELEASE_TAG");
  });

  it("builds the site and deploys the Worker with the repository's Cloudflare secrets, from a pinned Wrangler", () => {
    expect(job).toContain("bun run site");
    expect(job).toMatch(/wrangler@\d+\.\d+\.\d+ deploy/);
    expect(job).toContain("secrets.CLOUDFLARE_API_TOKEN");
    expect(job).toContain("secrets.CLOUDFLARE_ACCOUNT_ID");
  });

  it("checks the live address answers with the page and the relay's room route", () => {
    expect(job).toContain("https://outlore.dyrits.workers.dev");
    expect(job).toContain("<title>Outlore</title>");
  });

  it("holds no write permission and no token in the text", () => {
    expect(job).not.toMatch(/contents: write/);
    expect(job).not.toMatch(/CLOUDFLARE_API_TOKEN: [^$\s]/);
  });
});
