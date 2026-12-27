"""Checks the phone's four tabs on the running app, over Electron's debugging port; prints PASS or FAIL per check.

Start the desktop app with --remote-debugging-port=9377 on the Expo web server, over the fake harness, with the Realm
"Iskios", an Outpost "storefront" with three quests (one "Fix checkout rounding" with an unread errand), and two quests
in the Borderlands. Opening an errand reads it, so each run needs one unread errand. Arguments: seconds to wait for the
first load (default 30), and a folder for screenshots (default none). Exits 1 on a failure.
"""
import os
import sys

from playwright.sync_api import sync_playwright

playwright = sync_playwright().start()
browser = playwright.chromium.connect_over_cdp("http://127.0.0.1:9377")
pg = browser.contexts[0].pages[0]
cdp = pg.context.new_cdp_session(pg)
load_ms = int(sys.argv[1]) * 1000 if len(sys.argv) > 1 else 30000
shots = sys.argv[2] if len(sys.argv) > 2 else None
failures = []


def size(width, height, mobile=False):
    metrics = {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile}
    cdp.send("Emulation.setDeviceMetricsOverride", metrics)
    pg.wait_for_timeout(1200)


def scheme(name):
    cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": name}]})
    pg.wait_for_timeout(900)


def shot(name):
    if shots:
        pg.wait_for_timeout(500)
        pg.screenshot(path=os.path.join(shots, name + ".png"))


pg.set_default_timeout(6000)
logs=[]
pg.on("console", lambda m: logs.append(m.text[:200]) if m.type=="error" and "BackHandler" not in m.text else None)
pg.on("pageerror", lambda e: logs.append("PAGE "+str(e)[:200]))
def w(ms=1200): pg.wait_for_timeout(ms)
def vis(loc): return loc.locator("visible=true")
def tabs(): return pg.evaluate("""()=>[...document.querySelectorAll('[role=tab]')].filter(e=>e.offsetParent&&/^(Inbox|Outposts|Quests|More)/.test(e.getAttribute('aria-label')||'')).map(e=>[e.getAttribute('aria-label'),e.getAttribute('aria-selected')])""")
def lit():
    on=[l.split(",")[0] for l,s in tabs() if s=="true"]
    return on[0] if len(on)==1 else str(on)
def names(): return [l.split(",")[0] for l,_ in tabs()]
def tab(n): vis(pg.get_by_role("tab", name=n)).first.click(); w()
def btn(n, exact=True): vis(pg.get_by_role("button", name=n, exact=exact)).first.click(); w(1500)
def has(role,n,exact=True): return vis(pg.get_by_role(role, name=n, exact=exact)).count()>0
def check(cid, what, fn):
    try:
        ok, seen = fn()
    except Exception as e:
        ok, seen = False, str(e).splitlines()[0][:140]
    print("PASS" if ok else "FAIL", cid, what, "|", seen)
    if not ok:
        failures.append(cid)
def reload(width=400, height=860, mobile=True):
    size(width,height,mobile); pg.reload(); w(load_ms)
scheme("light"); reload()
def a1():
    seen=[]
    for n in ["Inbox","Outposts","Quests","More"]:
        tab(n); shot("p-"+n.lower()); seen.append((names(), lit(), has("button","Back")))
    return all(s==(["Inbox","Outposts","Quests","More"], n, False) for s,n in zip(seen,["Inbox","Outposts","Quests","More"])), seen
check("A1","four tabs on each first screen, the pressed one selected, no Back", a1)
def a2():
    tab("Inbox")
    label=[l for l,_ in tabs()][0]
    rows=vis(pg.get_by_role("button", name=", 1 new")).count()
    return rows > 0 and label == f"Inbox, {rows} waiting", (label, "unread rows", rows)
check("A2","the Inbox tab says how many items wait", a2)
# A6 runs before the other checks that open the quest, which would read the errand it needs unread.
def a6():
    tab("Inbox"); vis(pg.get_by_role("button", name="Errand, 1 new")).first.click(); w(2500); shot("p-errand")
    e=(lit(), has("button","Back"), vis(pg.get_by_text("errand of Fix checkout", exact=False)).count())
    btn("Back"); shot("p-errand-back")
    q=(lit(), vis(pg.get_by_text("Resting in storefront", exact=True)).count())
    btn("Back"); i=(lit(), has("button","Search"))
    return e==("Inbox",True,1) and q==("Inbox",1) and i==("Inbox",True), (e,q,i)
