#!/bin/sh
# sh documentation/verification/2026-12-08-theme-gallery/tokens.sh <base commit> (from the checkout's root)
# Prints whether every Classic theme the base had derives the same tokens now, in each Look and contrast setting.
set -e
base=$1
folder=apps/app/test/zz-theme-tokens
trap 'rm -rf "$folder"' EXIT
mkdir -p "$folder"
git archive "$base" apps/app/src/foundation | tar -x -C "$folder"
cat > "$folder/compare.test.ts" <<'TEST'
import { describe, expect, it } from "vitest";
import { deriveTokens } from "../../src/foundation/deriveTokens";
import { deriveTokens as before } from "./apps/app/src/foundation/deriveTokens";

const names = ["One", "Iskios", "BlackAndWhite", "Catppuccin", "RosePine", "Flexoki", "TokyoNight"] as const;

describe("the themes the base had", () => {
  it("derive the same colors, state tones and style", () => {
    for (const name of names)
      for (const scheme of ["dark", "light"] as const)
        for (const increasedContrast of [false, true]) {
          const theme = { _tag: "Classic", name } as const;
          expect(deriveTokens(theme, "System", scheme, { increasedContrast })).toEqual(
            before(theme, "System", scheme, { increasedContrast }),
          );
        }
  });
});
TEST
bun run test "$folder/compare.test.ts"
