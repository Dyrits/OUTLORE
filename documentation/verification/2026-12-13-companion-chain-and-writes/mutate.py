#!/usr/bin/env python3
"""Applies one named breakage to verify that Batch 8's tests detect it."""

from pathlib import Path
import sys

# Each entry maps mutation name -> (test_target, source_path, original_snippet, broken_snippet).
MUTATIONS = {
    "preset-default": (
        "packages/contracts",
        "packages/contracts/src/companions.ts",
        "export const isReservedPresetName = (name: string): boolean => presetNameKeyOf(name) === reservedDefaultKey;",
        "export const isReservedPresetName = (_name: string): boolean => false;",
    ),
    "preset-duplicate": (
        "packages/contracts",
        "packages/contracts/src/companions.ts",
        "if (seen.has(key)) return duplicatePresetNameError;",
        "if (false && seen.has(key)) return duplicatePresetNameError;",
    ),
    "tier-label": (
        "packages/contracts",
        "packages/contracts/src/companions.ts",
        "tierNames?.[tier] ?? tier;",
        "tier;",
    ),
    "ritual-max-backups": (
        "packages/contracts",
        "packages/contracts/src/rituals.ts",
        "const Fallbacks = Schema.Array(RitualCompanion).check(Schema.isMaxLength(maxBackups));",
        "const Fallbacks = Schema.Array(RitualCompanion).check(Schema.isMaxLength(maxBackups + 1));",
    ),
    "realm-preset-validate": (
        "packages/service/test/work/realmPresetValidation.test.ts",
        "packages/service/src/work/realms.ts",
        "if (presetError !== null) return yield* invalid(presetError);",
        "if (false && presetError !== null) return yield* invalid(presetError);",
    ),
    "realm-preset-legacy": (
        "packages/service/test/work/realmPresetValidation.test.ts",
        "packages/service/src/work/realms.ts",
        "if (given.presets !== undefined && given.presets !== null) {\n    const presetError = companionPresetsErrorOf(given.presets);",
        "if (nextPresets !== null) {\n    const presetError = companionPresetsErrorOf(nextPresets);",
    ),
    "new-runner-signed-out": (
        "apps/app/test/editors/newRunner.test.ts",
        "apps/app/src/editors/presetChain.ts",
        "const pool = signedIn !== undefined && signedIn.length > 0 ? signedIn : usable;",
        "const pool = usable;",
    ),
    "new-runner-fallback": (
        "apps/app/test/editors/newRunner.test.ts",
        "apps/app/src/editors/presetChain.ts",
        "preferredOtherThan === null ? null : (pool?.find((candidate) => candidate.name !== preferredOtherThan) ?? null);",
        "null;",
    ),
    "open-thread-expanded": (
        "apps/app/test/conversation/openThreadForm.test.ts",
        "apps/app/src/editors/companionPicker.tsx",
        "aria-expanded={isOpen}",
        "aria-expanded={false}",
    ),
    "owner-single-flight": (
        "apps/app/test/foundation/ownerAction.test.ts",
        "apps/app/src/foundation/ownerAction.ts",
        'if (concurrency === "single" && inFlight > 0) return Promise.resolve(ignored);',
        'if (false && concurrency === "single" && inFlight > 0) return Promise.resolve(ignored);',
    ),
    "owner-latest-stale": (
        "apps/app/test/foundation/ownerAction.test.ts",
        "apps/app/src/foundation/ownerAction.ts",
        "if (started !== generation) {\n          if (inFlight === 0) publish({ error: current.error, isPending: false });\n          return ignored;\n        }\n        publish({ error: null, isPending: inFlight > 0 });",
        "if (false && started !== generation) {\n          if (inFlight === 0) publish({ error: current.error, isPending: false });\n          return ignored;\n        }\n        publish({ error: null, isPending: inFlight > 0 });",
    ),
    "owner-latest-pending": (
        "apps/app/test/foundation/ownerAction.test.ts",
        "apps/app/src/foundation/ownerAction.ts",
        "publish({ error: null, isPending: inFlight > 0 });",
        "publish({ error: null, isPending: false });",
    ),
    "owner-dispose": (
        "apps/app/test/foundation/ownerAction.test.ts",
        "apps/app/src/foundation/ownerAction.ts",
        "if (!isActive) return Promise.resolve(ignored);",
        "if (false && !isActive) return Promise.resolve(ignored);",
    ),
    "hook-post-unmount": (
        "apps/app/test/foundation/useOwnerAction.test.ts",
        "apps/app/src/foundation/useOwnerAction.ts",
        "action?.dispose();",
        "// dispose skipped",
    ),
    "sent-value-refusal": (
        "apps/app/test/settings/useSentValue.test.ts",
        "apps/app/src/settings/useSentValue.ts",
        'if (outcome._tag === "Failed" && latest.current === sent) hold(null);',
        'if (false && outcome._tag === "Failed" && latest.current === sent) hold(null);',
    ),
}


def verify_all() -> None:
    for name, (_target, relative_path, original, _broken) in MUTATIONS.items():
        text = Path(relative_path).read_text(encoding="utf-8")
        count = text.count(original)
        if count != 1:
            sys.exit(f"{name}: expected 1 match in {relative_path}, found {count}")
        print(name)


def apply_one(name: str) -> None:
    if name not in MUTATIONS:
        sys.exit(f"unknown mutation: {name}")
    _target, relative_path, original, broken = MUTATIONS[name]
    path = Path(relative_path)
    text = path.read_text(encoding="utf-8")
    if text.count(original) != 1:
        sys.exit(f"{name}: expected 1 match in {relative_path}, found {text.count(original)}")
    path.write_text(text.replace(original, broken, 1), encoding="utf-8")


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit("usage: mutate.py check | target <name> | <name>")
    command = sys.argv[1]
    if command == "check":
        verify_all()
        return
    if command == "target":
        if len(sys.argv) != 3 or sys.argv[2] not in MUTATIONS:
            sys.exit("usage: mutate.py target <name>")
        print(MUTATIONS[sys.argv[2]][0])
        return
    apply_one(command)


if __name__ == "__main__":
    main()
