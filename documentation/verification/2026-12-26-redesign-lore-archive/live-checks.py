# Live checks of the Lore and Archive pages (CHG-1082), over CDP against the demo app on port 9377.
# The demo needs at least one lore entry and one archived quest.
from playwright.sync_api import sync_playwright
p = sync_playwright().start()
b = p.chromium.connect_over_cdp("http://127.0.0.1:9377")
pg = b.contexts[0].pages[0]
pg.set_default_timeout(5000)
cdp = pg.context.new_cdp_session(pg)
w = pg.wait_for_timeout
def size(width, height, mobile=False):
    cdp.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})
    pg.reload(); w(9000)
def vis(l): return l.locator("visible=true")
failed = []
def check(name, fn):
    try:
        ok = bool(fn())
    except Exception:
        ok = False
    if not ok:
        failed.append(name)
    print("PASS" if ok else "FAIL", name, flush=True)
def go(name):
    vis(pg.get_by_role("button", name=name, exact=True)).first.click(); w(2500)
def text(value): return vis(pg.get_by_text(value, exact=True))
def fits(locator, width):
    box = locator.first.bounding_box()
    return box is not None and box["x"] >= 0 and box["x"] + box["width"] <= width

size(1440, 900)
def lore_head():
    go("Lore")
    scopes = vis(pg.get_by_role("radiogroup", name="Scope")).first.get_by_role("radio")
    return text("What quests remember. Entries that go unused fade.").count() and scopes.count() == 5
check("Lore says what it holds and offers the scopes as one control", lore_head)
def lore_menu():
    menu = vis(pg.get_by_role("button", name="Actions for ", exact=False)).first
    menu.click(); w(600)
    names = vis(pg.get_by_role("menuitem")).all_inner_texts()
    pg.keyboard.press("Escape"); w(500)
    return {"Edit", "History", "Delete"} <= set(names)
check("a lore row's actions are in its menu", lore_menu)
def archive():
    go("Archive and history")
    return text("Finished and put-away work. Nothing here is deleted.").count() and vis(pg.get_by_role("button", name="Reopen", exact=True)).count()
check("the Archive says what it holds and each quest is a row with Reopen", archive)
def history():
    vis(pg.get_by_role("tab", name="History")).first.click(); w(2000)
    shown = text("Today").count() and not vis(pg.get_by_label("Search archive")).count()
    vis(pg.get_by_role("tab", name="Archived")).first.click(); w(1000)
    return shown
check("History lists by day, without the search", history)
size(360, 780, True)
def phone_lore():
    text("More").last.click(); w(1500)
    text("Lore").first.click(); w(2500)
    scopes = vis(pg.get_by_role("radiogroup", name="Scope"))
    return fits(scopes, 360) and fits(vis(pg.get_by_role("button", name="Actions for ", exact=False)), 360)
check("on a 360px phone the scopes and a row's menu stay on screen", phone_lore)
def phone_archive():
    text("More").last.click(); w(1500)
    vis(pg.get_by_text("Archive", exact=False)).first.click(); w(2500)
    return fits(vis(pg.get_by_role("button", name="Reopen", exact=True)), 360) and fits(vis(pg.get_by_role("tab", name="History")), 360)
check("on a 360px phone the Archive's tabs and Reopen stay on screen", phone_archive)
size(1440, 900)
if failed:
    raise SystemExit(f"{len(failed)} checks failed")
