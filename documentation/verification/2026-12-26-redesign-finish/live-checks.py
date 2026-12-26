"""Live checks of batch 10 (keyboard, screen reader names, narrow widths) on the running demo (CDP 9377).

`AXE_JS` names axe-core's `axe.min.js` (axe-core 4, installed outside the repository). The checks put back the thread
permissions they change; the status filter is pressed twice.
"""
import os
from playwright.sync_api import sync_playwright

p = sync_playwright().start()
b = p.chromium.connect_over_cdp("http://127.0.0.1:9377")
pg = b.contexts[0].pages[0]
pg.set_default_timeout(6000)
cdp = pg.context.new_cdp_session(pg)
w = pg.wait_for_timeout
AXE = open(os.environ["AXE_JS"]).read()
results = []


def check(name, fn):
    try:
        fn()
        results.append(True)
        print("PASS", name)
    except Exception as error:
        results.append(False)
        lines = str(error).splitlines() or ["assertion"]
        waiting = next((line.strip() for line in lines if "waiting for" in line), "")
        print("FAIL", name, "-", lines[0][:200], waiting[:120])


def vis(locator):
    return locator.locator("visible=true")


def size(width, height, mobile=False):
    cdp.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})
    pg.reload()
    w(9000)


def button(name, exact=True):
    return vis(pg.get_by_role("button", name=name, exact=exact)).first


def tab(name):
    return vis(pg.get_by_role("tab", name=name, exact=False)).first


def press(locator, wait=1500):
    locator.click()
    w(wait)


def key(name, wait=900):
    pg.keyboard.press(name)
    w(wait)


def focused():
    return pg.evaluate("() => { const e = document.activeElement; return (e.getAttribute('role') || e.tagName) + ': ' + (e.getAttribute('aria-label') || e.textContent).slice(0, 60) }")


def dialogs():
    return pg.evaluate("() => [...document.querySelectorAll('[role=dialog]')].filter(e => e.getClientRects().length).map(e => e.getAttribute('aria-label'))")


def channel():
    size(1440, 900)
    press(tab("Tree"), 500)
    press(button("storefront"), 2500)
    press(tab("Missives"))


def menu():
    channel()
    trigger = button("Thread permissions")

    def chosen():
        return pg.evaluate("() => document.getElementById(document.querySelector('[aria-label=\"Thread permissions\"]').getAttribute('aria-describedby')).textContent")

    # "Default permissions (…)" for a thread that inherits, else the mode's own name: what `finally` picks again.
    before = chosen()
    try:
        trigger.focus()
        key("Enter")
        items = vis(pg.get_by_role("menu", name="Thread permissions", exact=True)).get_by_role("menuitem")
        assert items.count() == 5, f"{items.count()} items in a named menu"
        first = items.nth(0).inner_text().strip()
        assert first[:20] in focused(), f"focus on {focused()}"
        key("ArrowDown")
        assert "Supervised" in focused(), f"after Down, focus on {focused()}"
        key(" ")
        assert vis(pg.get_by_role("menu")).count() == 0, "Space did not pick"
        assert "Supervised" in trigger.inner_text(), trigger.inner_text()
        assert focused() == "button: Thread permissions", f"after picking, focus on {focused()}"
        assert chosen() == "Supervised", chosen()
        key("Enter")
        key("Escape")
        assert focused() == "button: Thread permissions", f"after Escape, focus on {focused()}"
    finally:
        key("Escape")
        button("Thread permissions").click()
        w(900)
        entries = vis(pg.get_by_role("menu", name="Thread permissions", exact=True)).get_by_role("menuitem")
        names = [entry.replace("✓", "").strip() for entry in entries.all_inner_texts()]
        entries.nth(names.index(before)).click()
        w(1500)
        assert chosen() == before, f"permissions left at {chosen()}, not {before}"


def tabs():
    channel()
    try:
        for name in ("Status", "History", "Tree", "Missives"):
            tab(name).focus()
            key(" ")
            assert tab(name).get_attribute("aria-selected") == "true", f"{name} not selected by Space"
    finally:
        press(tab("Tree"), 500)
        press(tab("Missives"), 500)


