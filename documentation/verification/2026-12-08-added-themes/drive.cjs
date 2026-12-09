// ELECTRON_RUN_AS_NODE= electron drive.cjs <folder that build.ts wrote>
// Writes swatches.png and the gallery of every theme in both Looks.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const folder = path.resolve(process.argv[2]);
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "added-themes-")));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const main = async () => {
  app.dock?.hide();
  const window = new BrowserWindow({ width: 976, height: 900, show: false, useContentSize: true, webPreferences: { offscreen: true } });
  const errors = [];
  window.webContents.on("console-message", (event) => { if (event.level === "error") errors.push(event.message.slice(0, 200)); });
  for (const [name, search, width, height] of [
    ["swatches.png", { view: "swatches" }, 976, 940],
    ["gallery-dark.png", { view: "gallery", look: "Dark" }, 560, 348],
    ["gallery-light.png", { view: "gallery", look: "Light" }, 560, 348],
  ]) {
    window.setContentSize(width, height);
    await window.loadFile(path.join(folder, "index.html"), { query: search });
    await wait(900);
    const size = await window.webContents.executeJavaScript("[document.body.scrollWidth, document.body.scrollHeight]");
    fs.writeFileSync(path.join(folder, name), (await window.webContents.capturePage()).toPNG());
    console.log(name, "content", size.join("x"));
  }
  console.log("errors", errors.length, errors.join("\n"));
  app.quit();
};
setTimeout(() => { console.log("TIMEOUT"); app.exit(2); }, 60000);
app.whenReady().then(main).catch((error) => { console.log("FAILED: " + error.stack); app.exit(1); });
