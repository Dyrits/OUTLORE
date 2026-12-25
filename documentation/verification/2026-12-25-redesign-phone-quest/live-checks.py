# Checks CHG-1069 on the running app (Electron window at :9377, fake harness, an Outpost "storefront" with a quest
# "Fix checkout rounding" that has a message). Prints one line per claim. Each run adds an errand to that quest.
import re
from playwright.sync_api import sync_playwright

p = sync_playwright().start()
pg = p.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
pg.set_default_timeout(8000)
cdp = pg.context.new_cdp_session(pg)
QUEST = "Fix checkout rounding"

def size(width, height):
    cdp.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": width < 800})
    wait()

def wait(ms=1200): pg.wait_for_timeout(ms)
failed = []

def check(claim, ok, seen):
    if not ok: failed.append(claim)
    print(("PASS" if ok else "FAIL"), claim, "|", seen)

def button(name, exact=True): return pg.get_by_role("button", name=name, exact=exact).locator("visible=true")
def text(words): return pg.get_by_text(words, exact=True).locator("visible=true")
def click(locator, ms=1200): locator.first.click(); wait(ms)
def body(): return pg.inner_text("body")

def open_quest():
    pg.reload(); wait(9000); pg.keyboard.press("Escape"); wait(300)
    click(button("Open the menu")); click(text("storefront"), 2000)
    click(pg.get_by_text(re.compile("^" + QUEST)).locator("visible=true"), 3000)

def write(message):
    # The composer is the one editable field on show; its placeholder is drawn by the style sheet.
    pg.locator("[contenteditable=true]").locator("visible=true").first.click(); wait(300); pg.keyboard.type(message); wait(300); click(button("Send"), 3500)

# A claim whose controls are missing fails by itself and leaves the later claims to run.
def claim(name, run):
    try:
        run()
    except Exception as error:
        check(name, False, str(error).split("\n")[0][:120])
        open_quest()

def c1():
    boxes = {}
    title = pg.get_by_text(QUEST, exact=True).locator("visible=true").first.bounding_box()
    for name in ["Back", "Mark as done", "Quest options"]:
        found = button(name)
        boxes[name] = found.first.bounding_box() if found.count() else None
    placed = None not in boxes.values() and boxes["Back"]["x"] + boxes["Back"]["width"] <= title["x"] and \
        title["x"] + title["width"] <= min(boxes["Mark as done"]["x"], boxes["Quest options"]["x"])
    subtitle = pg.get_by_text(re.compile(r"^\w+ in storefront$")).locator("visible=true").count()
    crowd = sum(button(name).count() for name in ["Open the menu", "Archive quest", "New quest", "New errand", "Show quest panel"])
    check("C1 the quest's bar is Back, the title with its state, Mark as done and a menu, none over the title",
          placed and subtitle == 1 and crowd == 0, [placed, subtitle, crowd])

def c2():
    click(button("Quest options"))
    items = [e.inner_text().strip() for e in pg.get_by_role("menuitem").locator("visible=true").all()]
    switch = pg.get_by_role("checkbox", name=re.compile("Send answers")).locator("visible=true")
    checked = switch.first.get_attribute("aria-checked") if switch.count() else None
    edges = [e.bounding_box() for e in pg.get_by_role("menuitem").locator("visible=true").all()]
    inside = all(box["x"] >= 0 and box["x"] + box["width"] <= 400 for box in edges)
    check("C2 the menu holds Archive, New quest, New errand and the answers switch, inside the window",
          items == ["Archive quest", "New quest", "New errand"] and checked == "true" and inside, [items, checked, inside])
    pg.keyboard.press("Escape"); wait(600)

def c3():
    click(button("Details"), 1500)
    panel = "Knows" in body() and "Quest budget" in body()
    click(button("Hide quest panel"))
    click(button("Companions"), 1500)
    sheet = [word for word in ["This thread runs on", "Harness", "Model", "tokens"] if word in body()]
    click(button("Close"))
    gone = "This thread runs on" not in body()
    check("C3 Details opens the quest's panel; Companions opens a sheet that closes",
          panel and len(sheet) == 4 and gone, [panel, sheet, gone])

def c4():
    chip = button(re.compile(r"^\d+ errands?$"))
    before = int(chip.first.inner_text().split()[0]) if chip.count() else 0
    click(button("Quest options")); click(pg.get_by_role("menuitem", name="New errand"), 1500)
    write("Check the invoices too")
    heading = pg.get_by_text(re.compile(r"^\w+ errand of " + QUEST)).locator("visible=true").count()
    after = int(chip.first.inner_text().split()[0]) if chip.count() else 0
    check("C4 a new errand says whose it is and is counted", heading == 1 and after == before + 1, [heading, before, after])

def c5():
    click(button("Back"), 2500)
    quest = pg.get_by_text(re.compile(r"^\w+ in storefront$")).locator("visible=true").count()
    click(button(re.compile(r"^\d+ errands?$")), 1500)
    listed = "New errand" in body() and "Errands" in body()
    click(text("Errand").last, 2500)
    opened = pg.get_by_text(re.compile(r"^\w+ errand of " + QUEST)).locator("visible=true").count()
    click(button("Back"), 2500); click(button("Back"), 2500)
    channel = pg.get_by_role("tab", name=re.compile("Missives")).locator("visible=true").count()
    check("C5 Back goes from an errand to its quest and from the quest to its Outpost, and the errands sheet opens one",
          quest == 1 and listed and opened == 1 and channel >= 1, [quest, listed, opened, channel])

def c6():
    open_quest()
    allowed = body().count("Allowed. Run exactly")
    write('ask {"action":"Run the tests","command":"bun test test/cart.test.ts","outsideSandbox":true}')
    boxes = [button(name).first.bounding_box() for name in ["Allow once", "Deny", "Always allow"]]
    once, deny, always = boxes
    laid = abs(once["y"] - deny["y"]) < 2 and once["x"] < deny["x"] and always["y"] > once["y"] + once["height"] - 1 \
        and min(once["height"], deny["height"]) >= 44
    click(button("Allow once"), 3500)
    answered = body().count("Allowed. Run exactly") == allowed + 1 and button("Allow once").count() == 0
    check("C6 Allow once and Deny share a row with Always allow under them, and Allow once allows",
          laid and answered, [[round(box["y"]) for box in boxes], answered])

def c7():
    size(1440, 900); wait(2000)
    if button("Expand storefront").count(): click(button("Expand storefront"))
    click(pg.get_by_role("button", name=re.compile("^" + QUEST)).locator("visible=true"), 3000)
    # "Quest options" is not counted: the wide header has a menu by that name too.
    narrow = sum(button(name).count() for name in ["Back", "Companions", "Details"])
    kept = button("Archive quest").count() >= 1 and button("Mark as done").count() >= 1
    check("C7 a wide window keeps its quest header, with no chips", narrow == 0 and kept, [narrow, kept])

size(400, 860)
open_quest()
for name, run in [("C1", c1), ("C2", c2), ("C3", c3), ("C4", c4), ("C5", c5), ("C6", c6), ("C7", c7)]:
    claim(name, run)
size(400, 860)
raise SystemExit(1 if failed else 0)
