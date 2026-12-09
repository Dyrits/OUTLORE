// ELECTRON_RUN_AS_NODE= electron drive.cjs <folder that build.ts wrote>
// For each surface: screenshot, press a preview, and report what is pressed, what was sent and each preview's colors.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const folder = path.resolve(process.argv[2]);
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "theme-gallery-")));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const previews = `[...document.querySelectorAll('button[aria-pressed]')].filter((b) => b.textContent.startsWith("Aa"))`;
const main = async () => {
  app.dock?.hide();
  const window = new BrowserWindow({ width: 760, height: 460, show: false, useContentSize: true, webPreferences: { offscreen: true } });
  const errors = [];
  window.webContents.on("console-message", (event) => { if (event.level === "error") errors.push(event.message.slice(0, 200)); });
  const run = (code) => window.webContents.executeJavaScript(code);
  const shot = async (name) => fs.writeFileSync(path.join(folder, name), (await window.webContents.capturePage()).toPNG());
  const load = async (search, width, height) => {
    window.setContentSize(width, height);
    await window.loadFile(path.join(folder, "index.html"), { query: search });
    await wait(900);
  };
  const read = () => run(`({
    colors: ${previews}.map((b) => { const preview = b.firstElementChild, card = preview.firstElementChild;
      return [b.getAttribute("aria-label"), ...[preview, card, card.firstElementChild, card.lastElementChild].map((e, i) => getComputedStyle(e)[i === 2 ? "color" : "backgroundColor"])].join(" "); }),
    count: ${previews}.length,
    pressed: ${previews}.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.getAttribute("aria-label")).join(),
    page: document.documentElement.style.getPropertyValue("--outlore-page"),
    sent: window.__sent.map((r) => JSON.stringify(r)),
  })`);
  const press = async (label) => {
    await run(`document.querySelector('[aria-label="${label}"]').scrollIntoView({ block: "center" })`);
    await wait(150);
    const [x, y] = await run(`(() => { const r = document.querySelector('[aria-label="${label}"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    const point = { x: Math.round(x), y: Math.round(y), button: "left", clickCount: 1 };
    window.webContents.sendInputEvent({ type: "mouseDown", ...point });
    await wait(60);
    window.webContents.sendInputEvent({ type: "mouseUp", ...point });
    await wait(600);
  };
  const result = {};
  for (const [name, search, width, height] of [
    ["dark", { look: "Dark" }, 760, 460],
    ["light", { look: "Light" }, 760, 460],
    ["phone", { look: "Dark" }, 375, 720],
    ["create", { view: "create" }, 760, 900],
    ["settings", { view: "settings", look: "Light" }, 760, 560],
    ["workshop", { view: "workshop" }, 760, 900],
  ]) {
    await load(search, width, height);
    const before = await read();
    await shot(name + ".png");
    await press("Tokyo Night");
    const after = await read();
    await shot(name + "-pressed.png");
    result[name] = { before, after };
  }
  result.errors = errors;
  fs.writeFileSync(path.join(folder, "result.json"), JSON.stringify(result, null, 1));
  for (const [name, entry] of Object.entries(result)) {
    if (name === "errors") continue;
    console.log(name, entry.before.count, "previews;", entry.before.pressed, "->", entry.after.pressed, "| page", entry.before.page, "->", entry.after.page, "| sent", entry.after.sent.join(" "));
  }
  console.log("errors", errors.length, errors.join("\n"));
  app.quit();
};
setTimeout(() => { console.log("TIMEOUT"); app.exit(2); }, 90000);
app.whenReady().then(main).catch((error) => { console.log("FAILED: " + error.stack); app.exit(1); });
