#!/usr/bin/env bash
# Rebase `custom` onto the newest stable upstream release tag. See /CUSTOM.md.
# Exit codes: 0 rebased, 3 already up to date, 2 conflict (rebase aborted, nothing changed).
set -euo pipefail

# In a function so bash has read it all before the rebase rewrites this file.
main() {
  UPSTREAM_URL="${UPSTREAM_URL:-https://github.com/stablyai/orca.git}"
  BRANCH="${CUSTOM_BRANCH:-custom}"

  git remote get-url upstream >/dev/null 2>&1 || git remote add upstream "$UPSTREAM_URL"
  # Tags only: upstream has branch names differing only in case, which a Mac's filesystem cannot store.
  git fetch --quiet --force --no-tags upstream 'refs/tags/v*:refs/tags/v*'

  latest="${1:-$(git tag -l 'v[0-9]*' --sort=-v:refname | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | head -1)}"
  base="$(git describe --tags --abbrev=0 --match 'v[0-9]*' "$BRANCH")"
  echo "custom is on $base; newest upstream release is $latest"
  if [ "$base" = "$latest" ]; then
    return 3
  fi

  git checkout --quiet "$BRANCH"
  if ! git rebase --onto "$latest" "$base"; then
    # The lockfile is generated: take upstream's and add our packages back, then carry on.
    while [ -d "$(git rev-parse --git-path rebase-merge)" ]; do
      conflicted="$(git diff --name-only --diff-filter=U)"
      if [ "$conflicted" != "pnpm-lock.yaml" ]; then
        echo "CONFLICT in: $conflicted" | tee "${CONFLICT_REPORT:-/dev/null}"
        git rebase --abort
        return 2
      fi
      git checkout --ours pnpm-lock.yaml
      pnpm install --lockfile-only --no-frozen-lockfile
      git add pnpm-lock.yaml
      GIT_EDITOR=true git rebase --continue || true
    done
  fi
  echo "custom rebased onto $latest"
  echo "$latest" > "${SYNCED_TAG_FILE:-/dev/null}"
}

main "$@"
