# Checks CHG-1067 on the running app (Electron window at :9377, fake harness data with the demo's "storefront" Outpost
# and its quest "Fix checkout rounding"). Prints one line per claim.
import re
from playwright.sync_api import sync_playwright

p = sync_playwright().start()
pg = p.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
pg.set_default_timeout(8000)
cdp = pg.context.new_cdp_session(pg)
cdp.send("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})

def wait(ms=1200): pg.wait_for_timeout(ms)
def check(claim, ok, seen): print(("PASS" if ok else "FAIL"), claim, "|", seen)
def button(name): return pg.get_by_role("button", name=name, exact=True).locator("visible=true")
def click(locator): locator.first.click(); wait()
QUEST = re.compile(r"^Fix checkout rounding, (needs you|now|\d+(m|h|d|w|mo))$")
def quest_row(): return pg.get_by_role("button", name=QUEST).locator("visible=true")
# The names of the named rows that are marked as the page on show.
CURRENT = """() => [...document.querySelectorAll('[aria-current="true"]')].filter(e => e.offsetWidth)
  .map(e => e.getAttribute('aria-label'))"""
ROWS = ["Search", "Inbox", "Lore", "Reserves", "Archive and history"]

def start():
    pg.reload(); wait(9000); pg.keyboard.press("Escape"); wait(300)
    if button("Expand storefront").count(): click(button("Expand storefront"))

# A claim whose controls are missing fails by itself and leaves the later claims to run.
def claim(name, run):
    try:
        run()
    except Exception as error:
        check(name, False, str(error).split("\n")[0][:120])
        start()

def c1():
    tops = []
    for name in ROWS + ["Workshop", "New Realm"]:
        found = pg.get_by_role("button", name=re.compile("^" + name)).locator("visible=true")
        tops.append((name, round(found.first.bounding_box()["y"]) if found.count() else None))
    heights = [y for _, y in tops]
    check("C1 the sidebar names its pages in order, over a bar with the Workshop and New Realm",
          None not in heights and heights[:5] == sorted(heights[:5]) and heights[5] > heights[4] and button("Lore").count() == 1
          and button("Workshop").first.inner_text().strip() == "Workshop", tops)

def c4():
    tabs = [t.get_attribute("aria-label") for t in pg.get_by_role("tab").locator("visible=true").all()][:2]
    click(pg.get_by_role("tab", name="Status", exact=True))
    status = sum(1 for e in pg.get_by_text("Fix checkout rounding").locator("visible=true").all() if e.bounding_box()["x"] < 290)
    click(pg.get_by_role("tab", name="Tree", exact=True))
    check("C4 the switch reads Tree and Status and both views still work", tabs == ["Tree", "Status"] and status == 1 and quest_row().count() == 1,
          [tabs, status])

def c2():
    opened = {}
    # Each page is told by words of its own, which no row of the sidebar holds.
    for name, words in [("Inbox", "unread messages in this Realm"), ("Lore", "Add lore"), ("Reserves", "Daily cost"),
                        ("Archive and history", "No archived")]:
        click(pg.get_by_role("button", name=re.compile("^" + name)).locator("visible=true"))
        opened[name] = (pg.evaluate(CURRENT), words in pg.inner_text("body"))
    check("C2 each page row opens its page and alone is marked",
          all(len(marked) == 1 and marked[0].startswith(name) and there for name, (marked, there) in opened.items()), opened)

def c3():
    click(button("Reserves")); click(quest_row())
    marked = pg.evaluate(CURRENT)
    check("C3 a quest on show leaves no page row marked", not [m for m in marked if m in ROWS], marked)

def c5_c6():
    labels = [r.get_attribute("aria-label") for r in pg.get_by_role("button", name=re.compile(r", (needs you|now|\d+(m|h|d|w|mo))$")).locator("visible=true").all()]
    note = quest_row().first.inner_text().split("\n")[-1] if quest_row().count() else ""
    check("C5 a quest row ends with its age and is named with it", len(labels) >= 2 and bool(re.match(r"^(needs you|now|\d+(m|h|d|w|mo))$", note)), [labels, note])
    # The trail's pieces: 1px wide and 3px tall. Every quest row has two above its mark, and all but the last two below.
    DASHES = """() => [...document.querySelectorAll('div')].filter(e => e.offsetWidth === 1 && e.offsetHeight === 3).map(e => {
      const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; })"""
    dashes = pg.evaluate(DASHES)
    check("C6 a dashed trail runs through the quests' marks and ends at the last",
          len(dashes) == 4 * len(labels) - 2 and len({x for x, _ in dashes}) == 1, [len(labels), len(dashes), sorted({x for x, _ in dashes})])

def c7():
    click(button("Search"))
    search = pg.get_by_placeholder(re.compile("search", re.I)).locator("visible=true").count()
    check("C7 the Search row opens Quick open", search > 0, search)

def c8():
    pg.keyboard.press("Escape"); wait(500)
    click(button("Workshop"))
    check("C8 the Workshop button opens the Workshop", "Look and feel" in pg.inner_text("body"), "Look and feel" in pg.inner_text("body"))
    click(button("Workshop"))

def c9():
    pg.clock.install()
    start()
    before = quest_row().first.get_attribute("aria-label")
    pg.clock.fast_forward("03:00:00"); wait(2000)
    after = quest_row().first.get_attribute("aria-label") if quest_row().count() else "gone"
    check("C9 a row's age keeps up while the app is left alone", bool(QUEST.match(after)) and before != after, [before, after])

start()
for name, run in [("C1", c1), ("C4", c4), ("C2", c2), ("C3", c3), ("C5 C6", c5_c6), ("C7", c7), ("C8", c8), ("C9", c9)]:
    claim(name, run)
