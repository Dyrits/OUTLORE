# Live checks of the Workshop's Providers, Connectors and Remote access pages, run over CDP against the demo app.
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
def menu(name):
    pg.keyboard.press("Escape"); w(500)
    vis(pg.get_by_role("button", name=name, exact=True)).first.click(); w(3000)
def shown(text):
    return vis(pg.get_by_text(text, exact=False)).count() > 0
def top(text):
    return vis(pg.get_by_text(text, exact=True)).first.bounding_box()["y"]
failed = []
def check(name, fn):
    try:
        ok = bool(fn())
    except Exception as error:
        ok = False
    if not ok:
        failed.append(name)
    print("PASS" if ok else "FAIL", name, flush=True)

size(1440, 900)
vis(pg.get_by_label("Workshop", exact=True)).first.click(); w(2500)
menu("Providers"); w(6000)
check("a provider's head says ready and version", lambda: shown("Installed and ready, version"))
def renamed():
    vis(pg.get_by_label("More for Claude Code account", exact=False)).first.click(); w(800)
    vis(pg.get_by_role("menuitem", name="Rename")).first.click(); w(1500)
    return pg.evaluate("document.activeElement.getAttribute('aria-label')").startswith("Name of the Claude Code account")
check("Rename is in the account's menu and its field has the focus", renamed)
menu("Connectors")
def searched():
    vis(pg.get_by_label("Find a connector")).first.fill("linear"); w(500)
    one = vis(pg.get_by_role("button", name="Linear, ", exact=False)).count() == 1
    return one and vis(pg.get_by_role("button", name="GitHub, ", exact=False)).count() == 0
check("the search narrows the tiles", searched)
def opened():
    vis(pg.get_by_role("button", name="Linear, ", exact=False)).first.click(); w(1500)
    on_page = shown("Connection")
    vis(pg.get_by_text("← All connectors")).first.click(); w(1500)
    return on_page and vis(pg.get_by_label("Find a connector")).first.input_value() == "linear"
check("a tile opens its page, and going back keeps the search", opened)
check("the Vault, the Borderlands and Code Mode follow the tiles", lambda: shown("Where connector keys are kept") and shown("Which connectors a Borderlands quest starts with") and shown("Code Mode"))
menu("Remote access")
check("the switches are rows that say what they allow", lambda: shown("reach this computer through an encrypted relay") and shown("runs inside this computer's sandbox"))
check("paired devices, relay, then hosts", lambda: top("Paired devices") < top("Relay") < top("Hosts"))
size(400, 860, True)
vis(pg.get_by_text("More", exact=True)).last.click(); w(1500)
vis(pg.get_by_text("Workshop", exact=True)).first.click(); w(2000)
vis(pg.get_by_role("button", name="Providers.", exact=False)).first.click(); w(8000)
def one_line():
    badge = vis(pg.get_by_text("Signed in", exact=True)).first.bounding_box()
    name = vis(pg.get_by_label("More for Claude Code account", exact=False)).first.bounding_box()
    detail = vis(pg.get_by_text("owner", exact=True)).first.bounding_box()
    return abs((badge["y"] + badge["height"] / 2) - (name["y"] + name["height"] / 2)) < 6 and badge["y"] < detail["y"] + detail["height"]
check("on a phone the badge and the menu stay on the account's line", one_line)
size(1440, 900)
if failed:
    raise SystemExit(f"{len(failed)} checks failed")
