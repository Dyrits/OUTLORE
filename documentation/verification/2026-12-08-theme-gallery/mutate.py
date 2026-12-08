# python3 -I documentation/verification/2026-12-08-theme-gallery/mutate.py <checkout> <empty scratch folder>
# Breaks one thing at a time, runs the check that should notice, and puts the file back.
import subprocess, sys, pathlib
W = pathlib.Path(sys.argv[1]).resolve()
D = 'documentation/verification/2026-12-08-theme-gallery'
def run(name, file, old, new, command):
    path = W / file
    original = path.read_text()
    assert original.count(old) == 1, (name, old)
    try:
        path.write_text(original.replace(old, new))
        out = subprocess.run(command, cwd=W, shell=True, capture_output=True, text=True)
        text = out.stdout + out.stderr
        lines = [l for l in text.splitlines() if ' Tests ' in l or 'previews;' in l]
        print(name, 'exit', out.returncode, *lines, sep='\n  ')
    finally:
        path.write_text(original)
t = 'bun run test '
run('preview ignores the Look', 'apps/app/src/realms/appearance/themePreviews.ts', 'derive(theme, look)', 'derive(theme, "Dark")', t + 'apps/app/test/realms/appearance')
run('no preview is chosen', 'apps/app/src/realms/appearance/themePreviews.ts', 'isChosen: name === paletteNameOf(chosen)', 'isChosen: false', t + 'apps/app/test/realms/appearance')
run('registry gives Flexoki the One colors', 'apps/app/src/foundation/themes/themeGallery.ts', 'palettes: palettes.flexoki', 'palettes: palettes.one', t + 'apps/app/test/foundation/themes')
run('graphic pairs are not tightened', 'apps/app/src/foundation/readableTokens.ts', '  tighten(graphicPairs, graphicFloor);\n', '', t + 'apps/app/test/foundation/themeReadability.test.ts')
run('neutral ring takes the hairline', 'apps/app/src/crest/crestArtRules.ts', 'neutral: colors.edge', 'neutral: colors.border', t + 'apps/app/test/foundation/themeReadability.test.ts')
run('active ring takes the readable accent', 'apps/app/src/crest/crestArtRules.ts', 'active: colors.accent', 'active: colors.accentText', t + 'apps/app/test/foundation/themeReadability.test.ts')
S = sys.argv[2]
run('a press chooses nothing', 'apps/app/src/realms/appearance/themeGalleryRows.tsx', 'onPress={() => onChange(choice)}', 'onPress={() => {}}', f'bun {D}/build.ts {W} {S} && ELECTRON_RUN_AS_NODE= node_modules/.bin/electron {D}/drive.cjs {S}')
