module.exports = async ({ check, evaluate, key, wait, window }) => {
  const at = () => evaluate("(() => { const node = document.activeElement; if (node === document.body) return 'body'; return node.getAttribute('aria-label') || node.textContent.trim().slice(0, 24); })()");
  const isOpen = () => evaluate("document.querySelector('[role=dialog]') !== null");
  const tabPoint = (name) => evaluate(`(() => { const box = document.querySelector('[role=tab][aria-label="${name}"]').getBoundingClientRect(); return [Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2)]; })()`);
  await wait(900);
  // Opened from the keyboard on a bar tab.
  await evaluate(`document.querySelector('[role=tab][aria-label="Outposts"]').focus()`);
  await key("Enter");
  await wait(400);
  check("a dialog named for the sheet", (await evaluate("document.querySelector('[role=dialog]')?.getAttribute('aria-label')")) === "Choose an outpost");
  check("not marked modal, so the bar is not declared inert", (await evaluate("document.querySelector('[role=dialog]').getAttribute('aria-modal')")) === null);
  check("focus moves to the first row", (await at()).startsWith("+New outposts"), await at());
  const forward = [];
  for (let step = 0; step < 4; step += 1) { await key("Tab"); forward.push(await at()); }
  check("Tab cycles within the sheet", forward.every((name) => /^(\+New|Alpha|Beta)/.test(name)) && forward[2].startsWith("+New"), forward);
  const backward = [];
  for (let step = 0; step < 2; step += 1) { await key("Tab", ["shift"]); backward.push(await at()); }
  check("Shift+Tab goes back and wraps from the first row to the last", backward[0].startsWith("+New") && backward[1].startsWith("Beta"), backward);
  await key("Escape");
  await wait(300);
  check("Escape closes the sheet", !(await isOpen()));
  check("focus returns to the tab that opened it", (await at()) === "Outposts", await at());
  // Choosing a row from the keyboard.
  await key("Enter");
  await wait(400);
  await key("Tab");
  await key("Enter");
  await wait(300);
  check("Enter chooses a row and closes", !(await isOpen()) && (await evaluate("window.harness.log.at(-1)")) === "choose", await evaluate("window.harness.log"));
  check("focus returns to the tab after a choice", (await at()) === "Outposts", await at());
  // A title that changes while the sheet is open must not take the focus off a row or lose the opener.
  await key("Enter");
  await wait(400);
  await key("Tab");
  await evaluate("window.harness.rename()");
  await wait(200);
  check("a re-render leaves the focus on the chosen row", (await at()).startsWith("Alpha"), await at());
  await key("Escape");
  await wait(300);
  check("and the opener still gets it back", (await at()) === "Outposts", await at());
  // A real hold of the pointer on a tab.
  await evaluate("document.activeElement.blur()");
  const [x, y] = await tabPoint("Quests");
  const logged = await evaluate("window.harness.log.length");
  window.webContents.sendInputEvent({ button: "left", clickCount: 1, type: "mouseDown", x, y });
  await wait(500);
  window.webContents.sendInputEvent({ button: "left", clickCount: 1, type: "mouseUp", x, y });
  await wait(400);
  check("a hold still opens the sheet, which stays open on release", (await isOpen()) && (await evaluate("window.harness.log.length")) === logged, await evaluate("window.harness.log.slice(-1)"));
  check("and the focus is inside it", (await at()).startsWith("+New quests"), await at());
  // The bar stays uncovered by any modal layer: its tabs are not inert and can take the focus, which then stays there.
  await evaluate(`document.querySelector('[role=tab][aria-label="Chronicle"]').focus()`);
  await key("Enter");
  check("a bar tab still works while the sheet is open", (await evaluate("window.harness.log.at(-1)")) === "chronicle", await evaluate("window.harness.log.at(-1)"));
  await key("Tab");
  check("focus taken to the bar moves on along the bar", (await at()) === "Outposts", await at());
  // A press outside closes it, as before.
  window.webContents.sendInputEvent({ button: "left", clickCount: 1, type: "mouseDown", x: 20, y: 20 });
  window.webContents.sendInputEvent({ button: "left", clickCount: 1, type: "mouseUp", x: 20, y: 20 });
  await wait(300);
  check("a press outside still closes it", !(await isOpen()));
};
