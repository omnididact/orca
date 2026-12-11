#!/usr/bin/env bash
# Installs the newest custom Orca build from the fork's releases into /Applications. See /CUSTOM.md.
#   update-orca.sh              install if newer and Orca is not running (else notify)
#   update-orca.sh --now        quit Orca, install, reopen
#   update-orca.sh --schedule   check every hour in the background (LaunchAgent)
#   update-orca.sh --unschedule
set -euo pipefail

REPO="${ORCA_CUSTOM_REPO:-omnididact/orca}"
APP="/Applications/Orca.app"
STATE="$HOME/Library/Application Support/orca-custom-updater"
LABEL="com.orca-custom.updater"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
mkdir -p "$STATE"

case "${1:-}" in
  --schedule)
    [ "$0" -ef "$STATE/update-orca.sh" ] || cp "$0" "$STATE/update-orca.sh"
    cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$STATE/update-orca.sh</string></array>
  <key>StartInterval</key><integer>3600</integer>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>$STATE/update.log</string>
  <key>StandardErrorPath</key><string>$STATE/update.log</string>
</dict></plist>
PL
    launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
    launchctl bootstrap "gui/$(id -u)" "$PLIST"
    echo "Scheduled: checks every hour. Log: $STATE/update.log"
    exit 0 ;;
  --unschedule)
    launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
    rm -f "$PLIST"
    echo "Unscheduled."
    exit 0 ;;
esac

arch="$(uname -m)"; [ "$arch" = "x86_64" ] && arch="x64"
# Newest release whose tag starts with custom-v and that has a zip for this Mac.
read -r tag url < <(curl -fsSL "https://api.github.com/repos/$REPO/releases?per_page=20" | /usr/bin/python3 -c '
import json, sys
arch = sys.argv[1]
for release in json.load(sys.stdin):
    if not release["tag_name"].startswith("custom-v") or release["draft"]:
        continue
    for asset in release["assets"]:
        if asset["name"].endswith(".zip") and arch in asset["name"]:
            print(release["tag_name"], asset["browser_download_url"])
            sys.exit(0)
' "$arch") || { echo "No custom release found for $arch in $REPO."; exit 0; }

installed="$(cat "$STATE/installed-tag" 2>/dev/null || true)"
if [ "$tag" = "$(cat "$STATE/bad-tag" 2>/dev/null || true)" ]; then
  echo "$tag did not start last time; waiting for a newer build."
  exit 0
fi
if [ "$tag" = "$installed" ]; then
  echo "Up to date ($tag)."
  exit 0
fi

# The main process only: agent helpers started from the bundle outlive a quit.
running() { pgrep -f "^$APP/Contents/MacOS/Orca( |\$)" >/dev/null; }
if running; then
  if [ "${1:-}" = "--now" ]; then
    # macOS can refuse a background job the polite quit; a TERM signal also makes Orca quit cleanly.
    osascript -e 'tell application "Orca" to quit' >/dev/null 2>&1 &
    for _ in $(seq 20); do running || break; sleep 1; done
    if running; then pkill -TERM -f "^$APP/Contents/MacOS/Orca( |\$)" || true; fi
    for _ in $(seq 60); do running || break; sleep 1; done
    if running; then echo "Orca did not quit; nothing changed."; exit 1; fi
  else
    osascript -e "display notification \"Quit Orca to install $tag, or run update-orca.sh --now\" with title \"Orca custom update ready\"" || true
    echo "$tag is ready; Orca is running, so nothing changed."
    exit 0
  fi
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
curl -fL --retry 3 -o "$work/orca.zip" "$url"
ditto -x -k "$work/orca.zip" "$work/unpacked"
new="$work/unpacked/Orca.app"
[ -d "$new" ] || { echo "The download has no Orca.app; nothing changed."; exit 1; }
codesign --verify --deep "$new" || { echo "The download is damaged; nothing changed."; exit 1; }

# The first app replaced is stock Orca: keep it for good (an APFS clone, so it takes no space).
[ -d "$STATE/Orca.stock.app" ] || [ ! -d "$APP" ] || cp -Rc "$APP" "$STATE/Orca.stock.app"
# Keep the previous app until the new one is in place.
rm -rf "$STATE/Orca.previous.app"
[ -d "$APP" ] && mv "$APP" "$STATE/Orca.previous.app"
if ! ditto "$new" "$APP"; then
  rm -rf "$APP"
  mv "$STATE/Orca.previous.app" "$APP"
  echo "Install failed; the previous app is back."
  exit 1
fi
echo "$tag" > "$STATE/installed-tag"
echo "Installed $tag. Previous app kept at $STATE/Orca.previous.app"
[ "${1:-}" = "--now" ] || exit 0
open "$APP"
# A build that cannot start, or dies within a minute, is swapped back for the previous app.
for _ in $(seq 30); do running && break; sleep 1; done
sleep 60
if ! running && [ -d "$STATE/Orca.previous.app" ]; then
  rm -rf "$APP"
  mv "$STATE/Orca.previous.app" "$APP"
  rm -f "$STATE/installed-tag"
  echo "$tag" > "$STATE/bad-tag"
  open "$APP"
  echo "$tag did not start; the previous app is back."
  exit 1
fi
exit 0
