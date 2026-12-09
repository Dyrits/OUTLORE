const controls = `(() => [...document.querySelectorAll('button,[tabindex]')].map((node) => ({ name: node.textContent.trim(), off: node.getAttribute('aria-disabled') === 'true' || node.disabled === true, tab: node.tabIndex })))()`;
const focusNamed = (name) => `(() => { const node = [...document.querySelectorAll('button,[tabindex]')].find((n) => n.textContent.trim() === ${JSON.stringify(name)}); node?.focus(); return document.activeElement === node; })()`;
module.exports = async ({ check, evaluate, key, wait }) => {
  await wait(600);
  const mode = process.env.MODE ?? "all";
  if (mode === "all" || mode === "budget") {
    await evaluate(focusNamed("Raise budget"));
    await key("Enter");
    await wait(500);
    const text = await evaluate("document.body.innerText");
    check("Raise budget opens the quest's budget editor over the channel", text.includes("Budget · Ship release"), text.slice(0, 120));
    check("and does not open the quest", (await evaluate("window.harness.opened.length")) === 0);
    const reads = await evaluate("window.harness.sent.filter((r) => r._tag === 'ReadBudget')");
    check("and reads that quest's budget", reads.length > 0 && reads.every((r) => r.missionId === "m-1"), reads);
    const back = await evaluate(`(() => { const node = [...document.querySelectorAll('button,[tabindex]')].find((n) => /back/i.test(n.getAttribute('aria-label') ?? n.textContent)); node?.click(); return node !== undefined; })()`);
    await wait(400);
    check("Back returns to the channel's cards", back && (await evaluate("document.body.innerText")).includes("Let them continue"));
  }
  if (mode === "all" || mode === "offline") {
    await evaluate("window.harness.setOffline(true)");
    await wait(300);
    const seen = await evaluate(controls);
    for (const name of ["Raise budget", "Stop", "Let them continue", "Stop both"]) {
      const found = seen.find((control) => control.name === name);
      check(`offline: ${name} is disabled and out of the tab order`, found?.off === true && found.tab === -1, found);
    }
    const rows = seen.filter((control) => /Existing quest|Another quest|Keep here/.test(control.name));
    check("offline: suggestion answers are disabled and out of the tab order", rows.length === 3 && rows.every((row) => row.off && row.tab === -1), rows);
    const before = await evaluate("window.harness.sent.filter((r) => /Stop|Resolve|Answer/.test(r._tag)).length");
    for (const name of ["Stop", "Let them continue", "Stop both"]) {
      await evaluate(focusNamed(name));
      await key("Enter");
      await key("Space");
    }
    const after = await evaluate("window.harness.sent.filter((r) => /Stop|Resolve|Answer/.test(r._tag)).length");
    check("offline: Enter and Space send nothing", before === after, { after, before });
    await evaluate("window.harness.setOffline(false)");
    await wait(300);
    await evaluate(focusNamed("Let them continue"));
    await key("Enter");
    check("online again: Enter answers the chatter hold", (await evaluate("window.harness.sent.some((r) => r._tag === 'ResolveChatter')")) === true);
  }
};
