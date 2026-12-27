# Writes what the app draws at Default and Comfortable to the file named: every visible line of text with its size and
# the height of its control. Run it on both builds with the device's two preferences cleared, then compare.py.
import json, sys
import pathlib
exec(pathlib.Path(__file__).with_name("live-checks.py").read_text().split("size(1440, 900)\nworkshop()")[0])
pg.evaluate("() => { localStorage.removeItem('outlore:text-size'); localStorage.removeItem('outlore:density'); }")
size(1440, 900)
drawn = """() => [...document.querySelectorAll('div, span, button, input, [role="textbox"]')]
  .filter((e) => e.getClientRects().length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
  .map((e) => {
    const s = getComputedStyle(e), c = e.closest('[role="button"], button');
    const text = e.textContent.trim().replace(/\\d+ (second|minute|hour|day)s? ago|just now/g, "AGO");
    return [text.slice(0, 60), s.fontSize, s.lineHeight, Math.round(c ? c.getBoundingClientRect().height : 0)].join(" | ");
  })"""
pages = {}
def grab(name):
    pages[name] = pg.evaluate(drawn)
grab("start")
for name, label in [("inbox", "Inbox"), ("new quest", "New quest")]:
    vis(pg.get_by_role("button", name=label)).first.click(); w(2500); grab(name)
workshop()
for section in ["Providers", "Companions", "Limits"]:
    vis(pg.get_by_role("button", name=section, exact=True)).first.click(); w(2000); grab(section)
vis(pg.get_by_text("Status", exact=True)).first.click(); w(2000); grab("status view")
vis(pg.get_by_text("Tree", exact=True)).first.click(); w(800)
json.dump(pages, open(sys.argv[1], "w"), indent=1)
print({name: len(lines) for name, lines in pages.items()})
