"""Check a quest's answer in a channel on the demo that `documentation/readme/recording/hero.py` leaves (CDP 9377).

Exits nonzero if a check fails.
"""

from playwright.sync_api import sync_playwright

p = sync_playwright().start()
pg = p.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
pg.set_default_timeout(15000)
cdp = pg.context.new_cdp_session(pg)
cdp.send("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
pg.reload()
pg.wait_for_timeout(10000)
show = pg.get_by_role("button", name="Show sidebar").locator("visible=true")
if show.count():
    show.first.click()
    pg.wait_for_timeout(1500)
pg.get_by_role("button", name="storefront", exact=True).locator("visible=true").first.click()
pg.wait_for_timeout(5000)

# Each quote line's text and width, with the width of the column that holds its reply.
lines = pg.evaluate("""() => [...document.querySelectorAll('[role=button], button')]
  .filter((e) => e.textContent.startsWith(' · answers "') && e.getClientRects().length)
  .map((e) => {
    let column = e;
    while (column.parentElement && !(getComputedStyle(column).maxWidth === '100%' && column.tagName === 'DIV'))
      column = column.parentElement;
    const outer = column.parentElement.getBoundingClientRect().right;
    return { text: e.textContent, right: e.getBoundingClientRect().right, outer };
  })""")

failed = []


def check(name, ok):
    if not ok:
        failed.append(name)
    print("PASS" if ok else "FAIL", name, flush=True)


check("the demo has a quest answer with a quoted line", bool(lines))
check("the quoted line ends inside its column", all(line["right"] <= line["outer"] + 1 for line in lines))
check("the quoted line names what it mentions", all("#quest:" not in line["text"] for line in lines))
# The quest `hero.py` mentions there, by name: without the loaded names the line would only say "quest".
check("the quoted line says the quest's name", any("Fix checkout rounding" in line["text"] for line in lines))
if failed:
    raise SystemExit(f"{len(failed)} checks failed")
