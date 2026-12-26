"""Live checks of the Workshop's Look and feel on the running demo (CDP 9377).

Every setting a check changes is put back: the theme, light or dark, the layout, and the replies switch.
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


def press(locator):
    locator.click()
    w(1500)


def heading_color():
    return vis(pg.get_by_role("heading", name="Workshop", exact=True)).first.evaluate("e => getComputedStyle(e).color + getComputedStyle(document.body).backgroundColor")


def radio(group, name):
    return vis(pg.get_by_role("radiogroup", name=group, exact=True)).first.get_by_role("radio", name=name, exact=True)


def open_wide():
    size(1440, 900)
    press(vis(pg.get_by_label("Workshop", exact=True)).first)
    w(1000)


def themes():
    open_wide()
    tiles = vis(pg.locator('[aria-pressed][role="button"], button[aria-pressed]'))
    assert tiles.count() == 11, f"{tiles.count()} tiles"
    xs = {round(tiles.nth(i).bounding_box()["x"]) for i in range(11)}
    assert len(xs) == 5, f"{len(xs)} columns"
    chosen = vis(pg.locator('[aria-pressed="true"]')).first.get_attribute("aria-label")
    before = heading_color()
    press(button("Tide"))
    assert button("Tide").get_attribute("aria-pressed") == "true", "Tide is not marked"
    after = heading_color()
    press(button(chosen))
    assert after != before, "the app did not take the theme"
    assert button(chosen).get_attribute("aria-pressed") == "true", "not put back"


def rows():
    open_wide()
    for title in ("Light or dark", "Sidebar", "Realm switcher", "Replies as they're written", "Window frame"):
        assert has(title), f"no row {title}"
    system = heading_color()
    press(radio("Light or dark", "Dark"))
    assert radio("Light or dark", "Dark").get_attribute("aria-checked") == "true", "Dark not checked"
    dark = heading_color()
    press(radio("Light or dark", "System"))
    assert dark != system, "the app did not turn dark"
    assert heading_color() == system, "not put back"


def frame():
    open_wide()
    assert vis(pg.get_by_role("radiogroup", name="Layout", exact=True)).count() == 0, "Layout shows before Adjust"
    press(button("Adjust"))
    assert button("Adjust").get_attribute("aria-expanded") == "true", "not expanded"
    assert has("Canvas") and has("Gap") and has("Radius") and has("Lift"), "no Islands rows"
    press(radio("Layout", "Flat"))
    gone = not has("Canvas")
    press(radio("Layout", "Islands"))
    assert gone, "the Islands rows stay in the flat layout"
    assert has("Canvas"), "not put back"


def replies():
    open_wide()
    switch = vis(pg.get_by_role("switch", name="Show replies as they're written")).first
    before = switch.is_checked()
    switch.click()
    w(2000)
    open_wide()
    switch = vis(pg.get_by_role("switch", name="Show replies as they're written")).first
    after = switch.is_checked()
    switch.click()
    w(2000)
    assert after != before, "not saved"
    assert switch.is_checked() == before, "not put back"


def narrow():
    size(400, 860, True)
    press(vis(pg.get_by_text("More", exact=True)).last)
    press(vis(pg.get_by_text("Workshop", exact=True)).first)
    press(button("Look and feel.", False))
    for title in ("Theme", "Light or dark", "Replies as they're written"):
        assert has(title), f"no {title}"
    for title in ("Sidebar", "Realm switcher", "Window frame"):
        assert not has(title), f"{title} shows on a phone"
    tiles = vis(pg.locator("[aria-pressed]"))
    xs = {round(tiles.nth(i).bounding_box()["x"]) for i in range(tiles.count())}
    assert len(xs) == 3, f"{len(xs)} columns"
    group = vis(pg.get_by_role("radiogroup", name="Light or dark")).first.bounding_box()
    assert group["width"] > 300, f"the control is {group['width']}px wide"


check("the themes stand as tiles, five across; pressing one takes it", themes)
check("the preference rows; Dark turns the app dark", rows)
check("Adjust opens the layout; Flat drops the Islands rows", frame)
check("the replies switch is saved", replies)
check("a narrow window: theme, light or dark and replies only, three tiles across", narrow)
print(f"{sum(results)}/{len(results)} passed")
size(1440, 900)
