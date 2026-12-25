# Checks CHG-1065 on the running app (Electron window at :9377, fake harness data). Prints one line per claim.
from playwright.sync_api import sync_playwright
p = sync_playwright().start()
pg = p.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
pg.set_default_timeout(8000)
cdp = pg.context.new_cdp_session(pg)
cdp.send("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"}]})
pg.reload(); pg.wait_for_timeout(9000)
def check(claim, ok, seen): print(("PASS" if ok else "FAIL"), claim, "|", seen)
# The first family of every visible text outside code and the gallery's own samples, which each show their theme's face.
FAMILIES = """() => { const seen = {}; for (const e of document.querySelectorAll('div,span')) {
  const t = e.childElementCount ? '' : e.textContent.trim(); if (!t || t === 'Aa' || !e.offsetWidth) continue;
  const f = getComputedStyle(e).fontFamily.split(',')[0]; if (f !== 'ui-monospace') seen[f] = (seen[f] || 0) + 1; } return seen; }"""
def workshop():
    pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
    pg.get_by_label("Workshop").locator('visible=true').first.click(); pg.wait_for_timeout(2000)
def choose(label):
    pg.get_by_role("button", name=label, exact=True).locator('visible=true').first.click(); pg.wait_for_timeout(2500)
def quest():
    pg.get_by_text("storefront", exact=True).locator('visible=true').first.click(); pg.wait_for_timeout(1200)
    pg.get_by_text("Missives", exact=True).locator('visible=true').first.click(); pg.wait_for_timeout(1200)
    pg.get_by_text("Fix checkout rounding", exact=True).locator('visible=true').first.click(); pg.wait_for_timeout(2500)

workshop()
names = [b for b in ["Outlore", "One", "Flexoki"] if pg.get_by_role("button", name=b, exact=True).locator('visible=true').count()]
boxes = [pg.get_by_role("button", name=b, exact=True).locator('visible=true').first.bounding_box()["x"] for b in names]
check("C1 the gallery offers Outlore first", names[:1] == ["Outlore"] and boxes == sorted(boxes), names)
choose("One")
def face(label): return pg.get_by_role("button", name=label, exact=True).locator('visible=true').first.get_by_text("Aa").evaluate("e => getComputedStyle(e).fontFamily.split(',')[0]")
faces = [face("Outlore"), face("One")]
check("C4 each gallery sample shows its theme's own typeface", faces[0] == '"Schibsted Grotesk"' and faces[1] != faces[0], faces)
quest(); classic = pg.evaluate(FAMILIES)
check("C3 a classic theme keeps the system typeface", '"Schibsted Grotesk"' not in classic, classic)
workshop(); choose("Outlore"); quest(); own = pg.evaluate(FAMILIES)
check("C2 every text of Outlore is in its typeface", list(own) == ['"Schibsted Grotesk"'], own)
# Ask for all five faces: a face is otherwise fetched only once a screen draws it, so a missing one could go unseen.
FACES = ["400 normal", "400 italic", "500 normal", "600 normal", "700 normal"]
loaded = pg.evaluate("""async (faces) => { await Promise.all(faces.map((face) => { const [weight, style] = face.split(' ');
  return document.fonts.load(`${style} ${weight} 14px "Schibsted Grotesk"`); }));
  return [...document.fonts].filter(f => f.family.includes('Schibsted') && f.status === 'loaded').map(f => f.weight + ' ' + f.style); }""", FACES)
check("C2b its five faces load from the app", set(FACES) <= set(loaded), sorted(set(loaded)))
pg.screenshot(path="/tmp/look-end.png")
cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "dark"}]}); pg.wait_for_timeout(1500)
pg.screenshot(path="/tmp/look-end-dark.png")
cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"}]})
