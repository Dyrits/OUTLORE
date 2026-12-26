"""Live checks of the New Outpost, New Realm and pairing screens on the running demo (CDP 9377 for the desktop window,
port 8123 for the web app). Makes one Outpost by cloning a throwaway repository. Exits nonzero when a check fails."""
import pathlib
import shutil
import subprocess
import sys
import tempfile
import time

from playwright.sync_api import sync_playwright

p = sync_playwright().start()
b = p.chromium.connect_over_cdp("http://127.0.0.1:9377")
pg = b.contexts[0].pages[0]
pg.set_default_timeout(5000)
cdp = pg.context.new_cdp_session(pg)
w = pg.wait_for_timeout
results = []


def size(width, height, mobile=False):
    cdp.send("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile})
    pg.reload()
    w(9000)


def vis(locator):
    return locator.locator("visible=true")


def has(text):
    return vis(pg.get_by_text(text, exact=True)).count() > 0


def button(name):
    return vis(pg.get_by_role("button", name=name, exact=True)).last


def radio(name):
    return vis(pg.get_by_role("radio", name=name)).first


def check(name, fn):
    try:
        ok = bool(fn())
    except Exception as error:
        print("  ", (str(error).splitlines() or ["?"])[0][:150])
        ok = False
    results.append(ok)
    print("PASS" if ok else "FAIL", name, flush=True)


def reset():
    """Leaves whatever dialog a failed check left open."""
    pg.reload()
    w(7000)


def open_outpost():
    vis(pg.get_by_text("Tree", exact=True)).first.click()
    w(1200)
    button("New Outpost").click()
    w(1500)


def inside(locator, width, height):
    box = locator.bounding_box()
    return box is not None and box["x"] >= 0 and box["y"] >= 0 and box["x"] + box["width"] <= width and box["y"] + box["height"] <= height


size(1440, 900)


def outpost_one_step():
    open_outpost()
    titles = ["Local folder", "Git repository", "New project", "No folder"]
    sources = vis(pg.get_by_role("radiogroup", name="Where the outpost's files come from")).get_by_role("radio")
    whole = (
        has("New Outpost")
        and sources.count() == 4
        and all(has(title) for title in titles)
        and radio("Local folder").is_checked()
        and button("Create Outpost").is_disabled()
        and vis(pg.get_by_role("button", name="Close", exact=True)).count() == 1
        and has("Folder")
        and vis(pg.get_by_label("Outpost name")).count() == 1
    )
    radio("New project").click()
    w(600)
    project = has("Create it in") and vis(pg.get_by_label("Outpost and folder name")).count() == 1
    button("Close").click()
    w(800)
    return whole and project and not has("New Outpost")


check("New Outpost is one step: four sources and their fields, Local folder chosen, a cross that closes", outpost_one_step)
reset()


def arrows():
    open_outpost()
    radio("Local folder").focus()
    seen = []
    for _ in range(3):
        pg.keyboard.press("ArrowDown")
        w(600)
        seen.append(pg.evaluate("document.activeElement.textContent"))
    return [title for title in ["Git repository", "New project", "No folder"] if any(text.startswith(title) for text in seen)] == [
        "Git repository",
        "New project",
        "No folder",
    ] and radio("No folder").is_checked()


check("the arrow keys reach every source, past the Git one", arrows)
reset()

work = pathlib.Path(tempfile.mkdtemp(prefix="outlore-clone-"))
(work / "into").mkdir()
subprocess.run(["git", "init", "-q", str(work / "origin")], check=True)
(work / "origin" / "README.md").write_text("cloned\n")
identity = ["-c", "user.name=check", "-c", "user.email=check@example.invalid"]
subprocess.run(["git", "-C", str(work / "origin"), "add", "."], check=True)
subprocess.run(["git", "-C", str(work / "origin"), *identity, "commit", "-qm", "one"], check=True)
name = f"clonecheck{int(time.time())}"


def clone():
    open_outpost()
    radio("Git repository").click()
    w(600)
    vis(pg.get_by_label("Git URL or GitHub owner/repo")).first.fill(f"file://{work / 'origin'}")
    button("Choose destination").click()
    w(1500)
    vis(pg.get_by_label("Search folders")).first.fill(str(work / "into"))
    w(2000)
    button("Use into").click()
    w(1000)
    vis(pg.get_by_label("Outpost and folder name")).first.fill(name)
    button("Create Outpost").click()
    w(6000)
    return (work / "into" / name / "README.md").read_text() == "cloned\n" and vis(pg.get_by_text(name, exact=True)).count() > 0


check("a Git URL typed in the one field is cloned into the chosen folder", clone)
reset()


def open_realm():
    button("New Realm").click()
    w(2500)


def realm_fields():
    open_realm()
    computers = vis(pg.get_by_role("radiogroup", name="Lives on", exact=False)).get_by_role("radio")
    return (
        has("New Realm")
        and vis(pg.get_by_placeholder("Personal, Work, a client")).count() == 1
        and computers.count() == 1
        and button("Add a host").is_visible()
        and button("Create Realm").is_disabled()
        and not has("Appearance · light, dark, or the system's")
    )


check("New Realm asks for a name and a computer, with the theme folded", realm_fields)


def crest_cells():
    search = vis(pg.get_by_label("Search the Crests")).first
    top = search.bounding_box()["y"]
    cells = pg.locator("[aria-pressed]").locator("visible=true")
    shown = [cells.nth(i) for i in range(cells.count())]
    # Cells wholly above the search: the two rows.
    above = [c for c in shown if c.bounding_box()["y"] + c.bounding_box()["height"] <= top + 1]
    return shown, above


def crests():
    _, above = crest_cells()
    held = [above[0].get_attribute("aria-label")]
    good = [above[0].get_attribute("aria-pressed") == "true"]
    for _ in range(3):
        # Scrolled away from the top first, so that only a grid drawn again from its top shows the Crest held.
        above[-1].hover()
        pg.mouse.wheel(0, 400)
        w(800)
        button("Shuffle").click()
        w(1500)
        _, above = crest_cells()
        first = pg.locator('[aria-pressed="true"]').locator("visible=true").first
        search_top = vis(pg.get_by_label("Search the Crests")).first.bounding_box()["y"]
        label = vis(pg.get_by_text("Crest", exact=True)).first.bounding_box()
        box = first.bounding_box()
        good.append(box["y"] >= label["y"] + label["height"] and box["y"] + box["height"] <= search_top + 1)
        held.append(first.get_attribute("aria-label"))
    return all(good) and len(set(held)) > 1


check("the Crest held shows in the grid above its search, also after Shuffle", crests)


def fold():
    button("Theme and Look").click()
    w(1500)
    return vis(pg.get_by_text("Appearance · light, dark, or the system's", exact=True)).count() == 1


check("Theme and Look unfold", fold)


def close():
    vis(pg.get_by_role("button", name="Close", exact=True)).last.click()
    w(1000)
    return not has("New Realm")


check("the dialog's cross closes it", close)

size(360, 780, True)


def phone_outpost():
    vis(pg.get_by_text("Outposts", exact=True)).last.click()
    w(1500)
    button("New Outpost").click()
    w(1500)
    last = vis(pg.get_by_role("radio", name="No folder")).first
    button("Create Outpost").scroll_into_view_if_needed()
    return has("New Outpost") and inside(button("Create Outpost"), 360, 780) and last.bounding_box()["width"] <= 360


check("on a 360px phone New Outpost and its button fit", phone_outpost)
size(1440, 900)

web = p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
phone = web.new_page(viewport={"width": 360, "height": 780})
phone.set_default_timeout(5000)
phone.goto("http://127.0.0.1:8123")
phone.wait_for_timeout(9000)


def pairing():
    pair = phone.get_by_role("button", name="Pair", exact=True)
    before = (
        phone.get_by_text("Connect to your computer", exact=True).count() == 1
        and phone.get_by_role("button", name="Cancel", exact=True).count() == 0
        and pair.is_disabled()
        and pair.bounding_box()["width"] > 300
    )
    phone.get_by_label("Pairing code or link").fill("outlore1-not-a-code")
    enabled = pair.is_enabled()
    pair.click()
    phone.wait_for_timeout(3000)
    return before and enabled and phone.get_by_role("alert").count() == 1


check("a browser with no host opens on the pairing screen and says why a code is refused", pairing)

web.close()
shutil.rmtree(work)
print(f"{sum(results)}/{len(results)} passed")
p.stop()
sys.exit(0 if all(results) else 1)
