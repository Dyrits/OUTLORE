"""Checks of the Outpost's Quests and Rituals lists (CHG-1074) against the running demo app, over Electron's debugging
port.

Usage: python3 live-checks.py
The app listens on 127.0.0.1:9377, with its sidebar shown and an Outpost "storefront" (folder /tmp/storefront) holding
a quest titled "Release 2.4" that is not done. The run makes a Ritual and an empty quest and removes both, and marks
"Release 2.4" done and back. Exits 1 when a check fails or the page logs an error other than react-native-web's
BackHandler ones.
"""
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

RITUAL = "Proof ritual"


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


def listing():
    return ask(
        {"_tag": "ListMissions", "includeRituals": True, "isArchived": False, "search": None, "state": None, "workspaceId": None}
    )


def outpost_work(is_ritual):
    found = listing()
    outpost = next(o for o in found["workspaces"] if o["name"] == "storefront")
    return [m for m in found["missions"] if m["workspaceId"] == outpost["id"] and (m["ritual"] is not None) == is_ritual]


def pause(ms=2000):
    page.wait_for_timeout(ms)


def shown(locator):
    return locator.locator("visible=true")


def press(label, exact=True):
    shown(page.get_by_label(label, exact=exact)).first.click()
    pause(1500)


def view(width, height, is_phone=False):
    cdp.send(
        "Emulation.setDeviceMetricsOverride",
        {"deviceScaleFactor": 1, "height": height, "mobile": is_phone, "width": width},
    )
    pause(1500)


def tab(name):
    shown(page.get_by_role("tab", name=re.compile(rf"^{name}(, \d+)?$"))).first.click()
    pause(1500)


def rows(prefix):
    found = shown(page.locator(f'[aria-label^="{prefix}"]'))
    return [found.nth(i).get_attribute("aria-label") for i in range(found.count())]


def headings():
    """The group headings of the list that holds the search field."""
    return page.evaluate(
        """() => {
      const field = [...document.querySelectorAll('[aria-label="Search quests"]')].find((e) => e.offsetParent);
      let list = field;
      while (list && !list.querySelector('[aria-label^="Open quest: "]')) list = list.parentElement;
      return list ? [...list.querySelectorAll('[role="heading"]')].map((e) => e.textContent) : [];
    }"""
    )


def box(locator):
    return shown(locator).first.bounding_box()


def has_text(text):
    return shown(page.get_by_text(text, exact=True)).count() > 0


results = []


def check(name, fn):
    try:
        fn()
        results.append(("PASS", name, ""))
    except Exception as error:  # noqa: BLE001
        results.append(("FAIL", name, str(error).splitlines()[0][:220] if str(error) else type(error).__name__))


def open_outpost():
    view(1440, 900)
    page.reload()
    pause(14000)
    shown(page.get_by_text("storefront", exact=True)).first.click()
    pause(3000)


def quests_tab_and_groups():
    tab("Quests")
    quests = outpost_work(False)
    named = shown(page.get_by_role("tab", name=re.compile(r"^Quests, \d+$"))).first.get_attribute("aria-label")
    assert named == f"Quests, {len(quests)}", (named, len(quests))
    assert len(rows("Open quest: ")) == len(quests), (rows("Open quest: "), len(quests))
    assert headings() and set(headings()) <= {"Needs you", "Underway", "Resting", "Fulfilled"}, headings()
    assert shown(page.get_by_label("Search quests")).count() == 1


def search_narrows():
    tab("Quests")
    field = shown(page.get_by_label("Search quests")).first
    field.fill("release")
    pause(800)
    try:
        assert len(rows("Open quest: ")) == 1 and "Release 2.4" in rows("Open quest: ")[0], rows("Open quest: ")
        field.fill("zzz")
        pause(800)
        assert rows("Open quest: ") == [] and has_text("No quest has that title.")
    finally:
        field.fill("")
        pause(800)


def new_quest_and_delete():
    tab("Quests")
    before = {m["id"] for m in outpost_work(False)}
    # The list's own button stands beside the search field, right of the sidebar's.
    field = box(page.get_by_label("Search quests"))
    buttons = shown(page.get_by_role("button", name="New quest", exact=True))
    mine = next(
        buttons.nth(i)
        for i in range(buttons.count())
        if abs(buttons.nth(i).bounding_box()["y"] - field["y"]) < 24 and buttons.nth(i).bounding_box()["x"] > field["x"]
    )
    mine.click()
    pause(3000)
    made = [m for m in outpost_work(False) if m["id"] not in before]
    assert len(made) == 1 and made[0]["isEmpty"], made
    current = shown(page.locator('[aria-label^="Open quest: "][aria-current]'))
    assert current.count() == 1 and made[0]["title"] in current.first.get_attribute("aria-label")
    press(f"Actions for {made[0]['title']}")
    shown(page.get_by_role("menuitem", name="Delete quest")).first.click()
    pause(3000)
    assert {m["id"] for m in outpost_work(False)} == before


def mark_done_and_back():
    tab("Quests")
    state = lambda: next(m for m in outpost_work(False) if m["title"] == "Release 2.4")["state"]
    press("Actions for Release 2.4")
    shown(page.get_by_role("menuitem", name="Mark as done")).first.click()
    pause(2500)
    confirm = shown(page.get_by_text(re.compile(r"and mark as done$")))
    if confirm.count() > 0:
        confirm.first.click()
        pause(2500)
    assert state() == "Fulfilled", state()
    assert "Fulfilled" in headings() and "Open quest: Release 2.4, Fulfilled" in rows("Open quest: ")
    press("Actions for Release 2.4")
    shown(page.get_by_role("menuitem", name="Mark as not done")).first.click()
    pause(3000)
    assert state() != "Fulfilled", state()


