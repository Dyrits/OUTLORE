"""Live checks of the Inbox and Quick open (CHG-1071), driven on the running desktop app.

Needs the app on :9377 with the recording guide's storefront data: the quests "Fix checkout rounding" and "Release 2.4"
in storefront, "Postgres hosting" in the Borderlands. Run with the app's data folder, so the script can make those
three wait: a question on the first, a failed turn on the second, an unread reply on the third.

    python3 live-checks.py <data folder>
"""

import sqlite3
import sys
import time

from playwright.sync_api import sync_playwright

QUESTION = "Wants to run bun test test/cart.test.ts"
FAILURE = "The turn failed: usage limit reached"


def seed(folder):
    db = sqlite3.connect(f"{folder}/outlore.sqlite", timeout=10)

    def top_of(title):
        return db.execute(
            "select t.id, m.id from missions m join threads t on t.id = m.top_thread_id where m.title = ?", (title,)
        ).fetchone()

    thread, mission = top_of("Fix checkout rounding")
    db.execute(
        "insert or replace into questions(id, mission_id, thread_id, source, summary, details, asked_at, kind)"
        " values ('q-live', ?, ?, 'Harness', 'Wants to run `bun test test/cart.test.ts`', 'bun test', ?, 'Confirmation')",
        (mission, thread, int(time.time() * 1000)),
    )
    db.execute("delete from questions where id = 'q-b6'")
    db.execute("update threads set state = 'Attention' where id = ?", (thread,))
    db.execute("update threads set state = 'Failed', failure = ? where id = ?", (FAILURE, top_of("Release 2.4")[0]))
    db.execute("delete from thread_reads where thread_id = ?", (top_of("Postgres hosting")[0],))
    db.commit()


seed(sys.argv[1])
playwright = sync_playwright().start()
browser = playwright.chromium.connect_over_cdp("http://127.0.0.1:9377")
page = browser.contexts[0].pages[0]
cdp = page.context.new_cdp_session(page)
errors = []
page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
page.set_default_timeout(8000)


def size(width, height, mobile=False):
    cdp.send(
        "Emulation.setDeviceMetricsOverride",
        {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile},
    )
    page.wait_for_timeout(800)
    page.reload()
    page.wait_for_timeout(9000)


def shown(locator):
    return locator.locator("visible=true")


def row(title):
    return shown(page.locator(f'[aria-label^="{title}, "][role="button"]')).first


def rows_of(title):
    # An Inbox row's name has its label second, which a sidebar row's has not.
    return shown(page.locator(f'[aria-label^="{title}, "]')).filter(has_text=title)


def check(name, claim):
    try:
        claim()
        print("PASS", name)
    except Exception as error:  # noqa: BLE001 - each claim reports on its own
        print("FAIL", name, "-", str(error).splitlines()[0][:200])


def expect(condition, message):
    if not condition:
        raise AssertionError(message)


def inbox_row(title, label):
    return shown(page.locator(f'[aria-label^="{title}, {label}"]')).first


def open_inbox():
    shown(page.get_by_label("Inbox")).first.click()
    page.wait_for_timeout(2000)


def filtered(name):
    shown(page.get_by_text(name, exact=True)).first.click()
    page.wait_for_timeout(800)


size(1440, 900)
open_inbox()


def a1():
    question = inbox_row("Fix checkout rounding", "Asks you")
    expect(QUESTION in question.inner_text(), f"question row: {question.inner_text()!r}")
    expect("storefront" in question.inner_text(), "the desktop row does not name its Outpost")
    failure = inbox_row("Release 2.4", "Failed")
    expect(FAILURE in failure.inner_text(), f"failure row: {failure.inner_text()!r}")
    unread = inbox_row("Postgres hosting", "")
    lines = [line for line in unread.inner_text().split("\n") if line]
    expect(len(lines) >= 4 and len(lines[1]) > 30, f"unread row carries no words: {lines!r}")


check("A1 each row shows what it asks or says", a1)


