# The owner's feedback of 2026-12-29 in the running desktop app (CHG-1090). Run it with Playwright against the Electron
# app on CDP 9377, on the fake harness, with an Outpost "storefront" holding the quest "Fix checkout rounding" and a few
# lore entries. It changes nothing on the host: every dialog is cancelled.
import base64, pathlib, re, sys, tempfile
from playwright.sync_api import sync_playwright

OUT = pathlib.Path(tempfile.mkdtemp(prefix="layout-feedback-shots-"))
p = sync_playwright().start()
pg = p.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
pg.set_default_timeout(15000)
logs = []
pg.on("console", lambda m: m.type == "error" and logs.append(m.text[:200]))
pg.on("pageerror", lambda e: logs.append("PAGE " + str(e)[:200]))
cdp = pg.context.new_cdp_session(pg)


def size(w=1440, h=900):
    cdp.send("Emulation.setDeviceMetricsOverride", {"width": w, "height": h, "deviceScaleFactor": 1, "mobile": False})
    pg.wait_for_timeout(900)


def shot(name):
    pg.wait_for_timeout(400)
    data = cdp.send("Page.captureScreenshot", {"format": "png"})
    (OUT / f"{name}.png").write_bytes(base64.b64decode(data["data"]))


def vis(locator):
    return locator.and_(pg.locator(":visible")).first


def press(role, name, **how):
    vis(pg.get_by_role(role, name=name, exact=True)).click(**how)
    pg.wait_for_timeout(900)


def many(role, name):
    return pg.get_by_role(role, name=name, exact=True).and_(pg.locator(":visible")).count()


def items(menu=None):
    scope = pg if menu is None else vis(pg.get_by_role("menu", name=menu))
    found = scope.get_by_role("menuitem").and_(pg.locator(":visible"))
    return [found.nth(i).inner_text().strip() for i in range(found.count())]


def escape():
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(900)


results = []


def fresh():
    """The storefront Outpost on a newly loaded window, so that one check's failure leaves nothing for the next."""
    size()
    # Reload first: a window left on a failed load has no storage to clear.
    pg.reload()
    pg.wait_for_selector("#stage-channel, [role=navigation]", timeout=200000)
    pg.evaluate("localStorage.removeItem('outlore:side-panel-tabs')")
    pg.reload()
    pg.wait_for_selector("#stage-channel, [role=navigation]", timeout=200000)
    pg.wait_for_timeout(3000)
    press("button", "storefront")


def check(name, run):
    try:
        fresh()
        ok, detail = run()
    except Exception as error:  # a check that cannot find its control has failed
        ok, detail = False, str(error).split("\n")[0][:200]
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name, "|", detail)


cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"}]})


def plus_menu():
    press("button", "Add to the panel")
    listed = items()
    shot("1-plus-menu")
    vis(pg.get_by_role("menuitem", name="History")).click()
    pg.wait_for_timeout(900)
    added = many("tab", "History")
    press("button", "Close History")
    return (
        listed == ["Rituals", "History", "Outpost", "New quest"] and added == 1 and many("tab", "History") == 0,
        f"{listed}, added {added}",
    )


check("C1 the plus lists tabs to add; an added tab closes from its cross", plus_menu)


def model_menu():
    vis(pg.get_by_role("button", name=re.compile(r", Companion \(model\)$"))).click()
    pg.wait_for_timeout(900)
    listed = items()
    shot("2-model-menu")
    escape()
    wanted = ["Order of use and backups", "Configure companions"]
    return (listed[-2:] == wanted and len(listed) > 4 and many("tab", "Companions") == 0, f"{len(listed)} items, {listed[-2:]}")


check("C2 the model button opens a menu of Companions and models at the button", model_menu)


def order_of_use():
    vis(pg.get_by_role("button", name=re.compile(r", Companion \(model\)$"))).click()
    pg.wait_for_timeout(900)
    press("menuitem", "Order of use and backups")
    body = vis(pg.locator("#stage-channel")).inner_text()
    shot("3-order-of-use")
    found = "Order of use" in body
    vis(pg.get_by_role("button", name=re.compile(r", Companion \(model\)$"))).click()
    pg.wait_for_timeout(900)
    left = "Order of use" not in vis(pg.locator("#stage-channel")).inner_text()
    return found and left, f"view shown {found}, left by the button {left}"


check("C3 the menu reaches the conversation's Companions view, and the button leaves it", order_of_use)


def sidebar():
    text = vis(pg.get_by_role("navigation")).inner_text()
    vis(pg.get_by_role("button", name=re.compile("^Realm "))).click()
    pg.wait_for_timeout(900)
    listed = items()
    realms = pg.get_by_role("menuitemcheckbox").and_(pg.locator(":visible"))
    names = [realms.nth(i).inner_text().strip() for i in range(realms.count())]
    shot("4-realm-menu")
    escape()
    held = text.startswith("Outlore") and "Companions" in text and "New Realm" in listed
    return held and any("Iskios" in name for name in names), f"{names} {listed}"


check("C4 the sidebar is headed Outlore, holds Companions, and its foot lists the Realms", sidebar)


def outpost_menu():
    press("button", "storefront", button="right")
    listed = items()
    shot("5-outpost-menu")
    vis(pg.get_by_role("menuitem", name="Rename…")).click()
    pg.wait_for_timeout(900)
    field = vis(pg.get_by_label("Outpost name", exact=True))
    value = field.input_value()
    field.fill("")
    disabled = vis(pg.get_by_role("button", name="Save")).is_disabled()
    press("button", "Cancel")
    wanted = ["Open", "New quest here", "Pin", "Rename…", "Archive outpost…"]
    return listed == wanted and value == "storefront" and disabled, f"{listed}, Save disabled on empty {disabled}"