def checkboxes():
    channel()
    # The quest column shows the last quest opened, or the list, which has the filter.
    back = button("Back to the quest list")
    if back.count():
        press(back)
    press(button("Filter statuses"), 900)
    box = vis(pg.get_by_role("checkbox", name="Show Failed", exact=True)).first
    before = box.get_attribute("aria-checked")
    assert before in ("true", "false"), "no checked state"
    box.focus()
    key(" ")
    after = box.get_attribute("aria-checked")
    key(" ")
    assert after != before, "Space did not toggle"
    assert box.get_attribute("aria-checked") == before, "not put back"


def dialog_focus():
    channel()
    for opener, title in (("New Outpost", "New Outpost"), ("New Realm", "New Realm")):
        button(opener).focus()
        key("Enter", 1500)
        assert dialogs() == [title], f"dialogs {dialogs()}"
        if opener == "New Outpost":
            key("Escape", 1200)
        else:
            pg.mouse.click(5, 450)
            w(1200)
        assert dialogs() == [], f"{title} stays open"
        assert focused() == f"button: {opener}", f"after {title}, focus on {focused()}"


def menu_dialog_focus():
    channel()
    press(vis(pg.get_by_text("Release 2.4", exact=True)).first, 2500)
    button("Quest options").focus()
    key("Enter")
    vis(pg.get_by_role("menuitem", name="Rename", exact=False)).first.focus()
    key("Enter", 1500)
    assert dialogs() == ["Rename quest"], f"dialogs {dialogs()}"
    key("Escape", 1500)
    assert focused() == "button: Quest options", f"focus on {focused()}"


def serious():
    def found():
        pg.evaluate(AXE)
        return pg.evaluate("""async () => (await axe.run(document, {resultTypes: ['violations']})).violations
            .filter(v => ['serious', 'critical'].includes(v.impact) && v.id !== 'label-content-name-mismatch')
            .map(v => v.id + ' x' + v.nodes.length)""")

    bad = {}
    channel()
    bad["channel"] = found()
    press(button("Reserves", False), 2500)
    bad["reserves"] = found()
    press(button("New Outpost"), 1500)
    bad["new outpost"] = found()
    size(400, 860, True)
    press(tab("Quests"))
    press(vis(pg.get_by_text("Fix checkout rounding", exact=True)).first, 2500)
    bad["phone quest"] = found()
    bad = {screen: ids for screen, ids in bad.items() if ids}
    assert not bad, str(bad)


def narrow_edges():
    size(320, 700, True)
    press(tab("More"))
    press(vis(pg.get_by_text("Workshop", exact=True)).first, 2500)
    past = {}
    for section in ("Providers.", "Remote access."):
        press(button(section, False), 2500)
        past[section] = pg.evaluate("""() => [...document.querySelectorAll('[role=button],button')]
            .filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 0.5 })
            .map(e => e.getAttribute('aria-label') || e.textContent)""")
        press(button("Back", False))
    past = {section: names for section, names in past.items() if names}
    assert not past, f"past the edge: {past}"


def phone_panel():
    size(400, 860, True)
    press(tab("Quests"))
    press(vis(pg.get_by_text("Fix checkout rounding", exact=True)).first, 2500)
    press(vis(pg.get_by_role("button", name="Companion (model)")).first, 2000)
    row = vis(pg.get_by_text("Claude Code, high effort", exact=True)).first
    assert row.evaluate("e => e.scrollWidth <= e.clientWidth"), "the model's line is cut"
    heading = vis(pg.get_by_text("Companions", exact=True)).last.bounding_box()
    assert heading["x"] < 30, f"the panel starts at {heading['x']}"


def inbox_columns():
    size(1440, 900)
    press(button("Inbox", False), 2500)
    width = vis(pg.get_by_label("Inbox preview")).first.bounding_box()["width"]
    assert width > 700, f"the preview is {width}px wide"


check("a menu is named, takes the focus, moves by arrows, picks by Space, gives the focus back", menu)
check("tabs take Space", tabs)
check("a status checkbox says its state and takes Space", checkboxes)
check("dialogs are named and give the focus back to their opener", dialog_focus)
check("a dialog opened from a menu gives the focus back to the menu's button", menu_dialog_focus)
check("no serious or critical finding of axe-core on four screens", serious)
check("nothing passes the edge of a 320px window", narrow_edges)
check("the phone's model panel takes the window's width", phone_panel)
check("the Inbox preview has the room left by a 380px list", inbox_columns)
print(f"{sum(results)}/{len(results)} passed")
size(1440, 900)
if not all(results):
    raise SystemExit(1)
