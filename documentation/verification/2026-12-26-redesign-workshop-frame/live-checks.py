"""Live checks of the Workshop's menu, cards and narrow list on the running demo (CDP 9377).

The only setting changed is "Show errands opened by agents", which is put back as it was.
"""
from playwright.sync_api import sync_playwright

p = sync_playwright().start()
b = p.chromium.connect_over_cdp("http://127.0.0.1:9377")
pg = b.contexts[0].pages[0]
pg.set_default_timeout(6000)
cdp = pg.context.new_cdp_session(pg)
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


def size(width, height, mobile=False):
    cdp.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})
    pg.reload()
    w(9000)


def vis(locator):
    return locator.locator("visible=true")


def has(text):
    return vis(pg.get_by_text(text, exact=True)).count() > 0


def button(name, exact=True):
    return vis(pg.get_by_role("button", name=name, exact=exact)).first


def press(name, exact=True):
    button(name, exact).click()
    w(1500)


def heading(name, level=None):
    found = pg.get_by_role("heading", name=name, exact=True) if level is None else pg.get_by_role("heading", name=name, exact=True, level=level)
    return vis(found).count() > 0


def top_bar_title(name):
    # The bar's title stands in the top 52 pixels.
    boxes = [box for box in (e.bounding_box() for e in vis(pg.get_by_text(name, exact=True)).all()) if box]
    return any(box["y"] < 52 for box in boxes)


def back():
    vis(pg.get_by_label("Back", exact=True)).first.click()
    w(1500)


def wide_frame():
    size(1440, 900)
    vis(pg.get_by_label("Workshop", exact=True)).first.click()
    w(2500)
    assert heading("Workshop", 2), "no menu heading"
    assert heading("Look and feel"), "no section heading"
    assert has("Each Realm keeps its own theme."), "no line under it"
    assert not has("Configure your guild's accounts, budgets, and word limits."), "the old heading stands"


def wide_section():
    press("Providers")
    assert heading("Providers"), "no section heading"
    assert has("Quests and errands use the account chosen when they start."), "no line under it"


def to_list():
    size(400, 860, True)
    vis(pg.get_by_text("More", exact=True)).last.click()
    w(1500)
    vis(pg.get_by_text("Workshop", exact=True)).first.click()
    w(2500)


def narrow_list():
    to_list()
    for group in ("This app", "Agents", "Computer"):
        assert has(group), f"no group {group}"
    assert button("Look and feel.", False).count() == 1, "no row for Look and feel"
    assert not has("Each Realm keeps its own theme."), "a section is drawn with the list"


def narrow_back():
    press("Companions.", False)
    assert top_bar_title("Companions"), "the top bar does not name the section"
    assert has("Which model answers, its backups, and permissions."), "the section is not drawn"
    back()
    assert has("Agents"), "Back did not return to the list"
    back()
    assert has("This device"), "Back did not return to More"


def narrow_permissions():
    to_list()
    press("Companions.", False)
    link = button("Standing permissions and history")
    link.scroll_into_view_if_needed()
    link.click()
    w(2000)
    assert top_bar_title("Permissions"), "the top bar does not name the permissions"
    back()
    assert top_bar_title("Companions") and has("Which model answers, its backups, and permissions."), "not back on Companions"


def computer_row():
    size(400, 860, True)
    vis(pg.get_by_text("More", exact=True)).last.click()
    w(1500)
    vis(pg.get_by_role("button", name="Studio. Connected")).first.click()
    w(2500)
    assert top_bar_title("Remote access"), "Remote access did not open"


def setting_still_saves():
    def errands_switch():
        to_list()
        press("Messaging.", False)
        return vis(pg.get_by_role("switch", name="Show errands opened by agents")).first

    before = errands_switch().is_checked()
    try:
        errands_switch().click()
        w(2000)
        pg.reload()
        w(9000)
        assert errands_switch().is_checked() != before, "the switch was not saved"
    finally:
        # Back to how it stood, whatever failed above.
        switch = errands_switch()
        if switch.is_checked() != before:
            switch.click()
            w(2000)
    assert errands_switch().is_checked() == before, "not restored"


check("a wide window: menu column, section name and line", wide_frame)
check("a wide window: another section", wide_section)
check("a narrow window opens on the grouped list", narrow_list)
check("a narrow section is named in the top bar; Back goes to the list, then More", narrow_back)
check("the permissions are named in the top bar and Back returns to Companions", narrow_permissions)
check("More's computer row opens Remote access", computer_row)
check("a setting changed from a narrow section is saved", setting_still_saves)
print(f"{sum(results)}/{len(results)} passed")
size(1440, 900)
