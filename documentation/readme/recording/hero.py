"""Takes the README's six screenshots into /tmp/outlore-demo/out/.

Run on a freshly seeded demo (`bash /tmp/outlore-demo/scripts/reset.sh`, app running, CDP on 9377): this plays the
conversations the pictures show, picks the Outlore theme, then takes them.
"""

import base64
import json
import pathlib
import subprocess

from playwright.sync_api import sync_playwright

DEMO = pathlib.Path("/tmp/outlore-demo")
OUT = DEMO / "out"
OUT.mkdir(exist_ok=True)

p = sync_playwright().start()
pg = p.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
pg.set_default_timeout(15000)
cdp = pg.context.new_cdp_session(pg)
wait = pg.wait_for_timeout


def add_replies():
    """Scripted replies beyond the recording's: the channel's short answer, the errand, and the Inbox's quests."""
    rules = json.loads((DEMO / "demo.json").read_text())

    def rule(match, reply, tool=None, arguments=None):
        entry = {"match": match, "reply": reply}
        if tool:
            entry["lines"] = [f"call {tool} {json.dumps(arguments)}"]
        return entry

    extra = [
        rule("Quest messages posted since you last read", "Noted. The quest's report is above."),
        rule(
            "Have an errand write the regression tests",
            "Started an errand for the regression cases.",
            "open_thread",
            {"title": "Half-cent tests", "request": "Write regression tests for half-cent lines."},
        ),
        rule(
            "List the accessibility gaps in checkout",
            "Three gaps: the quantity field has no label, the coupon error is not announced, and the pay button is "
            "skipped by the keyboard. I can fix all three in one change.",
            "set_mission_title",
            {"title": "Checkout accessibility"},
        ),
        rule(
            "Draft the changelog for the coupon fix",
            "**Fixed**: an expired coupon now says the date it expired.",
            "set_mission_title",
            {"title": "Coupon changelog"},
        ),
    ]
    (DEMO / "demo.json").write_text(json.dumps(extra + rules, indent=1))


def size(width=1440, height=900, mobile=False):
    cdp.send(
        "Emulation.setDeviceMetricsOverride",
        {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile},
    )


def scheme(name):
    cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": name}]})
    wait(1500)


def shot(name, width=1440, height=900):
    # Electron ignores the device scale in Playwright's screenshot, so ask the page for twice the size.
    pg.mouse.move(width - 2, height - 2)
    wait(600)
    clip = {"x": 0, "y": 0, "width": width, "height": height, "scale": 2}
    data = cdp.send("Page.captureScreenshot", {"format": "png", "clip": clip})
    (OUT / f"{name}.png").write_bytes(base64.b64decode(data["data"]))
    print("saved", name, flush=True)


def seen(locator):
    return locator.locator("visible=true")


def press(name, exact=True, role="button", last=False):
    found = seen(pg.get_by_role(role, name=name, exact=exact))
    (found.last if last else found.first).click()
    wait(1500)


def click_text(text, last=False):
    found = seen(pg.get_by_text(text, exact=True))
    (found.last if last else found.first).click()
    wait(1500)


def fresh():
    pg.reload()
    wait(10000)
    if seen(pg.get_by_role("button", name="Show sidebar", exact=False)).count():
        press("Show sidebar", exact=False)
    expand = seen(pg.get_by_role("button", name="Expand storefront", exact=True))
    if expand.count():
        expand.first.click()
        wait(900)


def quest(title):
    back = seen(pg.get_by_role("button", name="Back to the quest list"))
    if back.count():
        back.first.click()
        wait(800)
    press(f"{title}, ", exact=False)


def tab(name):
    press(name, role="tab", last=True)


def box():
    return seen(pg.locator("[role=textbox][contenteditable=true]")).last


def send(text, settle=7000):
    box().click()
    wait(300)
    pg.keyboard.type(text)
    wait(400)
    pg.keyboard.press("Enter")
    wait(settle)


def model(harness, name):
    seen(pg.get_by_role("radio", name=harness, exact=False)).last.click()
    wait(1200)
    click_text(name, last=True)


def save_preset(name):
    press("Save as new")
    seen(pg.get_by_placeholder("Preset name")).last.fill(name)
    wait(600)
    press("Save preset")


def play():
    press("storefront")
    quest("Fix checkout rounding")
    send("bun test fails. Expected: 65.60, Received: 65.61. Fix it.")
    send("Have an errand write the regression tests.", 9000)
    tab("Companions")
    press("Opus 5.5, Claude Code", exact=False)
    model("Codex", "GPT-5.5")
    save_preset("Codex review")
    tab("Missives")
    send("Review the diff before I merge.")
    quest("Release 2.4")
    tab("Companions")
    press("Sonnet 5.5, Claude Code", exact=False)
    press("+ Add a model")
    model("Codex", "GPT-5.5")
    save_preset("Sonnet with Codex backup")
    tab("Missives")
    send("Draft the 2.4 release notes.", 9000)
    box().click()
    pg.keyboard.type("#")
    wait(1300)
    pg.keyboard.type("Fix", delay=120)
    wait(1100)
    pg.keyboard.press("Enter")
    wait(800)
    pg.keyboard.type(" is the fix ready? Ask it to tell you once merged.")
    wait(400)
    pg.keyboard.press("Enter")
    wait(10000)


def start(key, text, harness, model_id):
    request = {
        "_tag": "StartMission",
        "attachmentIds": [],
        "effort": "medium",
        "harness": harness,
        "model": model_id,
        "requestId": key,
        "text": text,
        "workspacePath": "/tmp/storefront",
    }
    sent = subprocess.run(
        ["python3", str(DEMO / "scripts/req.py"), json.dumps(request)], capture_output=True, text=True, check=True
    )
    assert '"Success"' in sent.stdout, sent.stdout[:400]


add_replies()
size()
scheme("light")
fresh()
press("Workshop")
click_text("Realms")
wait(2500)
press("Outlore")
play()

for name in ["light", "dark"]:
    scheme(name)
    fresh()
    press("storefront")
    quest("Fix checkout rounding")
    tab("Missives")
    for x in (1150, 580):
        pg.mouse.move(x, 450)
        pg.mouse.wheel(0, 8000)
        wait(800)
    shot(f"quest-{name}")

scheme("light")
fresh()
press("storefront")
quest("Fix checkout rounding")
tab("Companions")
click_text("Sonnet with Codex backup")
shot("companions")

fresh()
press("Workshop")
click_text("Connectors")
wait(4000)
shot("workshop-connectors")

# A phone on the Release 2.4 quest.
size(412, 892, mobile=True)
pg.reload()
wait(10000)
click_text("Quests", last=True)
click_text("Release 2.4")
wait(4000)
pg.mouse.move(206, 450)
pg.mouse.wheel(0, 8000)
wait(1500)
shot("phone", 412, 892)

# The Inbox is opened first: work that arrives while it shows stays unread.
size()
fresh()
click_text("Inbox")
start("hero-inbox-1", "List the accessibility gaps in checkout.", "claude", "claude-opus-5-5")
start("hero-inbox-2", "Draft the changelog for the coupon fix.", "codex", "gpt-5.5")
wait(20000)
press("Checkout accessibility, ", exact=False, last=True)
wait(3000)
shot("chronicle")
