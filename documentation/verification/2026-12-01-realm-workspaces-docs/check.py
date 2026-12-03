#!/usr/bin/env python3
"""Checks the Realm workspaces documents (CHG-0863 to CHG-0868). Usage: check.py [repo-root]. Exit 1 when a claim fails."""
import re, sys, pathlib, collections

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
doc = root / "documentation"
cap = doc / "capabilities" / "realm-workspaces"
failures = []

def claim(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + ((" :: " + detail) if detail and not ok else ""))
    if not ok:
        failures.append(name)

new_docs = [cap / "specifications.md", cap / "blueprint.md", cap / "draft.md", doc / "changelog" / "0.3.0-Experimental.md"] + sorted((doc / "architecture-decision-record").glob("003[01]-*.md"))
touched = new_docs + [doc / n for n in ("glossary.md", "outline.md", "requirements.md", "architecture.md", "work-in-progress.md", "backlog.md")]

# C1 every relative link resolves
link = re.compile(r"\]\(([^)#\s]+)(#[^)]*)?\)")
broken = []
for f in touched:
    for m in link.finditer(f.read_text()):
        target = m.group(1)
        if re.match(r"[a-z]+:", target):
            continue
        if not (f.parent / target).exists():
            broken.append(f"{f.relative_to(root)} -> {target}")
claim("C1 every relative link in the new and changed documents resolves", not broken, "; ".join(broken[:5]))

# C2 the new CHG numbers are unique across the changelog
heads = collections.Counter()
for f in (doc / "changelog").glob("*.md"):
    for m in re.finditer(r"^## (CHG-\d{4})\b", f.read_text(), re.M):
        heads[m.group(1)] += 1
ours = [k for k in heads if k in ("CHG-0863", "CHG-0864", "CHG-0865", "CHG-0866", "CHG-0867", "CHG-0868")]
dups = [k for k in ours if heads[k] > 1]
older = sorted(k for k, v in heads.items() if v > 1 and k not in ours)
if older:
    print("NOTE pre-existing duplicate CHG numbers, not caused by this work: " + ", ".join(older))
claim("C2 CHG-0863 to CHG-0868 exist once each and collide with no other entry", len(ours) == 6 and not dups, f"found {ours}; duplicated {dups}")

# C3 ADR numbers unique and listed in the architecture
adrs = sorted((doc / "architecture-decision-record").glob("*.md"))
numbers = collections.Counter(a.name[:4] for a in adrs)
arch = (doc / "architecture.md").read_text()
missing = [a.name for a in adrs if a.name[:4] in ("0030", "0031") and a.name not in arch]
claim("C3 ADR numbers are unique and 0030 and 0031 are listed in the architecture", not [k for k, v in numbers.items() if v > 1] and not missing, ", ".join(missing))

# C4 glossary terms exist; Arrangement is never called a layout
gl = (doc / "glossary.md").read_text()
terms = [t for t in ("Realm", "Outpost", "Crest", "Arrangement", "Pin") if not re.search(rf"^\*\*{t}\*\*:", gl, re.M)]
spec_text = (cap / "specifications.md").read_text()
bad = [l for l in spec_text.splitlines() if re.search(r"\blayouts?\b", l, re.I) and not re.search(r"Islands|Flat|Layout\" is taken|replaces|Layout \(", l)]
claim("C4 the glossary defines the five terms and the specifications never call an Arrangement a layout", not terms and not bad, f"missing {terms}; {bad[:2]}")

# C5 every acceptance criterion of the specifications is in the blueprint table
criteria = re.findall(r"^(\d+)\. ", spec_text.split("Agent-checkable:")[1].split("Human acceptance")[0], re.M)
bp = (cap / "blueprint.md").read_text()
rows = set(re.findall(r"^\| (\d+)\. ", bp, re.M))
claim("C5 every agent-checkable acceptance criterion has a blueprint row", set(criteria) <= rows, f"criteria {criteria} rows {sorted(rows)}")

# C6 each changelog entry of 0.3.0-Experimental has the required fields
text = (doc / "changelog" / "0.3.0-Experimental.md").read_text()
entries = re.split(r"^## ", text, flags=re.M)[1:]
fields = ("Type:", "Event:", "Scope:", "Summary:", "Reason:", "References:", "Validation:", "Not run:")
short = [e.splitlines()[0][:12] for e in entries if not all(any(l.startswith(f) for l in e.splitlines()) for f in fields)]
claim("C6 every 0.3.0-Experimental changelog entry has all its fields", entries and not short, ", ".join(short))

# C7 code facts the design rests on (skipped, with a note, when the code is absent)
def read(path):
    p = root / path
    return p.read_text() if p.exists() else None
pc = read("apps/app/src/shell/paneChain.ts")
claim("C7a the pane chain caps at 3 panes and has a 380 px minimum width", pc is not None and re.search(r"maxPanes\s*=\s*3", pc) and re.search(r"minPaneWidth\s*=\s*380", pc))
mig = sorted(p.name for p in (root / "packages/service/src/core").glob("*StoreMigrations.ts"))
latest = max(re.findall(r'"(\d{4})_', "".join((root / "packages/service/src/core" / n).read_text() for n in mig)) or ["0000"])
claim("C7b the latest migration number is the one the blueprint names (0083) or below the next free one", latest <= "0083", f"latest {latest}")
app = read("apps/app/App.tsx") or ""
claim("C7c the app opens one host link through useHostConnection", len(re.findall(r"useHostConnection\(", app)) == 1)

print()
print("FAILED: " + ", ".join(failures) if failures else "ALL CHECKS PASSED")
sys.exit(1 if failures else 0)
