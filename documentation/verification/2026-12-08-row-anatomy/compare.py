import filecmp
import glob
import json
import os
import sys

# python3 compare.py <before folder> <after folder>
before_folder, after_folder = sys.argv[1], sys.argv[2]
before = json.load(open(os.path.join(before_folder, "result.json"))); after = json.load(open(os.path.join(after_folder, "result.json")))
different = {key: (before["clicks"].get(key), after["clicks"].get(key)) for key in set(before["clicks"]) | set(after["clicks"]) if before["clicks"].get(key) != after["clicks"].get(key)}
print("presses that differ:", different)
print("tab order same:", before["order"] == after["order"], after["order"])
print("drawn boxes", len(before["geometry"]), len(after["geometry"]), "same:", sorted(map(tuple, before["geometry"])) == sorted(map(tuple, after["geometry"])))
for name, state in (("before", before), ("after", after)):
    print("nesting warnings", name, sum("descendant" in error or "nested" in error for error in state["errors"]))
for path in sorted(glob.glob(os.path.join(before_folder, "*.png"))):
    shot = os.path.basename(path)
    print(shot, "identical" if filecmp.cmp(path, os.path.join(after_folder, shot), shallow=False) else "DIFFERS")
