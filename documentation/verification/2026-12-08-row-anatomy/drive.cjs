// ELECTRON_RUN_AS_NODE= electron drive.cjs <folder that build.ts wrote>
// Writes screenshots and result.json (drawn boxes, what each press did, the keyboard's order, console errors) there.
const { app, BrowserWindow, nativeTheme } = require("electron");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const folder = path.resolve(process.argv[2]);
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "row-anatomy-")));
let stage = 'start';
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const main = async () => {
  app.dock?.hide();
  // The rows are drawn on a dark ground, whatever the machine's own appearance is.
  nativeTheme.themeSource = "dark";
  const window = new BrowserWindow({ width: 600, height: 760, show: false, useContentSize: true, webPreferences: { offscreen: true } });
  const errors = [];
  window.webContents.on("console-message", (event) => { if (event.level === "error" || event.level === "warning") errors.push(event.message.slice(0, 200)); });
  await window.loadFile(path.join(folder, "index.html"));
  await wait(900);
  const run = (code) => window.webContents.executeJavaScript(code);
  const move = async (x, y) => { window.webContents.sendInputEvent({ type: "mouseMove", x, y }); await wait(120); };
  const shot = async (name) => (stage = name, fs.writeFileSync(path.join(folder, name), (await window.webContents.capturePage()).toPNG()));
  await move(590, 750);
  await shot("rest.png");
  const geometry = await run(`[...document.querySelectorAll("button, #root div[dir]")].map((element) => { const r = element.getBoundingClientRect(); return [element.tagName === "BUTTON" ? "button " + (element.getAttribute("aria-label") ?? element.textContent) : "text " + element.textContent, Math.round(r.x*10)/10, Math.round(r.y*10)/10, Math.round(r.width*10)/10, Math.round(r.height*10)/10]; })`);
  const buttons = geometry.filter((entry) => entry[0].startsWith("button "));
  const find = (label) => { const entry = buttons.find((candidate) => candidate[0] === "button " + label); if (!entry) throw new Error("no button " + label); return entry; };
  const clicks = {};
  const click = async (name, x, y) => {
    await run("window.__log.length = 0");
    await move(Math.round(x), Math.round(y));
    window.webContents.sendInputEvent({ type: "mouseDown", x: Math.round(x), y: Math.round(y), button: "left", clickCount: 1 });
    await wait(60);
    window.webContents.sendInputEvent({ type: "mouseUp", x: Math.round(x), y: Math.round(y), button: "left", clickCount: 1 });
    await wait(450);
    stage = "click " + name;
    clicks[name] = await run("window.__log.join(' | ')");
  };
  const centre = (label) => { const [, x, y, w, h] = find(label); return [x + w / 2, y + h / 2]; };
  const [, rowX, rowY, rowW, rowH] = find("Roadmap");
  for (const [name, label] of [["fold", "Collapse Roadmap"], ["errandFold", "Collapse First errand"]]) await click(name, ...centre(label));
  await click("rowMiddle", rowX + rowW / 2, rowY + rowH / 2);
  await click("rowLeftPadding", rowX + 1, rowY + rowH / 2);
  await click("rowRightPadding", rowX + rowW - 3, rowY + rowH / 2);
  await click("rowTopPadding", rowX + rowW / 2, rowY + 2);
  await click("rowUnderFold", centre("Collapse Roadmap")[0], rowY + 2);
  await click("emptyFoldPlace", rowX + 11, find("Empty quest")[2] + rowH / 2);
  await click("ritualRow", ...centre("Digest"));
  await click("outpost", ...centre("Forge. 2 quests"));
  await click("outpostPin", ...centre("Pin Forge"));
  // Hover shades, each captured with the pointer at one place.
  await move(Math.round(rowX + 200), Math.round(rowY + rowH / 2));
  await shot("hover-row.png");
  await move(...centre("Collapse Roadmap").map(Math.round));
  await shot("hover-fold.png");
  await move(...centre("Archive Roadmap").map(Math.round));
  await shot("hover-archive.png");
  await move(...centre("Delete Digest").map(Math.round));
  await shot("hover-ritual-delete.png");
  // The keyboard's order and activation.
  await move(590, 750);
  const order = [];
  await run("document.activeElement?.blur()");
  window.webContents.focus();
  for (let step = 0; step < 6; step += 1) {
    window.webContents.sendInputEvent({ type: "keyDown", keyCode: "Tab" });
    window.webContents.sendInputEvent({ type: "keyUp", keyCode: "Tab" });
    await wait(60);
    order.push(await run("document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName"));
  }
  await run(`document.querySelector('[aria-label="Collapse Roadmap"]').focus(); window.__log.length = 0`);
  window.webContents.sendInputEvent({ type: "keyDown", keyCode: "Enter" });
  window.webContents.sendInputEvent({ type: "char", keyCode: "Enter" });
  window.webContents.sendInputEvent({ type: "keyUp", keyCode: "Enter" });
  await wait(200);
  clicks.enterOnFold = await run("window.__log.join(' | ')");
  await run("document.activeElement?.blur()");
  // The delete confirmation and archive confirmation, as drawn beneath their rows.
  await click("ritualDelete", ...centre("Delete Digest"));
  await click("archive", ...centre("Archive Roadmap"));
  await move(590, 750);
  await run("document.activeElement?.blur()");
  await shot("after-actions.png");
  fs.writeFileSync(path.join(folder, "result.json"), JSON.stringify({ geometry, clicks, order, errors }, null, 1));
  app.quit();
};
setTimeout(() => { console.log("TIMEOUT at " + stage); app.exit(2); }, 90000);
app.whenReady().then(main).catch((error) => { console.log("FAILED at " + stage + ": " + error.stack); app.exit(1); });
