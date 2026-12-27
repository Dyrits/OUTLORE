"""Checks of the quest's page and panel (CHG-1075) against the running demo app, over Electron's debugging port.

Usage: python3 live-checks.py [screenshot-folder]
The app listens on 127.0.0.1:9377, with its sidebar shown, an Outpost "storefront" (folder /tmp/storefront) holding a
quest titled "Fix checkout rounding" that has had a turn, and a harness that answers without a sign-in. The run writes a
briefing and puts the old one back (both stay in the journal's log), renames the quest and renames it back, and opens an
errand that it deletes. Exits 1 when a check fails or the page logs an error other than react-native-web's BackHandler
ones.
"""
import re
import sys
import uuid

from playwright.sync_api import sync_playwright

playwright = sync_playwright().start()
page = playwright.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
page.set_default_timeout(8000)
cdp = page.context.new_cdp_session(page)
errors = []
page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
page.on("pageerror", lambda e: errors.append(str(e)))

QUEST = "Fix checkout rounding"
BRIEFING = "Totals are rounded per discounted line. Tests pass."
ERRAND = "Check the rounding of refunds."
shots = sys.argv[1] if len(sys.argv) > 1 else None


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
        {"_tag": "ListMissions", "includeRituals": False, "isArchived": False, "search": None, "state": None, "workspaceId": None}
    )["missions"]


def pause(ms=2000):
    page.wait_for_timeout(ms)


def shown(locator):
    return locator.locator("visible=true")


def view(width, height, is_phone=False):
    cdp.send(
        "Emulation.setDeviceMetricsOverride",
        {"deviceScaleFactor": 1, "height": height, "mobile": is_phone, "width": width},
    )
    pause(1000)


def shot(name):
    if shots:
        page.screenshot(path=f"{shots}/{name}.png")


def button(name):
    return shown(page.get_by_role("button", name=name)).first


def row(name):
    """A row of the panel that can be pressed, by the name it starts with."""
    return button(re.compile(rf"^{name}"))


def has_text(text):
    return shown(page.get_by_text(text, exact=True)).count() > 0


def panel_text():
    """The text of the panel's scrolling column: the nearest scroller around the "What it knows" heading."""
    return page.evaluate(
        """() => {
      const heading = [...document.querySelectorAll('[role="heading"]')]
        .find((e) => e.textContent === 'What it knows' && e.offsetParent);
      let box = heading;
      while (box && !['auto', 'scroll'].includes(getComputedStyle(box).overflowY)) box = box.parentElement;
      return box ? box.innerText : '';
    }"""
    )


results = []


def check(name, fn):
    try:
        fn()
        results.append(("PASS", name, ""))
    except Exception as error:  # noqa: BLE001
        results.append(("FAIL", name, str(error).splitlines()[0][:220] if str(error) else type(error).__name__))


def open_quest():
    view(1440, 900)
    page.reload()
    pause(14000)
    shown(page.locator(f'[aria-label^="{QUEST}"]')).first.click()
    pause(2500)
    shown(page.get_by_role("tab", name=re.compile("^Quest$"))).first.click()
    pause(2500)


quest = None


def briefing_of(mission_id):
    return ask({"_tag": "ReadJournal", "missionId": mission_id})


def rewrite(mission_id, text):
    ask(
        {
            "_tag": "RewriteBriefing",
            "basedOn": briefing_of(mission_id)["version"],
            "briefing": text,
            "entry": None,
            "missionId": mission_id,
            "requestId": str(uuid.uuid4()),
        }
    )
    pause(2500)


def groups_in_order():
    text = panel_text()
    names = ["Briefing", "What it knows", "Context used", "Companions", "Spending"]
    places = [text.find(name) for name in names]
    assert -1 not in places and places == sorted(places), list(zip(names, places))
    # The header above names a plain quest: the panel does not repeat it.
    assert QUEST not in text, "the panel repeats the quest's name"


def briefing_and_journal():
    before = briefing_of(quest["id"])["briefing"]
    rewrite(quest["id"], BRIEFING)
    try:
        assert has_text(BRIEFING), panel_text()[:200]
        count = len(briefing_of(quest["id"])["entries"])
        value = "1 entry" if count == 1 else f"{count} entries"
        assert value in row("Journal").inner_text(), (value, row("Journal").inner_text())
        shot("d-briefing")
        button(re.compile("^Open the journal")).click()
        pause(2000)
        assert has_text(f"Journal · {QUEST}"), "the journal did not open"
        shown(page.get_by_text("← Quest", exact=True)).first.click()
        pause(1500)
    finally:
        rewrite(quest["id"], before)


def what_it_knows():
    text = panel_text()
    for line in ["Folder\n/tmp/storefront", "Lore\nNo entries", "Outpost\nstorefront"]:
        assert line in text, (line, text)
    assert re.search(r"Skills and tools\n\d+ on\b", text), text
    assert re.search(r"Connectors\n(None installed|None on)\nContext used", text), text


