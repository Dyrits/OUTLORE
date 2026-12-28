# The wide window in the running desktop app (CHG-1088). Run it with Playwright against the Electron app on CDP 9377,
# seeded as documentation/readme/recording describes, with a quest "Fix checkout rounding" that has the errand "Half-cent tests".
import base64, pathlib, re, tempfile
from playwright.sync_api import sync_playwright
OUT=pathlib.Path(tempfile.mkdtemp(prefix="side-panel-shots-"))
p=sync_playwright().start()
pg=p.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
pg.set_default_timeout(8000)
logs=[]
pg.on("console", lambda m: m.type=="error" and logs.append(m.text[:200]))
pg.on("pageerror", lambda e: logs.append("PAGE "+str(e)[:200]))
cdp=pg.context.new_cdp_session(pg)
def size(w=1440,h=900,s=1): cdp.send("Emulation.setDeviceMetricsOverride",{"width":w,"height":h,"deviceScaleFactor":s,"mobile":False}); pg.wait_for_timeout(600)
def shot(n,w=1440,h=900):
    size(w,h,2); pg.wait_for_timeout(500)
    d=cdp.send("Page.captureScreenshot",{"format":"png"}); (OUT/f"{n}.png").write_bytes(base64.b64decode(d["data"])); size(w,h,1)
vis=lambda l: l.and_(pg.locator(":visible")).first
channel=pg.locator("#stage-channel"); panel=pg.locator("#stage-panel")
def button(scope,name): return vis(scope.get_by_role("button",name=name,exact=True))
def tab(name): return vis(panel.get_by_role("tab",name=re.compile("^"+name)))
def widths(): return pg.evaluate("Object.fromEntries(['stage-channel','stage-panel'].map(i=>{const e=document.getElementById(i);return [i.slice(6), e&&e.getClientRects().length? Math.round(e.getBoundingClientRect().width):0]}))")
def labels(): return pg.evaluate("Array.from(document.querySelectorAll('[aria-label]')).filter(e=>e.getClientRects().length).map(e=>e.getAttribute('aria-label')).filter((v,i,a)=>a.indexOf(v)===i)")
results=[]
def check(name, ok, detail=""):
    results.append((name,bool(ok))); print(("PASS " if ok else "FAIL ")+name, detail)
def load():
    pg.reload(); pg.wait_for_selector("#stage-channel",timeout=200000); pg.wait_for_timeout(5000)
def open_outpost(): vis(pg.get_by_text("storefront",exact=True)).click(); pg.wait_for_timeout(1500)
def open_quest(): vis(panel.get_by_text("Fix checkout rounding")).click(); pg.wait_for_timeout(2500)
def count(scope,name): return scope.get_by_role("button",name=name,exact=True).and_(pg.locator(":visible")).count()
def box(scope): return vis(scope.get_by_label("Write to this "+("channel…" if scope is channel else "quest…"),exact=True))