def a2():
    question = inbox_row("Fix checkout rounding", "Asks you")
    unread = shown(page.locator('[aria-label^="Postgres hosting, "][aria-label*=" new, "]'))
    filtered("Needs you")
    expect(question.is_visible() and unread.count() == 0, "Needs you keeps the unread row")
    expect(inbox_row("Release 2.4", "Failed").is_visible(), "Needs you drops the failure")
    filtered("Unread")
    expect(unread.count() == 1, "Unread drops the unread row")
    expect(shown(page.locator('[aria-label^="Fix checkout rounding, Asks you"]')).count() == 0, "Unread keeps a question")
    filtered("All")
    expect(question.is_visible() and unread.count() == 1, "All does not bring every row back")


check("A2 the filters show one group at a time", a2)


def a3():
    inbox_row("Fix checkout rounding", "Asks you").click()
    page.wait_for_timeout(2500)
    expect(shown(page.get_by_role("button", name="Open quest")).count() == 1, "no Open quest button")


check("A3 the preview's button names what it opens", a3)


def palette():
    return page.get_by_role("dialog", name="Quick open")


def a4():
    shown(page.get_by_label("Search", exact=True)).first.click()
    page.wait_for_timeout(1500)
    text = palette().inner_text()
    at = [text.find(part) for part in ("Needs you", "Fix checkout rounding", "Release 2.4", "Actions", "New quest")]
    expect(all(index >= 0 for index in at) and at == sorted(at), f"order: {at} in {text!r}")
    needs = text[at[0] : text.find("Recent")] if "Recent" in text else ""
    expect("Release 2.4" in needs and "Fix checkout rounding" in needs, f"not both under Needs you: {needs!r}")
    expect("Ctrl+N" in text and "↵" in text, "the window names no keys")
    expect("Esc to close" not in text, "the footer is still there")


check("A4 the empty field lists what needs the owner first, with its keys", a4)


def a5():
    first = palette().get_by_role("button").first
    title = first.get_attribute("aria-label").split(",")[0]
    page.keyboard.press("Enter")
    page.wait_for_timeout(2500)
    expect(palette().count() == 0, "Quick open stayed open")
    expect(title == "Fix checkout rounding", f"first row is {title!r}")
    # The Inbox's preview shows the same question, so what tells the quest was opened is that the Inbox is gone.
    expect(shown(page.get_by_role("button", name="Open quest")).count() == 0, "the Inbox is still on show")
    expect(shown(page.get_by_text("Needs your approval")).count() >= 1, "the quest's question is not on show")


check("A5 Enter opens the first quest that needs the owner", a5)

size(400, 860, True)


def a6():
    question = inbox_row("Fix checkout rounding", "Asks you")
    lines = [line for line in question.inner_text().split("\n") if line]
    expect(QUESTION in lines, f"question row: {lines!r}")
    expect("storefront" not in lines, "the phone row names its Outpost")


check("A6 the phone's rows show the words and leave the Outpost out", a6)


def a7():
    shown(page.get_by_label("Search", exact=True)).first.click()
    page.wait_for_timeout(1500)
    text = palette().inner_text()
    expect("Ctrl" not in text and "↵" not in text, f"keys are named: {text!r}")
    # Every button of the sheet is a result row but the one that closes it.
    buttons = palette().get_by_role("button").all()
    rows = [button.bounding_box()["height"] for button in buttons if button.inner_text().strip() != "Close"]
    expect(len(rows) == len(buttons) - 1 and min(rows) >= 44, f"row heights {rows}")
    box = palette().bounding_box()
    expect(box["width"] == 400 and box["height"] == 860, f"the sheet does not fill the screen: {box}")
    last = palette().get_by_label("Open the Workshop").bounding_box()
    expect(last["y"] + last["height"] <= 860, f"the list is cut: {last}")
    placeholder = palette().get_by_role("textbox").get_attribute("placeholder")
    expect(placeholder == "Search quests or actions", f"placeholder {placeholder!r}")


check("A7 the phone's Quick open fills the screen, with no keys and rows of 44 or more", a7)

print("console errors:", len(errors), errors[:3])
browser.close()
playwright.stop()
