#!/usr/bin/env bash
# Runs the whole custom sync on this Mac: rebase onto the newest upstream release, type-check, build,
# push `custom` and publish the build as a release of the fork. See /CUSTOM.md.
# Works in its own clone, so no working copy is ever touched.
# Exit codes: 0 published or nothing new, 2 conflict, 1 anything else. The last line says which.
set -uo pipefail

REPO="${ORCA_CUSTOM_REPO:-omnididact/orca}"
WORK="${ORCA_CUSTOM_BUILD_DIR:-$HOME/.cache/orca-custom-build}"
LOG="$WORK.log"
export ORCA_BACKGROUND_LAUNCH=1

# In a function so bash has read it all before the rebase rewrites this file.
main() {
  step="clone the fork"
  [ -d "$WORK/.git" ] || git clone --quiet --filter=blob:none --no-tags --branch custom "https://github.com/$REPO.git" "$WORK" || return 1
  cd "$WORK" || return 1
  git config user.name "custom-sync" && git config user.email "custom-sync@users.noreply.github.com"

  step="fetch the fork"
  git rebase --abort >/dev/null 2>&1
  git fetch --quiet --no-tags origin custom && git checkout --quiet -B custom FETCH_HEAD && git clean -fdq || return 1
  start="$(git rev-parse HEAD)"

  step="move custom onto the newest upstream release"
  status=0
  CONFLICT_REPORT="$WORK.conflict" bash custom/sync-upstream.sh || status=$?
  if [ "$status" = 2 ]; then
    reason="$(tr '\n' ' ' <"$WORK.conflict")"
    return 2
  fi
  [ "$status" = 0 ] || [ "$status" = 3 ] || return 1

  tag="$(git describe --tags --abbrev=0 --match 'v[0-9]*')"
  release="custom-$tag-$(git rev-parse --short HEAD)"
  if gh release view "$release" --repo "$REPO" >/dev/null 2>&1; then
    echo "Nothing new: $release is already published."
    return 0
  fi

  step="install packages"
  pnpm install --frozen-lockfile && pnpm -C mobile install --frozen-lockfile || return 1
  step="type-check"
  pnpm tc:web && pnpm tc:node || return 1
  step="build the app"
  bash custom/build-mac.sh || return 1

  step="push custom"
  git push "--force-with-lease=custom:$start" origin custom || return 1
  step="publish the release"
  gh release create "$release" dist/*.zip --repo "$REPO" --target custom --latest \
    --title "Orca custom $tag" \
    --notes "Upstream $tag plus the custom changes in CUSTOM.md. Install with custom/update-orca.sh." || return 1
  rm -rf dist out
  echo "Published https://github.com/$REPO/releases/tag/$release"
}

mkdir -p "$(dirname "$WORK")"
step="start"; reason=""; start=""
main >"$LOG" 2>&1
code=$?
if [ "$code" = 0 ]; then
  tail -1 "$LOG"
else
  # Leave the clone on the fork's custom so the next run starts clean.
  (cd "$WORK" 2>/dev/null && { git rebase --abort; [ -n "$start" ] && git checkout -q -f -B custom "$start"; }) >/dev/null 2>&1
  echo "FAILED at: $step. ${reason:+$reason }Full log: $LOG" >&2
fi
exit "$code"