size()
pg.evaluate("Object.keys(localStorage).filter(k=>/side|sidebar|comment|draft/.test(k)).forEach(k=>localStorage.removeItem(k))")
load()
# C1 / C8 fresh device
w=widths(); check("C1 channel and one panel", w["channel"]>0 and w["panel"]>0, w)
check("C1 no column notches or Fold", not [l for l in labels() if re.search(r"^Fold|notch|Equal widths",l)])
check("C8 sidebar pinned on a device that never chose", "Unpin the sidebar (⌘B)" in labels())
open_outpost(); box(channel).fill("words for the channel")
shot("1-channel-and-quest-list")
# C2 C3
open_quest()
check("C2 quest opens in the panel", count(panel,"Back to the quests")==1)
check("C2 channel draft kept", box(channel).inner_text().strip()=="words for the channel")
box(panel).fill("words for the quest")
shot("2-quest-in-the-panel")
# C9 + C5
tab("Details").click(); pg.wait_for_timeout(800)
t=panel.inner_text()
check("C5 quest details list errands and context", "Half-cent tests" in t and "Context used" in t)
check("C9 quest composer not in sight under Details", panel.get_by_label("Write to this quest…",exact=True).and_(pg.locator(":visible")).count()==0)
tab("Quests").click(); pg.wait_for_timeout(600)
check("C9 typed words kept under Details", box(panel).inner_text().strip()=="words for the quest")
# C4 errand
tab("Details").click(); pg.wait_for_timeout(600); vis(panel.get_by_text("Half-cent tests")).click(); pg.wait_for_timeout(2500)
check("C4 errand opens in the panel with a way back", count(panel,"Back to the quest")==1 and tab("Quests").get_attribute("aria-selected")=="true")
# C10 comment on the errand
vis(panel.get_by_text("half-cent lines, a 100% discount")).hover(); pg.wait_for_timeout(400)
vis(panel.locator('[aria-label="Comment on this message"]').filter(has_text="Comment")).evaluate("e=>e.click()"); pg.wait_for_timeout(600)
vis(pg.get_by_placeholder("Comment; it is sent with your next message…")).fill("check the zero VAT case")
vis(pg.get_by_role("button",name="Add comment")).click(); pg.wait_for_timeout(800)
t=panel.inner_text()
check("C10 errand stays open after a comment", count(panel,"Back to the quest")==1)
check("C10 errand says the comment waits", "1 comment waits in the quest's message box." in t)
shot("3-errand-with-a-waiting-comment")
if count(panel,"Go to the quest"): button(panel,"Go to the quest").click()
else: button(panel,"Back to the quest").click()
pg.wait_for_timeout(1000)
t=panel.inner_text()
check("C10 the quest shows the comment by its box", "check the zero VAT case" in t and count(panel,"Back to the quests")==1)
check("C9 typed words kept after an errand", box(panel).inner_text().strip()=="words for the quest")
vis(panel.locator('[aria-label="Remove comment"]')).click(); box(panel).fill("")
# C3 back
button(panel,"Back to the quests").click(); pg.wait_for_timeout(1200)
check("C3 back arrow returns to the list", "Release 2.4" in panel.inner_text() and count(panel,"Back to the quests")==0)
# C5 channel details
tab("Details").click(); pg.wait_for_timeout(800)
check("C5 channel details offer Rituals, History, Outpost", all(count(panel,n)>=1 or panel.get_by_text(n,exact=True).count()>=1 for n in ["Rituals","History","Outpost"]), panel.inner_text()[:80].replace("\n"," | "))
vis(panel.get_by_text("History",exact=True)).click(); pg.wait_for_timeout(1000)
check("C5 History opens in the panel", count(panel,"Back to the details")==1)
# R3: pressing the Outpost brings the list back
open_outpost()
check("C5 pressing the Outpost shows the quest list", tab("Quests").get_attribute("aria-selected")=="true" and "Release 2.4" in panel.inner_text())
# C7 expand and Escape
open_quest()
button(panel,"Expand the panel").click(); pg.wait_for_timeout(600)
w=widths(); check("C7 Expand gives the panel the channel's room", w["channel"]==0 and w["panel"]>900, w)
pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.keyboard.press("Escape"); pg.wait_for_timeout(600)
w=widths(); check("C7 Escape ends Expand", w["channel"]>0, w)
pg.keyboard.press("Escape"); pg.wait_for_timeout(600)
check("C7 a second Escape does not leave the quest", count(panel,"Back to the quests")==1)
# C6 hide, show, remembered
button(panel,"Hide the panel").click(); pg.wait_for_timeout(600)
w=widths(); check("C6 Hide gives the channel the room", w["panel"]==0 and w["channel"]>700, w)
check("C6 the channel offers Show the panel", count(channel,"Show the panel")==1)
button(channel,"Show the panel").click(); pg.wait_for_timeout(600)
check("C6 Show brings the panel back", widths()["panel"]>0)
button(panel,"Back to the quests").click(); pg.wait_for_timeout(800)
button(panel,"Hide the panel").click(); pg.wait_for_timeout(600)
load(); open_outpost()
check("C6 hidden panel stays hidden after a reload", widths()["panel"]==0)
if count(channel,"Show the panel"): button(channel,"Show the panel").click()
pg.wait_for_timeout(800)
# C13 widths
for wd,ht in [(820,800),(1100,800),(1440,900)]:
    size(wd,ht); pg.wait_for_timeout(1200); w=widths()
    side=pg.evaluate("document.getElementById('stage-channel').getBoundingClientRect().left")>200
    check(f"C13 at {wd}px both sides are at least 380px", w["channel"]>=380 and w["panel"]>=380, (w,"sidebar docked",side))
    check(f"C8 sidebar docked at {wd}px is {wd>=1100}", side==(wd>=1100))
# C11 archived errand
size(); open_quest(); tab("Details").click(); pg.wait_for_timeout(800)
vis(panel.get_by_role("button",name="Archive errand: Half-cent tests")).click(); pg.wait_for_timeout(2500)
t=panel.inner_text()
check("C11 archived errand is listed apart with Restore", "Archived errands" in t and count(panel,"Restore errand")==1, t[:160].replace("\n"," | "))
check("C11 an archived errand offers no ending buttons", count(panel,"Archive errand: Half-cent tests")==0 and count(panel,"Mark as done: Half-cent tests")==0)
shot("4-archived-errand-in-details")
if not count(panel,"Restore errand"): print("no Restore: stopping"); print(sum(ok for _,ok in results),"of",len(results),"passed"); raise SystemExit(1)
button(panel,"Restore errand").click(); pg.wait_for_timeout(2500)
check("C11 Restore brings the errand back", count(panel,"Archive errand: Half-cent tests")==1)
tab("Quests").click(); button(panel,"Back to the quests").click(); pg.wait_for_timeout(800)
# C12 narrow
size(800,800); pg.wait_for_timeout(2500)
check("C12 below 820px there is no panel", pg.locator("#stage-panel:visible").count()==0)
size(400,860); pg.wait_for_timeout(2500)
check("C12 phone width has no panel", pg.locator("#stage-panel:visible").count()==0)
size()
print("console errors", logs[:10])
print(sum(ok for _,ok in results),"of",len(results),"passed")
if not all(ok for _,ok in results): raise SystemExit(1)
