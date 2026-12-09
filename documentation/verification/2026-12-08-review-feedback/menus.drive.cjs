module.exports = async ({ check, evaluate, key }) => {
  const focused = () => evaluate("document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName");
  const focusLabel = (label) => evaluate(`document.querySelector('[aria-label="${label}"]').focus()`);
  for (const [trigger, names] of [["Outpost actions", ["Pin", "Move up", "Move down"]], ["Gear", ["Workshop", "Lore", "Archive"]]]) {
    await focusLabel(trigger);
    await key("Enter");
    const visited = [await focused()];
    for (const pressed of ["Down", "Down", "Down", "Up"]) {
      await key(pressed);
      visited.push(await focused());
    }
    const expected = [names[0], names[1], names[2], names[0], names[2]];
    check(`${trigger}: opens on the first entry, arrows move and wrap`, JSON.stringify(visited) === JSON.stringify(expected), visited);
    await key("Enter");
    check(`${trigger}: Enter chooses the focused entry`, (await evaluate("window.harness.chosen.at(-1)")) === names[2], await evaluate("window.harness.chosen"));
    if (trigger === "Outpost actions") {
      check("tree menu: the focus is back on its trigger after a choice", (await focused()) === trigger, await focused());
    }
  }
};
