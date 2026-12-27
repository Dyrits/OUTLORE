"""Checks of the new quest screen (CHG-1072) against the running demo app, over Electron's debugging port.

Usage: python3 live-checks.py  (app from the cloud screenshot setup on 127.0.0.1:9377, with the demo seed).
It sets the three tiers, starts quests, and sends one message to the demo's fake harness. It exits 1 when a check
fails or the page logs an error other than the two BackHandler ones react-native-web always logs here.
"""
import json
import re
import sys

from playwright.sync_api import sync_playwright

playwright = sync_playwright().start()
page = playwright.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
page.set_default_timeout(8000)
cdp = page.context.new_cdp_session(page)
errors = []
page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
page.on("pageerror", lambda e: errors.append(str(e)))


def ask(request):
    """Sends one request to the service through the page and returns its value."""
    frame = page.evaluate(
        """async (request) => {
      const ws = new WebSocket(await window.outlore.endpoint());
      return await new Promise((resolve) => {
        ws.onopen = () => ws.send(JSON.stringify({ id: "check", request }));
        ws.onmessage = (e) => { const f = JSON.parse(e.data); if (f.id === "check") { ws.close(); resolve(f); } };
        setTimeout(() => resolve({ _tag: "Timeout" }), 8000);
      });
    }""",
        request,
    )
    assert frame["_tag"] == "Success", frame
    return frame.get("value")


def quests():
    value = ask(
        {"_tag": "ListMissions", "includeRituals": True, "isArchived": False, "search": None, "state": None, "workspaceId": None}
    )
    return value["missions"]


def pause(ms=2000):
    page.wait_for_timeout(ms)


def visible(locator):
    return locator.locator("visible=true")


def heading():
    return visible(page.get_by_text("What should this quest do?", exact=True))


def size(width, height, mobile=False):
    cdp.send(
        "Emulation.setDeviceMetricsOverride",
        {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile},
    )
    pause(1200)


def reload():
    page.reload()
    pause(9000)


def new_quest():
    """Presses the sidebar's button and returns the quest it made."""
    before = {quest["id"] for quest in quests()}
    visible(page.get_by_role("button", name="New quest", exact=True)).first.click()
    pause(3000)
    made = [quest for quest in quests() if quest["id"] not in before]
    assert len(made) == 1, made
    return made[0]


def radio(name):
    return visible(page.locator(f'[role=radio][aria-label^="{name}, "]')).first


def checked():
    found = visible(page.locator('[aria-label="Companion tiers"] [role=radio][aria-checked=true]'))
    return [found.nth(i).get_attribute("aria-label").split(",")[0] for i in range(found.count())]


def place_chip():
    return visible(page.get_by_role("button", name=re.compile(r"^In .*\. Move this quest$"))).first


def runner(quest):
    detail = ask({"_tag": "ReadMission", "missionId": quest["id"], "threadId": None})
    thread = detail["thread"]
    return thread["model"], thread["effort"], detail


def tier(model, effort):
    return {"accountId": None, "backups": [], "effort": effort, "harness": "claude", "model": model}


results = []


def check(name, fn):
    try:
        note = fn()
        results.append(("PASS", name, note or ""))
    except Exception as error:  # noqa: BLE001
        results.append(("FAIL", name, str(error).splitlines()[0][:220] if str(error) else type(error).__name__))


def change(settings):
    ask({"_tag": "ChangeSettings", "change": settings})


change(
    {
        "defaultMissionBudget": {"cost": None, "tokens": None},
        "tiers": {
            "Light": tier("claude-haiku-5-5", "low"),
            "Balanced": tier("claude-sonnet-5-5", "default"),
            "Heavy": {
                **tier("claude-opus-5-5", "high"),
                "backups": [{"accountId": None, "effort": "default", "harness": "claude", "model": "claude-haiku-5-5"}],
            },
        },
    }
)
size(1440, 900)
reload()
made = {}


def sidebar_button():
    # The Inbox page has no quest and no Outpost on show.
    visible(page.get_by_text("Inbox", exact=True)).first.click()
    pause(2000)
    assert heading().count() == 0
    made["first"] = new_quest()
    assert heading().count() == 1, f"headings: {heading().count()}"
    assert made["first"]["workspaceId"] is None, made["first"]["workspaceName"]
    assert place_chip().inner_text().startswith("In the Borderlands")


check("sidebar New quest opens the screen, in the Borderlands with nothing open", sidebar_button)


def fill(name):
    return radio(name).evaluate("e => getComputedStyle(e).backgroundColor")


def tier_choice():
    radio("Heavy").click()
    pause(2500)
    model, effort, _ = runner(made["first"])
    assert (model, effort) == ("claude-opus-5-5", "high"), (model, effort)
    panel = ask({"_tag": "ReadThreadPanel", "threadId": made["first"]["topThreadId"]})
    assert [b["model"] for b in panel["backups"]] == ["claude-haiku-5-5"], panel["backups"]
    assert checked() == ["Heavy"], checked()
    page.mouse.move(0, 0)
    assert fill("Heavy") != fill("Balanced"), "the chosen card is not filled"
    assert heading().count() == 1


