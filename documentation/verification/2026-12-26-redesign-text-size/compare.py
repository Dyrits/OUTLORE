# Compares how each line of text is drawn in both runs. The demo's data moves between runs (counts, ages, quests
# created), so only the text both runs show on a page is compared: its size, line height and control height.
import json, re, sys
a, b = (json.load(open(path)) for path in sys.argv[1:3])
def styles(lines):
    found = {}
    for line in lines:
        text, rest = line.split(" | ", 1)
        if not re.fullmatch(r"[\d\s]+", text):
            found.setdefault(text, set()).add(rest)
    return found
total = 0
for name in a:
    before, after = styles(a[name]), styles(b[name])
    shared = before.keys() & after.keys()
    changed = [t for t in shared if not (before[t] & after[t])]
    total += len(changed)
    print(name, "texts compared:", len(shared), "drawn differently:", len(changed))
    for t in changed[:6]:
        print("   ", t, before[t], "->", after[t])
sys.exit(1 if total else 0)