def ritual_row_and_switch():
    tab("Rituals")
    assert f"Ritual: {RITUAL}, Every day at 03:00, not run yet" in rows("Ritual: "), rows("Ritual: ")
    is_on = lambda: next(r for r in ask({"_tag": "ListRituals"}) if r["title"] == RITUAL)["isOn"]
    assert is_on()
    press(f"{RITUAL} is on")
    pause(1500)
    assert not is_on()
    press(f"{RITUAL} is off")
    pause(1500)
    assert is_on()


def run_now():
    tab("Rituals")
    press(f"Run now: {RITUAL}")
    pause(5000)
    ritual = next(m for m in outpost_work(True) if m["title"] == RITUAL)["ritual"]
    assert ritual["lastRunState"] is not None, ritual
    note = next(r for r in rows("Ritual: ") if RITUAL in r)
    assert re.search(r", (running|needs you|(ran|failed|interrupted) (just now|\d+\w+ ago))$", note), note


def narrow_column():
    view(1000, 800)
    tab("Rituals")
    row = box(page.locator(f'[aria-label^="Ritual: {RITUAL}"]'))
    run = box(page.get_by_label(f"Run now: {RITUAL}"))
    assert run["y"] >= row["y"] + row["height"] - 1, (row, run)
    title = box(page.get_by_text(RITUAL, exact=True).last)
    assert title["width"] > 80, title


def open_outpost_on_phone():
    view(400, 860, True)
    page.reload()
    pause(14000)
    shown(page.get_by_text("Outposts", exact=True)).first.click()
    pause(1500)
    shown(page.get_by_text("storefront", exact=True)).first.click()
    pause(3000)


def phone_lists():
    open_outpost_on_phone()
    tab("Quests")
    assert rows("Open quest: "), "no quest row"
    assert shown(page.get_by_label("Search quests")).count() == 1, "no search field"
    tab("Rituals")
    assert any(RITUAL in r for r in rows("Ritual: ")), rows("Ritual: ")
    assert shown(page.get_by_role("button", name="New Ritual", exact=True)).count() == 0, "New Ritual on a phone"
    row = box(page.locator(f'[aria-label^="Ritual: {RITUAL}"]'))
    run = box(page.get_by_label(f"Run now: {RITUAL}"))
    assert run["y"] >= row["y"] + row["height"] - 1, (row, run)


def phone_tab_bar():
    open_outpost_on_phone()
    tab("Rituals")
    sizes = page.evaluate(
        """() => {
      const bar = [...document.querySelectorAll('[aria-label="Pane views"]')].find((e) => e.offsetParent);
      const selected = bar.querySelector('[role="tab"][aria-label="Rituals"]');
      const [measured, drawn] = [...selected.querySelectorAll('div[dir]')].map((e) => e.getBoundingClientRect().width);
      return { word: [measured, drawn], bar: [bar.scrollWidth, bar.clientWidth] };
    }"""
    )
    # The name is drawn at least as wide as it reads, so no letter is cut, and the bar holds no blank room.
    assert sizes["word"][1] >= sizes["word"][0], sizes
    assert sizes["bar"][0] <= sizes["bar"][1], sizes


view(1440, 900)
for ritual in ask({"_tag": "ListRituals"}):
    if ritual["title"] == RITUAL:
        ask({"_tag": "DeleteRitual", "ritualId": ritual["id"]})
ask(
    {
        "_tag": "CreateRitual",
        "fallbacks": [],
        "instruction": "Look.",
        "primary": {"accountId": None, "effort": "default", "harness": "claude", "model": "default"},
        "requestId": f"proof-{page.evaluate('Date.now()')}",
        "schedule": {"_tag": "Daily", "time": "03:00"},
        "title": RITUAL,
        "workspacePath": "/tmp/storefront",
    }
)
try:
    open_outpost()
    check("L1 the Quests tab holds the search, the Outpost's quests in groups, and their number", quests_tab_and_groups)
    check("L2 the search narrows by title and says when nothing matches", search_narrows)
    check("L3 New quest opens an empty quest, tinted in the list, whose menu deletes it", new_quest_and_delete)
    check("L4 the row menu marks a quest done and not done", mark_done_and_back)
    check("L5 a Ritual's row reads its schedule and switches it off and on", ritual_row_and_switch)
    check("L6 Run now starts a run and the row says how it stands", run_now)
    check("L7 a narrow column puts Run now and the switch under the name", narrow_column)
    check("L8 the phone lists both, without New Ritual, controls under the name", phone_lists)
    check("L9 the phone's tab bar shows the selected name whole and holds no blank room", phone_tab_bar)
finally:
    view(1440, 900)
    for ritual in ask({"_tag": "ListRituals"}):
        if ritual["title"] == RITUAL:
            ask({"_tag": "DeleteRitual", "ritualId": ritual["id"]})

unexpected = [e for e in errors if "BackHandler" not in e]
results.append(("PASS" if not unexpected else "FAIL", "L10 no unexpected console error", "; ".join(unexpected)[:300]))
for verdict, name, detail in results:
    print(verdict, name, detail)
sys.exit(1 if any(v == "FAIL" for v, _, _ in results) else 0)
