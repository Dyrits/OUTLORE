# Checks CHG-1065 across the app (Electron window at :9377, fake harness data, Outlore theme chosen): every visible
# text on every screen visited is in the theme's typeface. Code (monospace), terminals, the gallery's "Aa" samples and
# the raw drag grip "⋮⋮" are left out. Run live-checks.py first: it leaves Outlore chosen.
from playwright.sync_api import sync_playwright
p = sync_playwright().start()
pg = p.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
pg.set_default_timeout(8000)
cdp = pg.context.new_cdp_session(pg)
w = lambda ms=1200: pg.wait_for_timeout(ms)
def size(width, height, mobile=False):
    cdp.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})
def vis(text): return pg.get_by_text(text, exact=True).locator("visible=true").first
def scheme(value): cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": value}]})
size(1440,900); scheme("light"); pg.reload(); w(10000)
JS = """() => { const out = []; for (const e of document.querySelectorAll('div,span,input,textarea,select')) {
  const field = /INPUT|TEXTAREA|SELECT/.test(e.tagName); if (field && /range|checkbox|radio|file/.test(e.type)) continue;
  const t = field ? (e.placeholder || e.getAttribute('aria-label') || 'field') : (e.childElementCount ? '' : e.textContent.trim()); if (!t || t === 'Aa' || t === '⋮⋮' || !e.offsetWidth || e.closest('.xterm')) continue;
  const f = getComputedStyle(e).fontFamily.split(',')[0]; if (f !== 'ui-monospace' && !f.includes('Schib')) out.push(f + ' | ' + t.slice(0,40)); } return [...new Set(out)]; }"""
bad = {}
visited = []
def look(name):
    found = pg.evaluate(JS)
    if found: bad[name] = found
def go(name, action):
    try: action(); w(1500); look(name); visited.append(name)
    except Exception as e: print("SKIP", name, str(e).splitlines()[0][:100])
def click(loc): loc.locator('visible=true').first.click(timeout=5000)
def key(k): pg.keyboard.press(k)
go("home", lambda: None)
go("outpost", lambda: click(vis('storefront')))
for t in ["Missives","Outpost","Rituals","History","Companions"]:
    go("outpost/"+t, lambda t=t: click(pg.get_by_text(t, exact=True)))
go("quest", lambda: (click(pg.get_by_text("Missives", exact=True)), click(vis('Fix checkout rounding'))))
for t in ["Missives","Quest","Companions"]:
    go("quest/"+t, lambda t=t: click(pg.get_by_text(t, exact=True)))
go("search", lambda: key("Control+k"))
key("Escape"); w(500)
go("inbox", lambda: click(pg.get_by_text("Inbox", exact=True)))
go("new realm", lambda: click(pg.get_by_label("New Realm")))
key("Escape"); w(500); pg.reload(); w(9000)
go("new outpost", lambda: click(pg.get_by_text("+ New Outpost", exact=True)))
key("Escape"); w(500); pg.reload(); w(9000)
go("workshop", lambda: click(pg.get_by_label("Workshop")))
for t in ["Look and feel","Realms","Providers","Companions","Connectors","Remote access","Messaging","Limits","Reserves","Updates"]:
    go("workshop/"+t, lambda t=t: click(pg.get_by_text(t, exact=True)))
size(400,860,True); pg.reload(); w(10000)
go("phone", lambda: None)
go("phone/outposts", lambda: click(pg.get_by_text("Outposts", exact=True)))
go("phone/outpost", lambda: click(pg.get_by_text("storefront", exact=True)))
go("phone/quest", lambda: click(pg.get_by_text("Fix checkout rounding", exact=True)))
size(1440,900); pg.reload()
print("PASS" if not bad and len(visited) == 30 else "FAIL", "C2 every screen's text is in Outlore's typeface |", len(visited), "screens |", bad)
