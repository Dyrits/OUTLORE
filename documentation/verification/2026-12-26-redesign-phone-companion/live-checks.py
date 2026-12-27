"""Live checks of the phone's Companion sheet on the running demo (CDP 9377).

Each check reads the host's answer back from the message box's own controls, not from the sheet alone.
It writes only to a quest that starts on Sonnet 5.5, High effort and the inherited permissions, and checks that it
leaves it so. It exits nonzero when a check fails.
"""
import sys, re
from playwright.sync_api import sync_playwright

quest = sys.argv[1] if len(sys.argv) > 1 else "Release 2.4"
p = sync_playwright().start()
b = p.chromium.connect_over_cdp("http://127.0.0.1:9377")
pg = b.contexts[0].pages[0]
pg.set_default_timeout(6000)
cdp = pg.context.new_cdp_session(pg)
cdp.send("Emulation.setDeviceMetricsOverride", {"width": 400, "height": 860, "deviceScaleFactor": 1, "mobile": True})
w = pg.wait_for_timeout
results = []


def check(name, fn):
    try:
        fn()
        results.append(True)
        print("PASS", name)
    except Exception as error:
        results.append(False)
        print("FAIL", name, "-", (str(error).splitlines() or ["assertion"])[0][:160])


def vis(locator):
    return locator.locator("visible=true").first


def model_button():
    return vis(pg.get_by_label("Companion (model)", exact=True)).text_content()


def permission_button():
    return vis(pg.get_by_label("Thread permissions", exact=True)).text_content()


def is_open():
    return pg.get_by_role("radiogroup", name="Model").locator("visible=true").count() == 1


def open_sheet():
    if not is_open():
        # Any other sheet left up by a failed check covers the chip.
        close_sheet()
        vis(pg.get_by_role("button", name="Companions", exact=True)).click()
        w(1500)
    assert is_open(), "the sheet did not open"


def close_sheet():
    if pg.get_by_label("Close", exact=True).locator("visible=true").count():
        vis(pg.get_by_label("Close", exact=True)).click()
        w(900)


def checked(group):
    return pg.get_by_role("radiogroup", name=group, exact=True).locator("visible=true").locator("[aria-checked=true]").all_text_contents()


def pick(group, name, exact=True):
    pg.get_by_role("radiogroup", name=group, exact=True).locator("visible=true").get_by_role("radio", name=name, exact=exact).click()
    w(1500)


def has(text):
    return pg.get_by_text(text, exact=True).locator("visible=true").count() > 0


pg.reload()
w(9000)
pg.get_by_text("Quests", exact=True).locator("visible=true").last.click()
w(2500)
vis(pg.get_by_text(quest)).click()
w(3000)


def opens():
    open_sheet()
    assert has("Companion"), "no heading Companion"
    assert len(checked("Model")) == 1 and checked("Model")[0].startswith("Sonnet 5.5"), checked("Model")
    assert checked("Effort") == ["High"], checked("Effort")
    assert checked("Permissions") == ["Auto"], checked("Permissions")
    assert has("This is the default set in the Workshop."), "the inherited mode is not said"


def inherited_stays():
    open_sheet()
    pick("Permissions", "Auto")
    assert has("This is the default set in the Workshop."), "pressing the inherited mode pinned it"
    close_sheet()
    assert permission_button().startswith("Default permissions (Auto)"), permission_button()


def own_mode():
    open_sheet()
    pick("Permissions", "Supervised")
    assert checked("Permissions") == ["Supervised"], checked("Permissions")
    close_sheet()
    assert permission_button().startswith("Supervised"), permission_button()
    open_sheet()
    vis(pg.get_by_role("button", name="Use the default (Auto)")).click()
    w(1500)
    assert checked("Permissions") == ["Auto"], checked("Permissions")
    close_sheet()
    assert permission_button().startswith("Default permissions (Auto)"), permission_button()


def model():
    open_sheet()
    pick("Model", re.compile(r"^Opus 5\.5"), exact=False)
    assert checked("Model")[0].startswith("Opus 5.5"), checked("Model")
    close_sheet()
    assert model_button().startswith("Opus 5.5"), model_button()


def effort():
    open_sheet()
    pick("Effort", "Low")
    assert checked("Effort") == ["Low"], checked("Effort")
    close_sheet()
    assert "Low" in model_button(), model_button()


def context_in_details():
    close_sheet()
    vis(pg.get_by_text("Details", exact=True)).click()
    w(2000)
    found = pg.get_by_text("Context", exact=False).locator("visible=true").count()
    pg.reload()
    w(9000)
    assert found > 0, "Details does not show the context"


def restore():
    open_sheet()
    pick("Model", re.compile(r"^Sonnet 5\.5"), exact=False)
    pick("Effort", "High")
    back = pg.get_by_role("button", name="Use the default (Auto)").locator("visible=true")
    if back.count():
        back.first.click()
        w(1500)
    close_sheet()
    assert model_button().startswith("Sonnet 5.5") and "High" in model_button(), model_button()
    assert permission_button().startswith("Default permissions (Auto)"), permission_button()


check("the chip opens the Companion sheet with what the thread runs on", opens)
# Anything else than the starting state would be lost by the writes below, so none is made.
if not results[0]:
    sys.exit("stopped before writing: the quest is not in the state these checks start from")
try:
    check("pressing the inherited permission mode leaves it inherited", inherited_stays)
    check("a permission mode of the thread's own applies and can go back", own_mode)
    check("another model applies to the thread", model)
    check("another effort applies to the thread", effort)
finally:
    check("the quest is left as it was found", restore)
check("context used is still in Details", context_in_details)
print(f"{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
