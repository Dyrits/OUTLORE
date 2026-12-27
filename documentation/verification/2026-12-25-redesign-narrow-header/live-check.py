"""Checks a quest's header at several window widths, on the running desktop app (CDP on port 9377, demo data).

Run: python3 live-check.py
"""
from playwright.sync_api import sync_playwright

# Each visible header that has a Quest options button: where its title, its state and Done stand.
PROBE = """() => [...document.querySelectorAll('[aria-label="Quest options"]')]
  .filter((menu) => menu.getBoundingClientRect().width)
  .map((menu) => {
    let header = menu;
    while (header && !header.querySelector('[aria-label^="Mark as"]')) header = header.parentElement;
    while (header && header.getBoundingClientRect().width < 250) header = header.parentElement;
    const leaves = [...header.querySelectorAll('*')];
    const title = leaves.find((each) => each.children.length === 0 && each.textContent === 'Fix checkout rounding');
    const word = leaves.find((each) => each.children.length === 0 && each.textContent === 'Attention');
    const mark = header.querySelector('[aria-label="Attention"]');
    const state = (word ? word.parentElement : mark).getBoundingClientRect();
    const done = header.querySelector('[aria-label^="Mark as"]').getBoundingClientRect();
    return {
      header: Math.round(header.getBoundingClientRect().width),
      title: Math.round(title ? title.getBoundingClientRect().width : 0),
      overlap: Math.round(Math.max(0, state.right - done.left)),
      words: Boolean(word),
    };
  })"""

with sync_playwright() as playwright:
    page = playwright.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
    cdp = page.context.new_cdp_session(page)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)[:200]))

    def size(width):
        cdp.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": 800, "deviceScaleFactor": 1, "mobile": False})
        page.wait_for_timeout(2000)

    size(1440)
    page.reload()
    page.wait_for_timeout(12000)
    page.locator('[aria-label^="Fix checkout rounding"]').locator("visible=true").first.click()
    page.wait_for_timeout(2500)
    failed = 0
    for width in [1440, 1200, 1100, 1000, 900, 840]:
        size(width)
        for header in page.evaluate(PROBE):
            is_right = header["overlap"] == 0 and header["title"] >= 30 and header["words"] == (header["header"] >= 520)
            failed += not is_right
            print("PASS" if is_right else "FAIL", "window", width, header)
    print("page errors:", errors, "| failed:", failed)
