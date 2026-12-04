import re, os, subprocess
files = subprocess.run("git diff --name-only 469105e4; git ls-files --others --exclude-standard", shell=True, capture_output=True, text=True).stdout.split()
def slug(h):
    h = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", h).strip().lower()
    return re.sub(r"[^\w\- ]", "", h).replace(" ", "-")
bad = 0
for f in files:
    if not f.endswith(".md") or not os.path.exists(f): continue
    for target in re.findall(r"\]\(([^)\s]+)\)", open(f, encoding="utf-8").read()):
        if target.startswith(("http", "mailto")): continue
        path, _, anchor = target.partition("#")
        p = os.path.normpath(os.path.join(os.path.dirname(f), path)) if path else f
        if not os.path.exists(p): print(f, "missing", target); bad += 1; continue
        if anchor and p.endswith(".md"):
            if anchor not in [slug(l.lstrip("#")) for l in open(p, encoding="utf-8") if l.startswith("#")]: print(f, "anchor", target); bad += 1
print("files", len(files), "broken", bad)
