// Asks electron-updater's own GitHub provider which release it picks, from a made-up release feed; no network.
const { createRequire } = require("node:module");
const from = createRequire(process.argv[2] + "/package.json");
const { GitHubProvider } = from("./out/providers/GitHubProvider.js");
const semver = from("semver");
const feed = (tags) => `<feed xmlns="http://www.w3.org/2005/Atom">${tags.map((tag) => `<entry><title>${tag}</title><link href="https://github.com/o/r/releases/tag/${tag}"/><content>notes</content></entry>`).join("")}</feed>`;
const ask = async (running, tags) => {
  const updater = { allowPrerelease: true, channel: null, currentVersion: semver.parse(running), fullChangelog: false };
  const provider = new GitHubProvider({ owner: "o", provider: "github", repo: "r" }, updater, { executor: null, isUseMultipleRangeRequest: false, platform: "linux" });
  provider.httpRequest = async () => feed(tags);
  provider.executor = { request: async (options) => {
    const parts = options.path.split("/"); const file = parts.at(-1); const tag = parts.at(-2);
    if (!file.startsWith("latest")) { const { HttpError } = from("builder-util-runtime"); throw new HttpError(404); }
    return `version: ${tag}\nfiles:\n  - url: a.AppImage\n    sha512: x\npath: a.AppImage\nsha512: x\n`;
  } };
  try { return (await provider.getLatestVersion()).tag; } catch (error) { return `none (${error.code}) ${String(error.message).slice(0, 200)}`; }
};
(async () => {
  const tags = ["0.3.1-Experimental", "0.3.0-Experimental", "0.2.15-Pre-Alpha"];
  for (const running of ["0.2.15-Pre-Alpha", "0.3.0-Experimental"]) console.log(`running ${running} -> offered ${await ask(running, tags)}`);
})();
