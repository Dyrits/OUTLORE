# Checks CHG-1064 on the running app (Electron window at :9377, fake harness data). Prints one line per claim.
from playwright.sync_api import sync_playwright
p = sync_playwright().start()
pg = p.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
pg.set_default_timeout(8000)
cdp = pg.context.new_cdp_session(pg)
cdp.send("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"}]})
pg.reload(); pg.wait_for_timeout(9000)
def vis(t, exact=True, nth=0): return pg.get_by_text(t, exact=exact).locator('visible=true').nth(nth)
def check(claim, ok, seen): print(("PASS" if ok else "FAIL"), claim, "|", seen)
vis("storefront").click(); pg.wait_for_timeout(1500)
vis("Fix checkout rounding").click(); pg.wait_for_timeout(2500)

name = vis("Anthropic - Opus 5.5")
boxed = name.evaluate("""e => { let n = e, found = 0; for (let i = 0; i < 4; i++) { n = n.parentElement;
  const s = getComputedStyle(n); if (parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderRightWidth) > 0) found++; } return found; }""")
check("C1 agent reply has no box", boxed == 0, f"boxed ancestors={boxed}")

bubble = vis("Checkout totals are off by a cent on some discounted carts. Find the cause.").evaluate("""e => { let n = e;
  while (n && getComputedStyle(n).backgroundColor === 'rgba(0, 0, 0, 0)') n = n.parentElement;
  const s = getComputedStyle(n); return [s.borderTopLeftRadius, s.borderBottomRightRadius, s.borderTopColor, s.borderTopWidth]; }""")
check("C2 owner bubble radius 14 with small tail corner", bubble[0] == "14px" and bubble[1] == "6px", bubble)

def tab_named(name): return pg.get_by_role("tab", name=name, exact=True).locator('visible=true').first
def look_of(tab):
    return tab.evaluate("e => { const s = getComputedStyle(e); return [s.borderBottomWidth, s.borderBottomColor, s.borderTopWidth, s.backgroundColor]; }")
tab_named("Missives").click(); pg.wait_for_timeout(700)
chosen, other = look_of(tab_named("Missives")), look_of(tab_named("Outpost"))
clear_ink = "rgba(0, 0, 0, 0)"
underlined = chosen[0] == "2px" and chosen[1] != clear_ink and other[1] == clear_ink
check("C3 selected tab is underlined, not filled", underlined and chosen[2] == "0px" and chosen[3] == clear_ink, [chosen, other])

def opacity_of(el):
    return el.evaluate("e => { let n = e, o = 1; while (n) { o *= parseFloat(getComputedStyle(n).opacity); n = n.parentElement; } return o; }")
pg.mouse.move(5, 500); pg.wait_for_timeout(700)
comments = pg.get_by_text("Comment", exact=True).locator('visible=true')
unhovered = [opacity_of(comments.nth(i)) for i in range(comments.count())]

reply = vis("invoices round", exact=False, nth=-1)
reply.scroll_into_view_if_needed(); box = reply.bounding_box(); pg.mouse.move(box["x"] + 5, box["y"] + 5); pg.wait_for_timeout(1200)
button = pg.get_by_text("Comment", exact=True).locator('visible=true')
a, b = (button.last.bounding_box(), vis("Anthropic - Opus 5.5", nth=-1).bounding_box()) if button.count() else (None, None)
clear = a is not None and a["y"] + a["height"] <= b["y"]
clear = clear and all(o == 0 for o in unhovered) and opacity_of(button.last) == 1
check("C4 comment button shows on hover only, above the writer's line", clear, f"button={a and (round(a['x']), round(a['y']), round(a['height']))} name={b and (round(b['x']), round(b['y']), round(b['width']))}")
check("C5 copy stays on a reply", pg.get_by_label("Copy reply").locator('visible=true').count() > 0, pg.get_by_label("Copy reply").locator('visible=true').count())

pg.mouse.move(5, 500); pg.keyboard.press("Control+k"); pg.wait_for_timeout(1500)
marks = {}
for label in ["Resting", "Fresh"]:
    el = pg.get_by_text(label, exact=True).locator('visible=true').last
    marks[label] = el.evaluate("e => e.parentElement.querySelector('svg path')?.getAttribute('d') ?? null")
check("C6 Resting and Fresh differ by shape", None not in marks.values() and marks["Resting"] != marks["Fresh"], marks)
pg.keyboard.press("Escape"); pg.wait_for_timeout(700)

dots = pg.locator('[aria-label="Resting"] svg path').evaluate_all("els => els.filter(e => e.getBoundingClientRect().width > 0).length")
check("C7 sidebar state marks are shapes and keep their spoken name", dots > 0, f"labelled Resting svg marks={dots}")
pg.screenshot(path="/tmp/outlore-demo/shots/proof-end.png")

def edge_of():
    return vis("Checkout totals are off by a cent on some discounted carts. Find the cause.").evaluate("""e => { let n = e;
      while (n && getComputedStyle(n).backgroundColor === 'rgba(0, 0, 0, 0)') n = n.parentElement;
      return getComputedStyle(n).borderTopColor; }""")
soft = edge_of()
cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"}, {"name": "prefers-contrast", "value": "more"}]})
pg.wait_for_timeout(1500)
firm = edge_of()
check("C8 increased contrast firms the bubble's outline", soft != firm, f"normal={soft} increased={firm}")
cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": "light"}]})
