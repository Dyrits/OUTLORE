"""Live checks of the Reserves page on the running demo (CDP 9377). Exits nonzero when a check fails."""
import re
import sys

from playwright.sync_api import sync_playwright

p = sync_playwright().start()
b = p.chromium.connect_over_cdp("http://127.0.0.1:9377")
pg = b.contexts[0].pages[0]
pg.set_default_timeout(5000)
cdp = pg.context.new_cdp_session(pg)
w = pg.wait_for_timeout
results = []


def size(width, height, mobile=False):
    cdp.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})
    pg.reload()
    w(9000)


def vis(locator):
    return locator.locator("visible=true")


def has(text):
    return vis(pg.get_by_text(text, exact=True)).count() > 0


def top(text):
    return vis(pg.get_by_text(text, exact=True)).first.bounding_box()["y"]


def check(name, fn):
    try:
        ok = bool(fn())
    except Exception as error:
        print("  ", (str(error).splitlines() or ["?"])[0][:150])
        ok = False
    results.append(ok)
    print("PASS" if ok else "FAIL", name, flush=True)


def open_wide():
    size(1440, 900)
    vis(pg.get_by_role("button", name=re.compile("^Reserves"))).first.click()
    w(3000)


open_wide()
check("the page says what it is and shows the cost, the tokens and the budgets", lambda: has("Usage, budgets and what your plans report.") and has("Cost, 30 days") and has("Tokens without cache reads") and (has("None set") or has("within limit")))
check("accounts that report no plan limit are named together", lambda: vis(pg.get_by_text(re.compile(r"^Limits not reported: .+, .+"))).count() == 1)


def legend():
    vis(pg.get_by_role("button", name=re.compile(r"^Claude Code: .*tokens$"))).first.click()
    w(2500)
    chosen = vis(pg.get_by_label("Active filters")).count() == 1
    vis(pg.get_by_role("button", name="Clear filters", exact=True)).first.click()
    w(2500)
    return chosen and vis(pg.get_by_label("Active filters")).count() == 0


check("a harness in the graph's legend narrows the page and clears again", legend)


def measure():
    vis(pg.get_by_role("radiogroup", name="Measure")).first.get_by_role("radio", name="Tokens").click()
    w(2000)
    return has("Daily tokens")


check("Tokens draws the daily tokens", measure)


def phone():
    size(360, 800, True)
    vis(pg.get_by_text("More", exact=True)).last.click()
    w(1500)
    vis(pg.get_by_text("Reserves", exact=True)).first.click()
    w(3000)
    group = vis(pg.get_by_role("radiogroup", name="Period")).first.bounding_box()
    fits = group["x"] >= 0 and group["x"] + group["width"] <= 360
    card = vis(pg.get_by_text("Cost, 30 days", exact=True)).first.locator("..").bounding_box()
    print("   cost card height", card["height"])
    return fits and card["height"] < 160 and top("Plan limits") < top("Daily cost") and not has("Budgets are set in the Workshop") and not has("within limit")


check("on a 360px phone the cost comes first, then the plan limits, then the graph", phone)


def breakdown():
    tabs = vis(pg.get_by_role("tablist")).first
    # Read where they stand, without scrolling: a tab that must be scrolled to is not on screen.
    ends = [box["x"] + box["width"] for box in (tab.bounding_box() for tab in tabs.get_by_role("tab").all())]
    name = vis(pg.get_by_role("button", name=re.compile(r"^Claude Code: .*%$"))).first.get_by_text("Claude Code", exact=True).bounding_box()
    print("  ", len(ends), "tabs, the furthest ends at", round(max(ends)), "name width", round(name["width"]))
    return len(ends) == 6 and max(ends) <= 360 and name["width"] > 60


check("on a 360px phone every breakdown tab is on screen and a row keeps its name", breakdown)
size(1440, 900)
print(f"{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
