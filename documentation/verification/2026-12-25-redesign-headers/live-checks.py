"""Checks of the wide pane headers (CHG-1073) against the running demo app, over Electron's debugging port.

Usage: python3 live-checks.py
The app listens on 127.0.0.1:9377, seeded just before, with its sidebar shown and an Outpost "storefront" (folder
/tmp/storefront) expanded, holding a quest titled "Release 2.4". The run starts two quests and deletes them, and marks
"Release 2.4" done and back. Exits 1 when a check fails or the page logs an error other than react-native-web's
BackHandler ones.
"""
import atexit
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
    return ask(
        {"_tag": "ListMissions", "includeRituals": True, "isArchived": False, "search": None, "state": None, "workspaceId": None}
    )["missions"]


def pause(ms=2000):
    page.wait_for_timeout(ms)


def shown(locator):
    return locator.locator("visible=true")


def button(name, exact=True):
    return shown(page.get_by_role("button", name=name, exact=exact))


def menu_entries():
    button("Quest options").last.click()
    pause(1000)
    found = shown(page.locator("[role=menuitem], [role=menu] [role=checkbox], [role=checkbox]"))
    return [found.nth(i).inner_text().replace("✓ ", "").strip() for i in range(found.count())]


def close_menu():
    shown(page.get_by_label("Close the menu")).first.click(position={"x": 5, "y": 5})
    pause(800)


results = []


def check(name, fn):
    try:
        fn()
        results.append(("PASS", name, ""))
    except Exception as error:  # noqa: BLE001
        results.append(("FAIL", name, str(error).splitlines()[0][:220] if str(error) else type(error).__name__))


cdp.send("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
page.reload()
pause(10000)
# A new quest, so the run owns what it marks and archives.
before = {quest["id"] for quest in quests()}
button("New quest").first.click()
pause(3000)
made = next(quest for quest in quests() if quest["id"] not in before)
# Both quests the run starts, whichever `made` names by then.
created = [made["id"]]


def remove_leftovers():
    """Removes the quests the run started and a failed check left behind."""
    for quest_id in created:
        if any(quest["id"] == quest_id for quest in quests()):
            preview = ask({"_tag": "PreviewEnding", "ending": "Archived", "missionId": quest_id})
            ask({"_tag": "EndMission", "ending": "Archived", "missionId": quest_id, "snapshot": preview["snapshot"]})


atexit.register(remove_leftovers)


def quest_now():
    return next((quest for quest in quests() if quest["id"] == made["id"]), None)


def state_beside_title():
    state = shown(page.get_by_text("Fresh", exact=True))
    done = button("Mark as done").last.bounding_box()
    menu = button("Quest options").last.bounding_box()
    boxes = [state.nth(i).bounding_box() for i in range(state.count())]
    beside = [box for box in boxes if abs(box["y"] - done["y"]) < 20 and box["x"] < done["x"] < menu["x"]]
    assert beside, "no state in the header, left of Done and the menu"


check("the header names the quest's state", state_beside_title)


def done_in_words():
    assert button("Mark as done").last.inner_text().strip() == "Done", button("Mark as done").last.inner_text()


check("Done is a button with its word", done_in_words)


def menu_of_the_quest():
    entries = menu_entries()
    close_menu()
    assert "Delete quest" in entries and "New quest" in entries, entries
    assert button("Archive quest").count() == 0 and button("Delete quest").count() == 0, "an icon is left in the header"


check("an empty quest's menu holds Delete and New quest, with no icon beside it", menu_of_the_quest)


def outpost_folder():
    shown(page.get_by_text("storefront", exact=True)).first.click()
    pause(2500)
    folder = shown(page.get_by_text("/tmp/storefront", exact=True))
    assert folder.count() >= 1, "no folder beside the Outpost's name"
    box = folder.first.bounding_box()
    names = shown(page.get_by_text("storefront", exact=True))
    boxes = [names.nth(i).bounding_box() for i in range(names.count())]
    assert any(abs(name["y"] - box["y"]) < 12 and name["x"] < box["x"] for name in boxes), "the folder follows no name"


check("an Outpost's header shows its folder", outpost_folder)


def marking_done():
    shown(page.get_by_label(re.compile("^Release 2.4"))).last.click()
    pause(3000)
    release = next(quest for quest in quests() if quest["title"] == "Release 2.4")
    button("Mark as done").last.click()
    pause(3000)
    done = next(quest for quest in quests() if quest["id"] == release["id"])
    assert done["state"] == "Fulfilled", done["state"]
    button("Mark as not done").last.click()
    pause(3000)
    back = next(quest for quest in quests() if quest["id"] == release["id"])
    assert back["state"] != "Fulfilled", back["state"]


check("Done marks the quest and takes the mark back", marking_done)


def new_quest_from_menu():
    known = {quest["id"] for quest in quests()}
    button("Quest options").last.click()
    pause(1000)
    shown(page.get_by_role("menuitem", name="New quest")).last.click()
    pause(3000)
    fresh = [quest for quest in quests() if quest["id"] not in known]
    assert len(fresh) == 1, fresh
    made["id"] = fresh[0]["id"]
    created.append(fresh[0]["id"])


check("the menu's New quest starts one", new_quest_from_menu)


def delete_from_menu():
    button("Quest options").last.click()
    pause(1000)
    shown(page.get_by_role("menuitem", name="Delete quest")).last.click()
    pause(3000)
    assert quest_now() is None, "the empty quest is still listed"
    archived = ask(
        {"_tag": "ListMissions", "includeRituals": True, "isArchived": True, "search": None, "state": None, "workspaceId": None}
    )["missions"]
    assert made["id"] not in [quest["id"] for quest in archived], "the empty quest was archived, not deleted"


check("the menu's Delete removes an empty quest", delete_from_menu)

for result in results:
    print(*result, sep=" | ")
print("console errors:", json.dumps([e[:160] for e in errors]))
unexpected = [e for e in errors if "BackHandler is not supported on web" not in e]
sys.exit(1 if unexpected or any(result[0] == "FAIL" for result in results) else 0)