check("A6","an errand from the Inbox lights Inbox; Back goes to its quest, then the Inbox", a6)
def a3():
    tab("Outposts"); btn("storefront. 3 quests"); shot("p-channel"); inside=(lit(), has("button","Back"))
    btn("Back"); after=(lit(), has("button","New Outpost"))
    return inside==("Outposts",True) and after==("Outposts",True), (inside,after)
check("A3","an Outpost's channel lights Outposts and Back returns to the list", a3)
def a4():
    tab("Quests"); vis(pg.get_by_role("radio", name="By Outpost")).first.click(); w()
    field=vis(pg.get_by_label("Search quests")).first; field.fill("checkout"); w()
    vis(pg.get_by_role("button", name="Fix checkout rounding,")).first.click(); w(2500)
    # A quest opens on the errand last on show in it: go up to the quest itself first.
    if vis(pg.get_by_text("errand of Fix checkout", exact=False)).count():
        btn("Back")
    shot("p-quest")
    inside=(lit(), has("button","Back"))
    btn("Back")
    kept=vis(pg.get_by_label("Search quests")).first.input_value()
    checked=vis(pg.get_by_role("radio", name="By Outpost")).first.get_attribute("aria-checked")
    after=(lit(), kept, checked)
    vis(pg.get_by_label("Search quests")).first.fill(""); w()
    return inside==("Quests",True) and after==("Quests","checkout","true"), (inside,after)
check("A4","a quest from Quests lights Quests; Back returns with search and grouping", a4)
def a5():
    tab("More"); btn("Lore. What quests remember"); lore=(lit(), has("button","Back")); btn("Back")
    back1=(lit(), has("button","Workshop", False))
    btn("Workshop. Look", False); shot("p-workshop"); shop=(names(), has("button","Back")); btn("Back"); back2=lit()
    return lore==("More",True) and back1==("More",True) and shop==([],True) and back2=="More", (lore,back1,shop,back2)
check("A5","Lore keeps the tabs under More, the Workshop hides them, Back returns to More", a5)
def a10():
    tab("Quests"); btn("New quest"); shot("p-newquest")
    t=vis(pg.get_by_text("New quest in")).count(); b=vis(pg.get_by_role("button", name="Borderlands", exact=False)).count(); s=vis(pg.get_by_role("button", name="storefront", exact=False)).count()
    btn("Close")
    return t>0 and b>0 and s>0, (t,b,s)
check("A10","New quest asks for an Outpost or the Borderlands", a10)
def a11():
    tab("Outposts"); btn("Switch Realm", False); shot("p-realms")
    a=has("button","Add a Realm"); shown=vis(pg.get_by_role("button", name="Shown now", exact=False)).count(); btn("Close")
    btn("storefront actions"); shot("p-pin"); pin=vis(pg.get_by_text("Pin storefront", exact=True)).count()
    pg.keyboard.press("Escape"); w()
    return a and shown==1 and pin==1, (a,shown,pin)
check("A11","the Realm row opens the Realm sheet with Add a Realm; an Outpost has its menu", a11)
def a9():
    tab("Quests"); size(1440,900); w(2500); shot("p-wide-from-quests")
    t=names(); frames=vis(pg.get_by_role("tab", name="Missives")).count()
    s=has("button","Search", False)
    size(400,860,True); w(1500)
    return t==[] and frames>0, (t, "Missives tabs", frames, "search", s)
check("A9","widening on the Quests tab shows the wide window's columns and no phone tabs", a9)
reload(1440,900,False)
shot("p-wide")
check("A12","the wide window has its sidebar and no phone tabs", lambda: (names()==[] and has("button","Inbox",False), names()))
reload()
def a13():
    tab("Inbox"); btn("Search"); shot("p-search")
    q=has("button","Open the Inbox",False)
    pg.keyboard.press("Escape"); w()
    return q, q
check("A13","the Inbox's Search opens Quick open, which names the Inbox", a13)
print("console errors:", logs[:6])
sys.exit(1 if failures else 0)
