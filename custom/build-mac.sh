#!/usr/bin/env bash
# Builds the custom macOS app for this Mac's architecture into dist/ (zip only). See /CUSTOM.md.
# `pnpm build:mac` would also build the other architecture, which needs extra native packages.
#   build-mac.sh --package-only   reuse an existing out/ and native build
set -euo pipefail

if [ "${1:-}" != "--package-only" ]; then
  pnpm run build:desktop
  pnpm run build:native
  pnpm run ensure:electron-runtime
fi
arch="$(uname -m)"; [ "$arch" = "x86_64" ] && arch="x64"
identity="$(node --input-type=module -e "
  import { getLocalBuildIdentity } from './config/scripts/desktop-distribution/macos/build-mac-local.mjs'
  const { commit, version } = getLocalBuildIdentity()
  console.log(commit + ' ' + version)
")"
export ORCA_BUILD_COMMIT="${identity%% *}"
export ORCA_LOCAL_BUILD_VERSION="${identity##* }"
echo "[custom] building $ORCA_LOCAL_BUILD_VERSION for $arch"
pnpm exec electron-builder --config config/electron-builder.config.cjs --mac zip "--$arch"

# electron-builder leaves the bundle unsealed when no signing certificate is installed, and macOS
# then calls a downloaded copy damaged: seal it ad hoc and zip that.
app="dist/mac-$arch/Orca.app"
[ -d "$app" ] || app="dist/mac/Orca.app"
for framework in "$app"/Contents/Frameworks/*; do
  codesign --force --deep --sign - "$framework"
done
codesign --force --sign - "$app"
codesign --verify --deep --strict "$app"
rm -f dist/*.zip dist/*.blockmap
ditto -c -k --keepParent "$app" "dist/Orca-custom-$ORCA_LOCAL_BUILD_VERSION-$arch-mac.zip"
echo "[custom] built dist/Orca-custom-$ORCA_LOCAL_BUILD_VERSION-$arch-mac.zip"