check("choosing a tier card sets the quest's stack and keeps the screen", tier_choice)


def tier_keys():
    radio("Heavy").focus()
    page.keyboard.press("ArrowDown")
    pause(2500)
    assert checked() == ["Light"], checked()
    model, _, _ = runner(made["first"])
    assert model == "claude-haiku-5-5", model


check("arrow keys move and check among the tier cards", tier_keys)


def move():
    place_chip().click()
    pause(1200)
    visible(page.get_by_text("storefront", exact=True)).last.click()
    pause(1500)
    confirm = visible(page.get_by_role("button", name=re.compile(r"^Move"))).last
    held = next(q for q in quests() if q["id"] == made["first"]["id"])
    assert held["workspaceId"] is None, "moved before the confirmation"
    confirm.click()
    pause(3000)
    moved = next(q for q in quests() if q["id"] == made["first"]["id"])
    assert moved["workspaceName"] == "storefront", moved["workspaceName"]
    assert place_chip().inner_text().startswith("In storefront"), place_chip().inner_text()


check("the place chip moves the quest to an Outpost", move)


def recent():
    row = visible(page.get_by_role("button", name=re.compile(r"^Release 2\.4, "))).last
    assert visible(page.get_by_text("Recent in storefront", exact=True)).count() == 1
    row.click()
    pause(3000)
    assert heading().count() == 0, "the screen stayed over another quest"
    assert visible(page.get_by_text("Prepare the 2.4 release")).count() >= 1, "Release 2.4 is not the quest on show"


check("a recent quest of the place opens", recent)


def outpost_page():
    visible(page.get_by_text("storefront", exact=True)).first.click()
    pause(2500)
    visible(page.get_by_text("Inbox", exact=True)).first.click()
    pause(1500)
    visible(page.get_by_text("storefront", exact=True)).first.click()
    pause(2500)
    quest = new_quest()
    assert quest["workspaceName"] == "storefront", quest["workspaceName"]


check("New quest starts in the Outpost whose page is on show", outpost_page)


def start_in_open_outpost():
    quest = new_quest()
    assert quest["workspaceName"] == "storefront", quest["workspaceName"]
    made["second"] = quest


check("New quest starts in the open quest's Outpost", start_in_open_outpost)


def terminal():
    box = visible(page.locator("[contenteditable=true], textarea")).last
    box.click()
    page.keyboard.type("!")
    pause(2500)
    assert heading().count() == 0, "the screen stayed over an open terminal"
    assert visible(page.get_by_text("Close shell", exact=True)).count() == 1, "no terminal is drawn"


check("typing ! opens the terminal in the conversation's place", terminal)


def drawn_over(box, texts):
    """Whether one of the visible texts stands in the column of the given box, above it."""
    column = box.bounding_box()
    found = visible(texts)
    places = [found.nth(i).bounding_box() for i in range(found.count())]
    return any(
        column["x"] - 20 <= place["x"] < column["x"] + column["width"] and place["y"] < column["y"] for place in places
    )


def first_message():
    made["third"] = new_quest()
    assert heading().count() == 1
    box = visible(page.locator("[contenteditable=true], textarea")).last
    box.click()
    page.keyboard.type("Add a changelog entry")
    page.keyboard.press("Enter")
    pause(5000)
    assert heading().count() == 0, "the screen stayed after the first message"
    # The Outpost's column beside the quest repeats these words, so only those over this quest's message box count.
    assert drawn_over(box, page.get_by_text("Add a changelog entry", exact=True)), "no message is drawn"
    assert drawn_over(box, page.get_by_text(re.compile("Echo: .*Add a changelog entry"))), "no reply is drawn"


check("the first message replaces the screen with the conversation", first_message)


def default_budget():
    change({"defaultMissionBudget": {"cost": 5, "tokens": None}})
    pause(1000)
    quest = new_quest()
    _, _, detail = runner(quest)
    assert len(detail["budgetEvents"]) == 1, detail["budgetEvents"]
    assert heading().count() == 1, "a default budget's line hid the screen"


check("the screen shows when a default budget writes its line in the new quest", default_budget)
change({"defaultMissionBudget": {"cost": None, "tokens": None}})


def phone():
    size(400, 860, True)
    reload()
    visible(page.get_by_label("Search", exact=True)).first.click()
    pause(1500)
    visible(page.get_by_text("New quest", exact=False)).first.click()
    pause(3500)
    assert heading().count() == 1
    box = visible(page.locator("[contenteditable=true], textarea")).last
    card, under = radio("Heavy").bounding_box(), box.bounding_box()
    assert card["y"] + card["height"] <= under["y"], (card, under)
    assert visible(page.get_by_text("Describe the goal", exact=True)).count() == 1 or box.get_attribute("placeholder") == "Describe the goal"


check("on a phone the cards sit over the message box", phone)

for result in results:
    print(*result, sep=" | ")
print("console errors:", json.dumps([e[:160] for e in errors]))
unexpected = [e for e in errors if "BackHandler is not supported on web" not in e]
sys.exit(1 if unexpected or any(result[0] == "FAIL" for result in results) else 0)
