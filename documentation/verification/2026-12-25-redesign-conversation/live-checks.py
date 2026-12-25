# Checks CHG-1066 on the running app (Electron window at :9377, fake harness data with the demo's "storefront" Outpost
# and its quest "Fix checkout rounding"). Prints one line per claim. It sends messages the data lacks, once.
import re
from playwright.sync_api import sync_playwright

p = sync_playwright().start()
pg = p.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
pg.set_default_timeout(8000)
cdp = pg.context.new_cdp_session(pg)

def size(width, height, mobile=False):
    cdp.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})

def wait(ms=1500): pg.wait_for_timeout(ms)
def check(claim, ok, seen): print(("PASS" if ok else "FAIL"), claim, "|", seen)
def click(locator): locator.locator("visible=true").first.click(); wait(1200)
def text(name): return pg.get_by_text(name, exact=True)

def quest(phone=False):
    pg.reload(); wait(9000); pg.keyboard.press("Escape")
    for name in (["Outposts"] if phone else []) + ["storefront"] + ([] if phone else ["Missives"]) + ["Fix checkout rounding"]:
        click(text(name))
    if not phone:
        click(text("Missives").last)

def send(lines):
    pg.locator('[contenteditable="true"]').locator("visible=true").last.click()
    for index, line in enumerate(lines):
        pg.keyboard.insert_text(line)
        if index < len(lines) - 1: pg.keyboard.press("Shift+Enter")
    pg.keyboard.press("Enter"); wait(7000)

FOLDED = re.compile(r"^\d+ steps?, .*read 2 files, changed 1 file$")
def folded(): return pg.get_by_role("button", name=FOLDED).locator("visible=true")
# The same group whatever its line says, so the later checks can open it on a build that words it otherwise.
def group(): return pg.get_by_role("button", name=re.compile(r"^4 steps, ")).locator("visible=true")

size(1440, 900)
quest()
if group().count() == 0:
    send(['tooluse Read {"file_path":"/tmp/storefront/src/cart.ts"}',
          'tooluse Read {"file_path":"/tmp/storefront/test/cart.test.ts"}',
          'tooluse Edit {"file_path":"/tmp/storefront/src/cart.ts","old_string":"const a = 1;","new_string":"const a = 2;"}',
          'tooluse Bash {"command":"bun test","description":"Run the tests"}'])

found = folded().count()
seen = [b.replace("\n", " ") for b in group().all_inner_texts()]
check("C1 the folded steps line names the files touched", found > 0 and any("read 2 files, changed 1 file" in line for line in seen), seen)

if group().count():
    group().last.click(); wait()
line = pg.get_by_text(re.compile(r"Read a file /tmp/storefront/src/cart\.ts · ")).locator("visible=true").last
read = line.inner_text() if line.count() else "no such line"
mono = line.evaluate("e => [...e.querySelectorAll('span,div')].some(c => /mono/i.test(getComputedStyle(c).fontFamily))") if line.count() else False
check("C2 an opened call reads as kind, target in the code face, time", read.startswith("Read a file ") and "Ran" not in read and mono, [read, mono])

step = pg.get_by_role("button", name=re.compile(r"show the changes$")).locator("visible=true").last
name = step.get_attribute("aria-label") if step.count() else "no diff step"
shown = step.inner_text().replace("\n", " ") if step.count() else ""
check("C6 a diff step is named as it reads", name.startswith("Change a file ") and shown.startswith(name.split(", show")[0]), [name, shown])

BOX = """() => [...document.querySelectorAll('[aria-label="Send"]')].filter(e => e.offsetWidth).map(send => {
  const bar = send.parentElement.parentElement, pill = bar.parentElement, outer = pill.getBoundingClientRect();
  const items = [...bar.querySelectorAll('[role="button"], button')].filter(e => e.offsetWidth)
    .map(e => ({ name: e.getAttribute('aria-label') || e.textContent, r: e.getBoundingClientRect() }));
  const over = [];
  items.forEach((a, i) => items.slice(i + 1).forEach(b => {
    const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (x > 1 && y > 1) over.push([a.name, b.name, Math.round(x)]); }));
  const field = pill.querySelector('[contenteditable="true"]').getBoundingClientRect();
  return { outline: getComputedStyle(pill).borderTopWidth, width: Math.round(outer.width), height: Math.round(outer.height),
    names: items.map(a => a.name), over, outside: items.filter(a => a.r.right > outer.right + 1 || a.r.left < outer.left - 1).map(a => a.name),
    below: send.getBoundingClientRect().top >= field.bottom - 1 }; })"""

# The quest's box is the last on a desktop window, where the Outpost's channel stands before it.
box = pg.evaluate(BOX)[-1]
names = box["names"]
pickers = any("Companion (model)" in n for n in names) and any("Thread permissions" in n for n in names)
check("C3 the pickers, the file button and send are inside one outlined box",
      pickers and "Send" in names and box["outline"] != "0px" and not box["outside"], [box["width"], names])

for width in [400, 360, 344, 300]:
    size(width, 800, True)
    quest(phone=True)
    box = pg.evaluate(BOX)[-1]
    check(f"C4 nothing overlaps in the message box of a {width}px window",
          len(box["names"]) >= 6 and not box["over"] and not box["outside"], [box["width"], len(box["names"]), box["over"], box["outside"]])

size(1440, 900)
quest()
if text("Follow up").locator("visible=true").count() == 0:
    pg.locator('[contenteditable="true"]').locator("visible=true").last.click()
    pg.keyboard.type("@"); wait()
    click(text("Companions").last); click(text("Haiku 5.5").last)
    pg.keyboard.type(" what do you think?"); pg.keyboard.press("Enter"); wait(7000)
click(text("Follow up").last)
follow = [b for b in pg.evaluate(BOX) if b["names"] == ["Send"]]
check("C5 a Companion's follow-up box keeps one row", len(follow) == 1 and not follow[0]["below"] and follow[0]["height"] < 60,
      follow)
size(1440, 900)
