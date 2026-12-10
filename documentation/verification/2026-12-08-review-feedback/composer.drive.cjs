const focused = "document.activeElement.id || document.activeElement.tagName";
const at = (id) => `(() => { const r = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`;
module.exports = async ({ check, click, evaluate, key }) => {
  const press = async (id) => click(...(await evaluate(at(id))));

  await evaluate("window.harness.box('asked').focus(); window.harness.ask('moved'); true");
  await press("channel");
  await key("a");
  await evaluate("window.harness.draw('moved'); true");
  await key("b");
  check("a box drawn after the owner clicked another one leaves the focus there", (await evaluate(focused)) === "channel", await evaluate(focused));

  await evaluate("window.harness.box('asked').focus(); window.harness.ask('removed'); window.harness.box('asked').remove(); window.harness.draw('removed'); true");
  check("the asking control gone, as Add comment goes, the box takes the focus", (await evaluate(focused)) === "box-removed", await evaluate(focused));

  await evaluate("window.harness.box('folded').focus(); window.harness.ask('folded'); window.harness.box('column').style.display = 'none'; window.harness.draw('folded'); true");
  check("the asking control folded out of sight, the box takes the focus", (await evaluate(focused)) === "box-folded", await evaluate(focused));

  await evaluate("window.harness.box('channel').focus(); window.harness.ask('stayed'); window.harness.draw('stayed'); true");
  check("focus still on the control that asked, the box takes it", (await evaluate(focused)) === "box-stayed", await evaluate(focused));
};
