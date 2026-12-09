module.exports = async ({ check, click, evaluate, wait, window }) => {
  const at = (x, y) => `(() => { const node = document.elementFromPoint(${x}, ${y}); if (node?.closest('#column-notch-quest')) return 'notch'; if (node?.closest('[aria-label="Resize the columns"]')) return 'strip'; return node?.tagName ?? 'nothing'; })()`;
  for (const gap of [0, 8]) {
    await evaluate(`window.harness.draw(${gap})`);
    await wait(300);
    const box = await evaluate("(() => { const r = document.getElementById('column-notch-quest').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()");
    const seam = 400 + gap / 2;
    const mid = Math.round(box.y + box.h / 2);
    const away = Math.round(box.y > 60 ? 20 : box.y + box.h + 40);
    check(`gap ${gap}: the notch straddles the seam`, box.x < seam && box.x + box.w > seam, { box, seam });
    check(`gap ${gap}: the pointer over the seam at the notch hits the notch`, (await evaluate(at(seam, mid))) === "notch", await evaluate(at(seam, mid)));
    check(`gap ${gap}: the seam away from the notch is the resizer strip`, (await evaluate(at(seam, away))) === "strip", await evaluate(at(seam, away)));
    const before = await evaluate("window.harness.revealed.length");
    await click(Math.round(seam), mid);
    check(`gap ${gap}: a press there brings the column back`, (await evaluate("window.harness.revealed.length")) === before + 1);
    window.webContents.sendInputEvent({ button: "left", clickCount: 1, type: "mouseDown", x: Math.round(seam), y: away });
    window.webContents.sendInputEvent({ button: "left", modifiers: ["leftButtonDown"], type: "mouseMove", x: Math.round(seam) + 40, y: away });
    await wait(150);
    window.webContents.sendInputEvent({ button: "left", clickCount: 1, type: "mouseUp", x: Math.round(seam) + 40, y: away });
    await wait(150);
    check(`gap ${gap}: dragging the strip elsewhere resizes`, (await evaluate("window.harness.drags.length")) > 0);
    await evaluate("window.harness.drags.length = 0");
    // As it was before the fix: the slot a stacking context of its own, which every react-native-web view is.
    await evaluate("(() => { document.getElementById('column-notch-quest').parentElement.parentElement.style.zIndex = '0'; })()");
    check(`gap ${gap}: with the slot stacked again the strip takes the press`, (await evaluate(at(seam, mid))) === "strip", await evaluate(at(seam, mid)));
    await evaluate("(() => { document.getElementById('column-notch-quest').parentElement.parentElement.style.zIndex = 'auto'; })()");
  }
};