def skills_and_tools():
    row("Skills and tools").click()
    pause(1500)
    try:
        assert has_text("Outlore") and has_text("open_thread"), "the tools are not listed"
        assert has_text("No skills found.") or has_text("Available skills"), "the skills are not listed"
    finally:
        # The panel's own Back: the column's header has an arrow with a longer name.
        shown(page.get_by_text("Back", exact=True)).first.click()
        pause(1000)


def context_card():
    text = panel_text()
    card = text[text.index("Context used") : text.index("Companions")]
    assert re.search(r"[\d,]+ of [\d,]+ tokens", card) and re.search(r"[\d.]+%", card), card
    for part in ["Instructions", "Lore", "Journal", "Messages", "Tools and results"]:
        assert re.search(rf"{part} [\d,]+", card), (part, card)


def rename_from_menu():
    def rename(to):
        button("Quest options").click()
        pause(800)
        shown(page.get_by_role("menuitem", name="Rename quest")).first.click()
        pause(800)
        field = shown(page.get_by_label("Quest title")).first
        field.fill(to)
        shot("d-rename")
        button("Save").click()
        pause(2500)

    name = lambda: next(q for q in quests() if q["id"] == quest["id"])["title"]
    rename("Fix checkout totals")
    try:
        assert name() == "Fix checkout totals", name()
        assert shown(page.get_by_label("Quest title")).count() == 0, "the dialog stayed open"
    finally:
        rename(QUEST)
    assert name() == QUEST, name()


def schedule_as_ritual():
    button("Schedule as a Ritual").click()
    pause(2000)
    assert shown(page.get_by_text(re.compile("New Ritual"))).count() > 0, "no Ritual form"
    button("Cancel").click()
    pause(1500)


def errand_panel():
    top = ask({"_tag": "ReadMission", "missionId": quest["id"], "threadId": None})
    errand = ask(
        {
            "_tag": "OpenThread",
            "attachmentIds": [],
            "effort": "default",
            "model": "default",
            "parentThreadId": top["thread"]["id"],
            "requestId": str(uuid.uuid4()),
            "shouldStartAnyway": True,
            "text": ERRAND,
        }
    )
    pause(5000)
    detail = ask({"_tag": "ReadMission", "missionId": quest["id"], "threadId": None})
    made = next(t for t in detail["threads"] if t["id"] not in {x["id"] for x in top["threads"]})
    try:
        view(400, 860, True)
        page.reload()
        pause(9000)
        shown(page.get_by_text(QUEST)).first.click()
        pause(3000)
        button(re.compile("errand")).click()
        pause(1200)
        shown(page.get_by_text(made["title"], exact=True)).last.click()
        pause(2500)
        button("Details").click()
        pause(2000)
        shot("p-errand-details")
        text = panel_text()
        # The small label, then the errand's own title under it.
        assert text.startswith(f"Errand\n{made['title']}\n"), text[:80]
        assert f"Quest\n{QUEST}" in text and "Outpost\nstorefront" in text, text
        assert shown(page.get_by_role("button", name=re.compile("^Outpost"))).count() == 0, "an errand can be moved"
    finally:
        preview = ask({"_tag": "PreviewDeletion", "threadId": made["id"]})
        ask({"_tag": "DeleteThread", "confirmation": preview["confirmation"], "threadId": made["id"]})


def phone_details():
    view(400, 860, True)
    page.reload()
    pause(9000)
    shown(page.get_by_text(QUEST)).first.click()
    pause(3000)
    button("Details").click()
    pause(2000)
    shot("p-details")
    heading = shown(page.get_by_role("heading", name="Details", exact=True)).first.bounding_box()
    named = [b for b in (shown(page.get_by_text(QUEST, exact=True)).all()) if 0 < b.bounding_box()["y"] - heading["y"] < 40]
    assert named, "no quest name under Details"
    button("Hide quest panel").click()
    pause(1500)
    assert shown(page.get_by_role("heading", name="Details", exact=True)).count() == 0, "the panel stayed"


open_quest()
quest = next(q for q in quests() if q["title"] == QUEST)
shot("d-quest")
check("the groups stand in order and the quest is not named twice", groups_in_order)
check("the briefing shows, the journal row counts, and the card opens the journal", briefing_and_journal)
check("the rows say the folder, the lore, the outpost, the tools and the connectors", what_it_knows)
check("Skills and tools lists both, with a way back", skills_and_tools)
check("the context card gives the tokens, the share and each part", context_card)
check("Rename quest in the menu renames the quest", rename_from_menu)
check("Schedule as a Ritual opens the Ritual form", schedule_as_ritual)
check("the phone heads the panel Details, names the quest and goes back", phone_details)
check("an errand's panel names the errand and its quest, and cannot move it", errand_panel)

view(1440, 900)
for result in results:
    print(*result, sep=" | ")
unexpected = [e for e in errors if "BackHandler is not supported on web" not in e]
print("console errors:", [e[:200] for e in unexpected])
sys.exit(1 if unexpected or any(result[0] == "FAIL" for result in results) else 0)
