# The review fixes on the wide window in the running desktop app (CHG-1088). Run after live-checks.py, on the same app.
import json, re
from playwright.sync_api import sync_playwright
p=sync_playwright().start()
pg=p.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
pg.set_default_timeout(8000)
cdp=pg.context.new_cdp_session(pg)
def size(w=1440,h=900): cdp.send("Emulation.setDeviceMetricsOverride",{"width":w,"height":h,"deviceScaleFactor":1,"mobile":False}); pg.wait_for_timeout(1500)
vis=lambda l: l.and_(pg.locator(":visible")).first
panel=pg.locator("#stage-panel")
def button(scope,name): return vis(scope.get_by_role("button",name=name,exact=True))
def tab(name): return vis(panel.get_by_role("tab",name=name))
def widths(): return pg.evaluate("Object.fromEntries(['stage-channel','stage-panel'].map(i=>{const e=document.getElementById(i);return [i.slice(6), e&&e.getClientRects().length? Math.round(e.getBoundingClientRect().width):0]}))")
results=[]
def check(name, ok, detail=""):
    results.append(bool(ok)); print(("PASS " if ok else "FAIL ")+name, detail)
def load():
    pg.evaluate("localStorage.removeItem('outlore:side-panel-hidden')")
    pg.reload(); pg.wait_for_selector("#stage-channel",timeout=200000); pg.wait_for_timeout(5000)
    vis(pg.get_by_text("storefront",exact=True)).click(); pg.wait_for_timeout(1500)
def open_quest(): vis(panel.get_by_text("Fix checkout rounding")).click(); pg.wait_for_timeout(2500)

size()
kept=pg.evaluate("localStorage.getItem('outlore:islands')")
pg.evaluate("Object.keys(localStorage).filter(k=>/side|sidebar|comment|draft/.test(k)).forEach(k=>localStorage.removeItem(k))")
load(); open_quest()
# R1 a hidden panel stays hidden through a narrow window
button(panel,"Hide the panel").click(); pg.wait_for_timeout(800)
size(800,800); size()
check("R1 hidden panel still hidden after narrow then wide", widths()["panel"]==0, widths())
load(); open_quest()
# R2 the focus stays in the panel through a page of Details and back
def focus_inside(): return pg.evaluate("!!document.activeElement && !!document.activeElement.closest('#stage-panel')")
tab("Details").click(); pg.wait_for_timeout(800)
for name, leave in (("Journal", "← Quest"), ("Lore", "← Back"), ("Quest budget", "← Back")):
    row=vis(panel.get_by_role("button",name=re.compile("^"+name))); row.focus(); row.press("Enter"); pg.wait_for_timeout(1500)
    check(f"R2 focus stays in the panel on the {name} page", focus_inside(), pg.evaluate("document.activeElement.tagName"))
    back=vis(panel.get_by_text(leave)).locator("xpath=.."); back.focus(); back.press("Enter"); pg.wait_for_timeout(1500)
    check(f"R2 focus stays in the panel on the way back from {name}", focus_inside(), pg.evaluate("document.activeElement.tagName"))
# R3 the widest Islands gap at 1100 px leaves both panes 380
pg.evaluate("localStorage.setItem('outlore:islands', JSON.stringify({canvas:'cool',gap:20,layout:'islands',lift:1,radius:14}))")
size(1100,800); load()
w=widths(); check("R3 both panes at least 380 px with the 20 px gap at 1100 px", w["channel"]>=380 and w["panel"]>=380, w)
pg.evaluate("k => k===null ? localStorage.removeItem('outlore:islands') : localStorage.setItem('outlore:islands', k)", kept)
size(); load()
print(sum(results),"of",len(results),"passed")
if not all(results): raise SystemExit(1)
