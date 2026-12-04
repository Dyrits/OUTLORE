#!/bin/bash
# Runs the merged dev launcher from a scratch copy on another port (so a server already on 8081 is left alone), with a stand-in
# for Electron, a throwaway data folder and a no-op build: start, one relaunch on a source change, end on window close.
set -u
repo="$1"; port=8097
work="$(mktemp -d "$TMPDIR/launch.XXXXXX")" || exit 3
copy="$work/repo"; bin="$work/dist/Electron.app/Contents/MacOS"
mkdir -p "$bin" "$work/data" "$copy/apps/desktop/scripts" "$copy/apps/desktop/src" "$copy/packages/probe/src"
cp "$repo/apps/desktop/scripts/dev.ts" "$repo/apps/desktop/scripts/devSetup.ts" "$copy/apps/desktop/scripts/"
cp "$repo/apps/desktop/src/instance.ts" "$copy/apps/desktop/src/"
sed -i '' "s/export const devPort = 8081;/export const devPort = $port;/" "$copy/apps/desktop/scripts/devSetup.ts"
printf '{"type":"module","scripts":{"build":"echo built >> %s/builds"}}\n' "$work" > "$copy/apps/desktop/package.json"
ln -s "$repo/apps/desktop/node_modules" "$copy/apps/desktop/node_modules"
ln -s "$repo/apps/app" "$copy/apps/app"
echo "export const probe = 1;" > "$copy/packages/probe/src/index.ts"
cat > "$bin/Electron" <<STAND
#!/bin/bash
trap 'exit 0' TERM INT
echo "launch data=\$OUTLORE_DATA_DIR url=\$OUTLORE_APP_URL CI=\${CI-unset}" >> "$work/launches"
while [ ! -e "$work/close" ]; do sleep 0.2; done
STAND
chmod +x "$bin/Electron"; : > "$work/launches"
cd "$copy/apps/desktop" || exit 3
ELECTRON_OVERRIDE_DIST_PATH="$work/dist" OUTLORE_DATA_DIR="$work/data" CI=1 bun scripts/dev.ts > "$work/dev.log" 2>&1 &
dev=$!
wait_for() { for _ in $(seq 1 600); do [ "$(wc -l < "$work/launches")" -ge "$1" ] && return 0; kill -0 $dev 2>/dev/null || return 1; sleep 0.25; done; return 1; }
if wait_for 1; then echo "opened: yes"; else echo "opened: NO"; fi
sleep 2; echo "export const probe = 2;" > "$copy/packages/probe/src/index.ts"
if wait_for 2; then echo "relaunched after a package source change: yes"; else echo "relaunched: NO"; fi
sleep 1; touch "$work/close"
for _ in $(seq 1 80); do kill -0 $dev 2>/dev/null || break; sleep 0.25; done
if kill -0 $dev 2>/dev/null; then echo "ended on close: NO"; kill $dev; sleep 2; else wait $dev; echo "ended on close: yes, exit $?"; fi
sleep 2; if lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; then echo "port freed: NO"; else echo "port freed: yes"; fi
echo "builds: $(wc -l < "$work/builds" 2>/dev/null)"; cat "$work/launches"; grep -iE "EMFILE|already in use|Waiting on|closed|error" "$work/dev.log" | head -8
