# Runs the workflow's publish step in a scratch copy of the release job's checkout, with a stand-in `gh` that
# only records what it is asked and answers from a scenario. Nothing reaches GitHub.
import base64, hashlib, json, os, shutil, subprocess, sys, tempfile
repo = sys.argv[1]
workflow = open(os.path.join(repo, ".github/workflows/package.yml")).read()
block = workflow[workflow.index("- name: Publish GitHub Release"):workflow.index("\n  relay:")]
script = "\n".join(line[10:] for line in block[block.index("run: |") + len("run: |"):].splitlines())
fake = r'''#!/usr/bin/env python3
import json, os, sys
state = json.load(open(os.environ["SCENARIO"]))
args = sys.argv[1:]
open(os.environ["LOG"], "a").write(" ".join(args[:3]) + "\n")
if args[:2] == ["release", "list"]: print(json.dumps(state["releases"]))
elif args[:1] == ["api"]: print("\n".join("refs/tags/" + t for t in state["tags"]))
elif args[:2] == ["release", "view"]:
    found = [r for r in state["releases"] if r["tagName"] == args[2]]
    if not found and not os.path.exists(os.environ["LOG"] + ".made"): sys.exit(1)
    if "assets" in args:
        files = sorted(os.listdir("installers"))
        print(json.dumps({"assets": [{"name": f, "size": os.path.getsize("installers/" + f)} for f in files] + state.get("leftovers", [])}))
elif args[:2] == ["release", "create"]: open(os.environ["LOG"] + ".made", "w").close()
'''
def run(label, tag, named, releases, tags, leftovers=()):
    with tempfile.TemporaryDirectory() as work:
        # The release job checks the repository out and installs nothing.
        for path in ["apps/desktop/scripts/check-release.ts", "apps/desktop/scripts/releaseCheck.ts",
                     "packages/contracts/src/releaseChoice.ts", "packages/contracts/src/objects.ts"]:
            os.makedirs(os.path.join(work, os.path.dirname(path)), exist_ok=True)
            shutil.copy(os.path.join(repo, path), os.path.join(work, path))
        os.makedirs(os.path.join(work, "installers")); os.makedirs(os.path.join(work, "bin")); os.makedirs(os.path.join(work, "runner"))
        names = lambda n: [f"Outlore-{n}-{s}" for s in ["mac-arm64.dmg", "mac-x64.dmg", "win-x64.exe", "linux-x86_64.AppImage", "android.apk"]]
        for index, name in enumerate(names(tag)):
            open(os.path.join(work, "installers", name), "w").write(f"installer {index}")
        for yml, index in [("latest.yml", 2), ("latest-linux.yml", 3)]:
            content = f"installer {index}".encode()
            digest = base64.b64encode(hashlib.sha512(content).digest()).decode()
            file = names(named)[index]
            open(os.path.join(work, "installers", yml), "w").write(f"version: {named}\nfiles:\n  - url: {file}\n    sha512: {digest}\n    size: {len(content)}\npath: {file}\nsha512: {digest}\n")
        gh = os.path.join(work, "bin", "gh"); open(gh, "w").write(fake); os.chmod(gh, 0o755)
        scenario = os.path.join(work, "scenario.json"); json.dump({"releases": releases, "tags": tags, "leftovers": list(leftovers)}, open(scenario, "w"))
        log = os.path.join(work, "gh.log"); open(log, "w").close()
        env = dict(os.environ, PATH=os.path.join(work, "bin") + ":" + os.environ["PATH"], SCENARIO=scenario, LOG=log,
                   RELEASE_TAG=tag, GH_REPO="owner/repo", RUNNER_TEMP=os.path.join(work, "runner"))
        result = subprocess.run(["bash", "--noprofile", "--norc", "-eo", "pipefail", "-c", script], cwd=work, env=env, capture_output=True, text=True, stdin=subprocess.DEVNULL)
        print(f"== {label}: exit {result.returncode}")
        print((result.stdout + result.stderr).strip()[:900])
        print("gh asked:", " | ".join(open(log).read().split("\n")[:-1]))
old = ["0.2.15-Pre-Alpha", "0.3.0-Alpha", "0.3.0-Experimental"]
new = "0.3.1-Experimental"
pub = lambda t: {"tagName": t, "isDraft": False}
run("a good release", new, new, [pub("0.2.15-Pre-Alpha")], old + [new])
run("the renamed release's shape (contents name another stage word)", new, "0.3.1-Alpha", [pub("0.2.15-Pre-Alpha")], old + [new])
run("already published", new, new, [pub(new)], old + [new])
run("number not raised", "0.3.0-Zeta", "0.3.0-Zeta", [], old + ["0.3.0-Zeta"])
run("draft holding a leftover file", new, new, [{"tagName": new, "isDraft": True}], old + [new], [{"name": "Outlore-0.3.1-Alpha-android.apk", "size": 1}])
run("a higher draft made on GitHub's pages, with no tag", new, new, [pub("0.2.15-Pre-Alpha"), {"tagName": "0.4.0", "isDraft": True}], old + [new])
run("an unreadable release list", new, new, [{}], old + [new])
