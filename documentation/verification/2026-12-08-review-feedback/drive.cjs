// ELECTRON_RUN_AS_NODE= electron drive.cjs <folder build.ts wrote> <page> <width> <height>
// Runs <page>.drive.cjs against the page in a hidden window with real key and mouse input, and prints PASS or FAIL per check.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const [folder, page, width, height] = process.argv.slice(-4);
app.commandLine.appendSwitch("disable-gpu");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "review-feedback-")));
app.whenReady().then(async () => {
  const window = new BrowserWindow({ height: Number(height), show: false, useContentSize: true, width: Number(width) });
  window.webContents.on("console-message", (event) => {
    if (event.level === "error") console.log("PAGE ERROR", (event.message ?? "").slice(0, 600));
  });
  const wait = (milliseconds = 120) => new Promise((resolve) => setTimeout(resolve, milliseconds));
  const evaluate = (code) => window.webContents.executeJavaScript(code, true);
  const key = async (keyCode, modifiers = []) => {
    window.webContents.sendInputEvent({ keyCode, modifiers, type: "keyDown" });
    if (keyCode === "Enter") window.webContents.sendInputEvent({ keyCode: "\r", modifiers, type: "char" });
    if (keyCode === "Space") window.webContents.sendInputEvent({ keyCode: " ", modifiers, type: "char" });
    window.webContents.sendInputEvent({ keyCode, modifiers, type: "keyUp" });
    await wait();
  };
  const click = async (x, y) => {
    window.webContents.sendInputEvent({ button: "left", clickCount: 1, type: "mouseDown", x, y });
    window.webContents.sendInputEvent({ button: "left", clickCount: 1, type: "mouseUp", x, y });
    await wait();
  };
  let failures = 0;
  const check = (label, isTrue, seen) => {
    if (!isTrue) failures += 1;
    console.log(`${isTrue ? "PASS" : "FAIL"} ${label}${seen === undefined ? "" : ` -> ${JSON.stringify(seen)}`}`);
  };
  await window.loadFile(path.join(path.resolve(folder), `${page}.html`));
  window.webContents.focus();
  await wait(600);
  try {
    await require(path.join(__dirname, `${page}.drive.cjs`))({ check, click, evaluate, key, wait, window });
  } catch (reason) {
    failures += 1;
    console.log("DRIVER ERROR", reason.stack ?? reason);
  }
  console.log(`failures: ${failures}`);
  app.exit(failures === 0 ? 0 : 1);
});
