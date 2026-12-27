# Screenshots for the human eye: the Workshop's gallery and a quest on a phone, in the Outlore theme.
import sys
from playwright.sync_api import sync_playwright
out = sys.argv[1]
p = sync_playwright().start()
pg = p.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
pg.set_default_timeout(8000)
cdp = pg.context.new_cdp_session(pg)
def size(w, h, mobile=False):
    cdp.send("Emulation.setDeviceMetricsOverride", {"width": w, "height": h, "deviceScaleFactor": 1, "mobile": mobile})
def click(locator): locator.locator('visible=true').first.click(); pg.wait_for_timeout(2000)
size(1440, 900); pg.reload(); pg.wait_for_timeout(9000)
click(pg.get_by_label("Workshop")); pg.screenshot(path=f"{out}/gallery.png")
size(400, 860, True); pg.reload(); pg.wait_for_timeout(9000)
for text in ["Outposts", "storefront", "Fix checkout rounding"]:
    click(pg.get_by_text(text, exact=True))
pg.screenshot(path=f"{out}/phone.png")
size(1440, 900)
