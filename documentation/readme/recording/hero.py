# Screenshots of the finished demo realm into /tmp/outlore-demo/out/. Run after all.sh.
from playwright.sync_api import sync_playwright

OUT = "/tmp/outlore-demo/out"
with sync_playwright() as p:
    b = p.chromium.connect_over_cdp("http://127.0.0.1:9377")
    pg = b.contexts[0].pages[0]
    cdp = pg.context.new_cdp_session(pg)

    def size(w, h, mobile=False):
        cdp.send(
            "Emulation.setDeviceMetricsOverride",
            {"width": w, "height": h, "deviceScaleFactor": 2, "mobile": mobile},
        )

    size(1440, 900)
    exec(open("/tmp/outlore-demo/scenes/common.py").read())

    def scheme(s):
        cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": s}]})
        pg.wait_for_timeout(900)

    def shot(name, mx=1435, my=895):
        pg.mouse.move(mx, my)
        pg.wait_for_timeout(500)
        pg.screenshot(path=f"{OUT}/{name}.png")
        print("saved", name)

    def panes():
        # The Islands layout: the Chronicle sidebar, the storefront channel (Chronicler) and the quest beside it.
        fresh()
        go("Fix checkout rounding")
        pg.get_by_label("Open storefront").click()
        pg.wait_for_timeout(1800)
        # scroll the quest to its handover to Codex
        pg.mouse.move(1100, 450)
        pg.mouse.wheel(0, 6000)
        pg.wait_for_timeout(500)

    for s in ["light", "dark"]:
        scheme(s)
        panes()
        shot(f"quest-{s}")

    scheme("light")

    # Chronicle attention view
    fresh()
    pg.get_by_text("Chronicle").first.click()
    pg.wait_for_timeout(900)
    shot("chronicle")

    # Companions tab with fallback chain selected
    fresh()
    go("Fix checkout rounding")
    tab("Companions")
    pg.get_by_text("Sonnet with Codex backup", exact=True).locator("visible=true").first.click()
    pg.wait_for_timeout(700)
    shot("companions")

    # Workshop -> Connectors
    fresh()
    pg.get_by_text("Workshop", exact=True).first.click()
    pg.wait_for_timeout(900)
    pg.get_by_text("Connectors", exact=True).first.click()
    pg.wait_for_timeout(900)
    shot("workshop-connectors")

    # Phone-width layout on Release 2.4
    fresh()
    go("Release 2.4")
    bottom()
    size(412, 892, mobile=True)
    pg.wait_for_timeout(1200)
    shot("phone", 408, 888)

    size(1440, 900)
