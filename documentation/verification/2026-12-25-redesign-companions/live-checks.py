"""Checks a Companions tab on the running desktop app (CDP on port 9377, demo data).

Needs the Outpost "storefront" with its Companions tab, and the presets "Deep work" (3 models) and "Quick fixes"
(2 models); saves them when they are missing. Choosing a tile hands its models to that Outpost's conversation; no
saved preset is overwritten.

Run: python3 live-checks.py
"""
import re
from playwright.sync_api import sync_playwright

results = []


def check(name, run):
    try:
        run()
        results.append(("PASS", name, ""))
    except Exception as error:  # noqa: BLE001
        results.append(("FAIL", name, str(error).split("\n")[0][:160]))
        page.keyboard.press("Escape")
        page.wait_for_timeout(500)
        # A name form or a draft left open would fail the next check too.
        for leftover in ["Cancel", "Discard"]:
            found = page.get_by_role("button", name=leftover, exact=True).locator("visible=true")
            if found.count() and found.first.is_enabled():
                found.first.click()
                page.wait_for_timeout(600)


with sync_playwright() as playwright:
    page = playwright.chromium.connect_over_cdp("http://127.0.0.1:9377").contexts[0].pages[0]
    cdp = page.context.new_cdp_session(page)
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)[:200]))
    wait = page.wait_for_timeout

    def button(name):
        return page.get_by_role("button", name=name, exact=True).locator("visible=true").first

    def rows():
        return page.locator('[aria-label^="Companion "][aria-label$=" options"]').locator("visible=true").count()

    def titles():
        """The models of the order of use, top down."""
        return page.evaluate(
            """() => [...document.querySelectorAll('[aria-expanded][aria-label*=", "]')]
              .filter((row) => row.getBoundingClientRect().width)
              .map((row) => row.getAttribute('aria-label').split(',')[0])"""
        )

    def rows_shown():
        return page.locator('[aria-expanded][aria-label*=", "]').locator("visible=true")

    def unfolded():
        return [index for index in range(rows_shown().count()) if rows_shown().nth(index).get_attribute("aria-expanded") == "true"]

    def menu(row, item):
        button(f"Companion {row} options").click()
        wait(500)
        page.get_by_role("menuitem", name=item, exact=True).click()
        wait(800)

    def tile(name):
        return page.get_by_role("radio", name=f"Preset {name}").locator("visible=true").first

    cdp.send("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
    page.reload()
    wait(12000)
    page.locator('[aria-label^="Fix checkout rounding"]').locator("visible=true").first.click()
    wait(2500)
    page.get_by_text("Companions", exact=True).locator("visible=true").first.click()
    wait(2000)

    def save(name, removals):
        button("+ Add a companion").click()
        wait(800)
        while rows() < 3:
            button("+ Add a model").click()
            wait(800)
        for _ in range(removals):
            menu(rows(), "Remove")
        button("Save as new").click()
        wait(600)
        page.get_by_label("Preset name").locator("visible=true").first.fill(name)
        button("Save preset").click()
        wait(2500)

    for preset, removals in (("Deep work", 0), ("Quick fixes", 1)):
        if tile(preset).count() == 0:
            save(preset, removals)
    tile("Quick fixes").click()
    wait(2500)

    def tiles_and_order():
        tile("Deep work").click()
        wait(2500)
        assert tile("Deep work").get_attribute("aria-checked") == "true"
        assert tile("Quick fixes").get_attribute("aria-checked") == "false"
        assert re.fullmatch(r"Deep work\n3 models", tile("Deep work").inner_text()), tile("Deep work").inner_text()
        assert tile("Quick fixes").inner_text() == "Quick fixes\n2 models"
        for text in ["Presets", "Order of use", "Deep work", "Primary"]:
            assert page.get_by_text(text, exact=True).locator("visible=true").count(), text
        assert rows() == 3 and len(titles()) == 3, (rows(), titles())
        shown = [rows_shown().nth(index).inner_text().split("\n") for index in range(3)]
        assert [lines[0] for lines in shown] == ["1", "2", "3"], shown
        assert [lines[-1] == "Primary" for lines in shown] == [True, False, False], shown
        assert all(rows_shown().nth(index).locator("svg").count() for index in range(3)), "a row has no provider mark"
        deep, quick = tile("Deep work").bounding_box(), tile("Quick fixes").bounding_box()
        assert deep["y"] == quick["y"] and quick["x"] > deep["x"], "the tiles are not side by side"

    def change_unfolds():
        row = rows_shown().nth(1)
        assert row.get_attribute("aria-expanded") == "false"
        menu(2, "Change")
        assert row.get_attribute("aria-expanded") == "true"
        assert page.get_by_placeholder("Search models").locator("visible=true").count() == 1
        row.click()
        wait(500)
        assert unfolded() == [], unfolded()
        row.click()
        wait(500)
        assert unfolded() == [1], unfolded()
        row.click()
        wait(500)

    def move_and_remove():
        # The third model is changed first, in the draft, so that no two rows read alike.
        menu(3, "Change")
        page.get_by_text("Sonnet 5.5", exact=True).locator("visible=true").first.click()
        wait(800)
        before = titles()
        assert len(set(before)) == 3, before
        menu(1, "Move down")
        assert titles() == [before[1], before[0], before[2]], (before, titles())
        assert page.get_by_text("You changed this companion.").locator("visible=true").count()
        menu(2, "Move up")
        assert titles() == before, titles()
        menu(3, "Change")
        menu(3, "Move up")
        assert titles() == [before[0], before[2], before[1]], titles()
        assert unfolded() == [1], ("the unfolded row did not follow its model", unfolded())
        menu(2, "Remove")
        assert titles() == before[:2], titles()
        drafted = tile("Deep work").inner_text()
        assert "unsaved" in drafted and "2 models" in drafted, drafted
        button("Discard").click()
        wait(1000)
        assert len(titles()) == 3 and titles()[:2] == before[:2], titles()

    def long_name():
        """A name of the greatest length, written into the page and saved nowhere."""
        for name in ["A preset for long careful work " * 2, "w" * 80]:
            found = page.evaluate(
                """(name) => {
                  const heading = [...document.querySelectorAll('*')].find((each) =>
                    each.children.length === 0 && each.textContent === 'Order of use' && each.getBoundingClientRect().width);
                  const note = heading.nextElementSibling;
                  const kept = note.textContent;
                  note.textContent = name;
                  let scroller = heading;
                  while (scroller && !['auto', 'scroll'].includes(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
                  const found = { heading: heading.scrollWidth - heading.clientWidth, width: heading.getBoundingClientRect().width,
                    past: scroller.scrollWidth - scroller.clientWidth };
                  note.textContent = kept;
                  return found;
                }""",
                name,
            )
            assert found["heading"] <= 0 and found["width"] > 60 and found["past"] <= 0, (name[:12], found)

    def drop_line_room():
        clipped = page.evaluate(
            """() => {
              let node = [...document.querySelectorAll('[aria-label="Companion 1 options"]')]
                .find((each) => each.getBoundingClientRect().width);
              for (let step = 0; step < 6 && node; step += 1, node = node.parentElement)
                if (getComputedStyle(node).overflow !== 'visible' && getComputedStyle(node).overflowY === getComputedStyle(node).overflowX
                  && node.getBoundingClientRect().height > 100) return true;
              return false;
            }"""
        )
        assert not clipped, "the rows' card clips what is drawn outside a row"

    def refusal(open_label, save_label):
        button(open_label).click()
        wait(600)
        page.get_by_label("Preset name").locator("visible=true").first.fill("Quick fixes")
        button(save_label).click()
        wait(1500)
        alert = page.get_by_role("alert").locator("visible=true").first
        assert "already in use" in alert.inner_text()
        box = alert.bounding_box()
        footer = button("+ Add a model").bounding_box()
        column = footer["x"]
        assert column >= tile("Deep work").bounding_box()["x"] - 1, "the column was pushed sideways"
        assert box["x"] >= column - 1 and box["x"] + box["width"] <= column + 317, (box, column)
        button("Cancel").click()
        wait(600)

    def rename_refused():
        refusal("Rename", "Save preset")

    def save_as_refused():
        menu(3, "Remove")
        refusal("Save as new", "Save preset")
        button("Discard").click()
        wait(800)

    check("the presets are tiles side by side, then the order of use of the chosen one", tiles_and_order)
    check("Change unfolds the row, which says so, and pressing the row folds it", change_unfolds)
    check("the menu moves and removes a model, and Discard puts them back", move_and_remove)
    check("nothing clips the line a dragged row draws", drop_line_room)
    check("a name of 80 characters leaves the heading whole and the column still", long_name)
    check("a refused Rename stays inside the column", rename_refused)
    check("a refused Save as new stays inside the column", save_as_refused)

for verdict, name, detail in results:
    print(f"{verdict} | {name} | {detail}")
print("page errors:", errors)
