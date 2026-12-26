"""Run axe-core over every screen of the running demo (CDP 9377) and write the findings to the file named.

`AXE_JS` names axe-core's `axe.min.js`. A screen whose navigation fails is printed as SKIPPED.
"""
import os
import sys
from playwright.sync_api import sync_playwright
import json
p = sync_playwright().start()
b = p.chromium.connect_over_cdp("http://127.0.0.1:9377")
pg = b.contexts[0].pages[0]
pg.set_default_timeout(8000)
cdp = pg.context.new_cdp_session(pg)
w = pg.wait_for_timeout
AXE = open(os.environ["AXE_JS"]).read()

def size(width=1440, height=900, mobile=False, scale=1):
    cdp.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": scale, "mobile": mobile})

def scheme(s):
    cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": s}]})
    w(900)

def fresh(width=1440, height=900, mobile=False):
    size(width, height, mobile)
    pg.reload()
    w(8000)

def vis(loc):
    return loc.locator("visible=true")

def btn(name, exact=True):
    return vis(pg.get_by_role("button", name=name, exact=exact)).first

def press(name, exact=True, wait=1500):
    btn(name, exact).click()
    w(wait)

def text(t, exact=True, wait=1500):
    vis(pg.get_by_text(t, exact=exact)).first.click()
    w(wait)

def tab(name, exact=False):
    vis(pg.get_by_role("tab", name=name, exact=exact)).first.click()
    w(1500)

def controls():
    return pg.evaluate("""() => [...document.querySelectorAll('[role=button],button,[role=tab],[role=link],[role=menuitem],[role=switch],[role=checkbox],[role=radio],input,textarea')].filter(e => e.getClientRects().length).map(e => (e.getAttribute('role')||e.tagName) + ': ' + (e.getAttribute('aria-label') || e.getAttribute('placeholder') || e.textContent).trim().slice(0,45))""")

def axe(name, store):
    pg.evaluate(AXE)
    result = pg.evaluate("""async () => { const r = await axe.run(document, {resultTypes: ['violations']}); return r.violations.map(v => ({id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map(n => ({target: n.target.join(' '), html: n.html.slice(0, 220), why: (n.failureSummary || '').slice(0, 240)}))})) }""")
    store[name] = result
    print(name, {v["id"]: len(v["nodes"]) for v in result})


store = {}
skipped = []

def step(name, fn):
    try:
        fn()
        axe(name, store)
    except Exception as error:
        skipped.append(name)
        print("SKIPPED", name, (str(error).splitlines() or ["?"])[0][:150])

def wide():
    fresh()
    if vis(pg.get_by_role("button", name="Show sidebar", exact=False)).count():
        press("Show sidebar", False)

def go(name):
    wide()
    press(name, False, 2500)

step("w-channel", wide)
step("w-quest", lambda: (wide(), vis(pg.get_by_text("Fix checkout rounding", exact=True)).first.click(), w(2500)))
step("w-quest-companions", lambda: (tab("Companions"), None))
step("w-inbox", lambda: (wide(), press("Inbox", False, 2500)))
step("w-lore", lambda: go("Lore"))
step("w-reserves", lambda: go("Reserves"))
step("w-archive", lambda: go("Archive and history"))
step("w-outpost", lambda: (wide(), press("storefront", True, 2500)))
step("w-outpost-menu", lambda: (wide(), press("storefront actions")))
step("w-newquest", lambda: (wide(), press("New quest", True, 2500)))
step("w-search", lambda: (wide(), press("Search")))
step("w-newoutpost", lambda: (wide(), press("New Outpost")))
step("w-newrealm", lambda: (wide(), press("New Realm")))
step("w-workshop", lambda: (wide(), press("Workshop", True, 2500)))
for section in ["Messaging", "Providers", "Companions", "Connectors", "Realms", "Remote access", "Limits", "Reserves", "Updates"]:
    step("w-ws-" + section.lower().replace(" ", "-"), lambda section=section: (wide(), press("Workshop", True, 2000), press(section, False, 2000)))

def phone():
    fresh(400, 860, True)

def ptab(name):
    phone()
    vis(pg.get_by_role("tab", name=name, exact=False)).first.click()
    w(2000)

step("p-inbox", lambda: ptab("Inbox"))
step("p-outposts", lambda: ptab("Outposts"))
step("p-quests", lambda: ptab("Quests"))
step("p-more", lambda: ptab("More"))
step("p-quest", lambda: (ptab("Quests"), text("Fix checkout rounding", wait=2500)))
step("p-companion-sheet", lambda: (press("Companions", False), None))
step("p-workshop", lambda: (ptab("More"), text("Workshop", wait=2500)))
step("p-ws-companions", lambda: press("Companions.", False, 2500))
step("p-ws-remote", lambda: (ptab("More"), text("Workshop", wait=2000), press("Remote access.", False, 2500)))
size()
json.dump(store, open(sys.argv[1] if len(sys.argv) > 1 else "axe-report.json", "w"), indent=1)
if skipped:
    raise SystemExit(f"{len(skipped)} screens skipped")
