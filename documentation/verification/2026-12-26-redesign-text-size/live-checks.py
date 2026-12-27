# Live checks of the text size and density settings (CHG-1081), run over CDP against the demo app on port 9377.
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
    except Exception as error:
        ok = False
    if not ok:
        failed.append(name)
    print("PASS" if ok else "FAIL", name, flush=True)
def workshop():
    # Pressed again, Workshop closes itself: press it only when its sections are not on the screen.
    if not vis(pg.get_by_role("button", name="Look and feel", exact=True)).count():
        vis(pg.get_by_label("Workshop", exact=True)).first.click(); w(2000)
    vis(pg.get_by_role("button", name="Look and feel", exact=True)).first.click(); w(1500)
def font(text):
    return vis(pg.get_by_text(text, exact=True)).first.evaluate("e => parseFloat(getComputedStyle(e).fontSize)")
def height(text):
    return vis(pg.get_by_role("button", name=text, exact=True)).first.bounding_box()["height"]
def choose(group, option):
    vis(pg.get_by_role("radiogroup", name=group)).first.get_by_role("radio", name=option).click(); w(1500)

size(1440, 900)
workshop()
check("Look and feel offers Text size and Density", lambda: vis(pg.get_by_text("Text size", exact=True)).count() and vis(pg.get_by_text("Density", exact=True)).count())
def larger():
    choose("Text size", "Default")
    before = (font("Search"), font("Density"))
    choose("Text size", "Large")
    after = (font("Search"), font("Density"))
    pg.screenshot(path="/tmp/d-large.png")
    print("  sidebar and page type", before, "->", after)
    return after[0] > before[0] and after[1] > before[1]
check("Large text grows the sidebar and the page", larger)
def kept():
    pg.reload(); w(9000); workshop()
    return font("Density") == 16
check("the size is kept across a reload", kept)
def closer():
    choose("Text size", "Default")
    choose("Density", "Comfortable")
    before = height("Inbox") if vis(pg.get_by_role("button", name="Inbox", exact=True)).count() else height("Search")
    choose("Density", "Compact")
    after = height("Inbox") if vis(pg.get_by_role("button", name="Inbox", exact=True)).count() else height("Search")
    pg.screenshot(path="/tmp/d-compact.png")
    print("  sidebar entry", before, "->", after)
    return after < before
check("Compact draws the sidebar's entries closer", closer)
def tree():
    def row():
        # The row is the box around the Outpost's own button: its minimum height is what density changes.
        return vis(pg.get_by_role("button").filter(has_text="storefront")).first.evaluate("e => e.parentElement.getBoundingClientRect().height")
    choose("Density", "Comfortable")
    before = row()
    choose("Density", "Compact")
    after = row()
    print("  tree row", before, "->", after)
    return after < before
check("Compact draws the tree's rows closer", tree)
def stays():
    pg.reload(); w(9000); workshop()
    return vis(pg.get_by_role("radiogroup", name="Density")).first.get_by_role("radio", name="Compact").get_attribute("aria-checked") == "true"
check("the density is kept across a reload", stays)
try:
    choose("Density", "Comfortable")
except Exception:
    pass
def box():
    vis(pg.get_by_role("button", name="New quest")).first.click(); w(2500)
    field = vis(pg.locator('[role="textbox"][contenteditable]')).first
    return field.evaluate("e => parseFloat(getComputedStyle(e).fontSize)")
def message_box():
    default = box()
    workshop(); choose("Text size", "Large")
    large = box()
    workshop(); choose("Text size", "Default")
    print("  message box", default, "->", large)
    return large > default
check("Large text grows what is typed in the message box", message_box)
def status_view():
    def row():
        vis(pg.get_by_text("Status", exact=True)).first.click(); w(2000)
        found = vis(pg.get_by_role("button").filter(has_text="Release 2.4")).filter(has_text="storefront").first.bounding_box()["height"]
        vis(pg.get_by_text("Tree", exact=True)).first.click(); w(800)
        return found
    def set_density(name):
        workshop(); choose("Density", name)
    set_density("Comfortable")
    comfortable = row()
    set_density("Compact")
    compact = row()
    set_density("Comfortable")
    print("  status row", comfortable, "->", compact)
    return compact < comfortable
check("Compact draws the Status view's rows closer", status_view)
size(400, 860, True)
def phone():
    vis(pg.get_by_text("More", exact=True)).last.click(); w(1500)
    vis(pg.get_by_text("Workshop", exact=True)).first.click(); w(2000)
    vis(pg.get_by_role("button", name="Look and feel.", exact=False)).first.click(); w(2000)
    pg.screenshot(path="/tmp/p-look.png")
    return vis(pg.get_by_text("Text size", exact=True)).count() and not vis(pg.get_by_text("Density", exact=True)).count()
check("a phone offers Text size and no Density", phone)
size(1440, 900)
if failed:
    raise SystemExit(f"{len(failed)} checks failed")