check("C5 a right click on an Outpost offers its actions; an empty name cannot be saved", outpost_menu)


def quest_menu():
    if many("button", "Expand storefront"):
        press("button", "Expand storefront")
    row = vis(pg.get_by_role("navigation")).get_by_role("button", name=re.compile("^Fix checkout rounding"))
    vis(row).click(button="right")
    pg.wait_for_timeout(900)
    listed = items()
    shot("6-quest-menu")
    vis(pg.get_by_role("menuitem", name="Rename…")).click()
    pg.wait_for_timeout(900)
    value = vis(pg.get_by_label("Quest title", exact=True)).input_value()
    press("button", "Cancel")
    wanted = ["Open", "Rename…", "Mark as done", "Move to Borderlands", "Archive quest"]
    return listed == wanted and value == "Fix checkout rounding", f"{listed}"


check("C6 a right click on a quest offers its actions", quest_menu)


def hover():
    row = vis(pg.get_by_role("button", name="Lore", exact=True))
    pg.mouse.move(700, 500)
    pg.wait_for_timeout(500)
    before = row.evaluate("e => getComputedStyle(e).backgroundColor")
    row.hover()
    pg.wait_for_timeout(500)
    after = row.evaluate("e => getComputedStyle(e).backgroundColor")
    alpha = float(after.rstrip(")").split(",")[3]) if after.startswith("rgba") else 1.0
    return before != after and alpha > 0, f"{before} -> {after}"


check("C7 a sidebar row answers the pointer", hover)


def theme():
    page = pg.evaluate("getComputedStyle(document.querySelector('#stage-channel > div')).backgroundColor")
    chain = pg.evaluate(
        "(()=>{let e=document.querySelector('#stage-channel');const out=[];while(e){out.push(getComputedStyle(e).backgroundColor);e=e.parentElement}return out})()"
    )
    colors = [page, *chain]
    # The window's ground is the fill of its root, which the flat sidebar lies on.
    ground = pg.evaluate("getComputedStyle(document.documentElement).backgroundColor")
    return "rgb(255, 255, 255)" in colors and ground == "rgb(241, 241, 239)", f"panel {colors[0]}, ground {ground}"


check("C8 the Neutral theme: a white panel on a grey ground", theme)


def companions_page():
    press("button", "Companions")
    heading = many("heading", "Companions")
    shot("7-companions-page")
    press("button", "Workshop")
    menu = vis(pg.get_by_role("heading", name="Workshop")).locator("xpath=..").inner_text()
    press("button", "Workshop")
    return heading >= 1 and "Companions" not in menu and "Connectors" in menu, menu.replace("\n", ", ")


check("C9 Companions is a page of the sidebar and left the wide Workshop's menu", companions_page)


def narrow_companions():
    press("button", "Companions")
    size(700, 900)
    pg.wait_for_timeout(1200)
    text = pg.locator("body").inner_text()
    shot("8-narrow-companions")
    lit = pg.get_by_role("tab", name="Inbox").and_(pg.locator("[aria-selected=true]")).count()
    size()
    pg.wait_for_timeout(1200)
    back = many("button", "Workshop")
    return "Companions" in text and lit == 0 and back >= 1, f"Inbox lit: {lit}"


check("C10 a narrowed window shows the companions in its Workshop, not under Inbox", narrow_companions)


def lore_panel():
    press("button", "Lore")
    rows = pg.get_by_role("button", name=re.compile(r"\. Realm .+ · .+ ago$")).and_(pg.locator(":visible"))
    rows.first.click()
    pg.wait_for_timeout(900)
    panel = vis(pg.get_by_role("complementary", name="Lore entry"))
    text = panel.inner_text()
    shot("9-lore-panel")
    fields = [name for name in ("Saved by", "Saved", "State", "Strength", "Use", "Size") if name in text]
    expanded = rows.first.get_attribute("aria-expanded")
    escape()
    closed = pg.get_by_role("complementary", name="Lore entry").and_(pg.locator(":visible")).count()
    return len(fields) == 6 and expanded == "true" and closed == 0, f"{fields}, closed by Escape {closed == 0}"


check("C11 a lore entry opens in a panel with named details, and Escape closes it", lore_panel)


def reserves():
    size(1920, 1000)
    press("button", "Reserves")
    chart = vis(pg.get_by_text(re.compile("^Daily "))).bounding_box()
    limits = vis(pg.get_by_role("heading", name="Plan limits")).bounding_box()
    totals = vis(pg.get_by_role("heading", name="Totals")).bounding_box()
    shot("10-reserves-wide")
    size()
    beside = limits["x"] > chart["x"] + 600 and abs(limits["y"] - chart["y"]) < 80
    return beside and totals["y"] > chart["y"], f"graph at {chart['x']:.0f}, plan limits at {limits['x']:.0f}"


check("C12 Reserves takes the width, with the plan limits beside the graph", reserves)


def connectors():
    press("button", "Workshop")
    press("button", "Connectors")
    pg.wait_for_timeout(1500)
    marks = pg.evaluate("Array.from(document.querySelectorAll('svg')).filter(e=>{const b=e.getBoundingClientRect();return Math.round(b.width)===20&&Math.round(b.height)===20}).length")
    shot("11-connectors")
    press("button", "Workshop")
    # One per service: connectorLogos.test.ts holds the logos' keys to the catalog, which has 30.
    return marks == 30, f"{marks} logos"


check("C13 the connections list shows each service's logo", connectors)

size()
print(f"{sum(results)} of {len(results)} checks passed; console errors: {logs[:5]}")
print("screenshots in", OUT)
# The narrow window of C10 logs that BackHandler is not supported on web; nothing else may be logged.
sys.exit(0 if all(results) and all("BackHandler" in line for line in logs) else 1)
