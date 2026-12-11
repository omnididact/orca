#!/usr/bin/env bash
# Rebase `custom` onto the newest stable upstream release tag. See /CUSTOM.md.
# Exit codes: 0 rebased, 3 already up to date, 2 conflict (rebase aborted, nothing changed).
set -euo pipefail

# Adds the packages the commit being replayed introduced to upstream's package.json.
readd_packages() {
  git show REBASE_HEAD:package.json > .git-custom-theirs.json
  git show REBASE_HEAD^:package.json > .git-custom-before.json
  node -e "
    const fs = require('fs')
    const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
    const [pkg, theirs, before] = ['package.json', '.git-custom-theirs.json', '.git-custom-before.json'].map(read)
    for (const section of ['dependencies', 'devDependencies']) {
      for (const [name, version] of Object.entries(theirs[section] ?? {})) {
        if (!(name in (before[section] ?? {}))) pkg[section][name] = version
      }
      pkg[section] = Object.fromEntries(Object.entries(pkg[section]).sort(([a], [b]) => (a < b ? -1 : 1)))
    }
    fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\\n')
  "
  rm -f .git-custom-theirs.json .git-custom-before.json
}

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
    # package.json and the lockfile churn upstream: take upstream's and add our packages back.
    while [ -d "$(git rev-parse --git-path rebase-merge)" ]; do
      conflicted="$(git diff --name-only --diff-filter=U | grep -vxE 'package\.json|pnpm-lock\.yaml' || true)"
      if [ -n "$conflicted" ]; then
        echo "CONFLICT in: $conflicted" | tee "${CONFLICT_REPORT:-/dev/null}"
        git rebase --abort
        return 2
      fi
      git checkout --ours package.json pnpm-lock.yaml
      readd_packages
      pnpm install --lockfile-only --no-frozen-lockfile
      git add package.json pnpm-lock.yaml
      GIT_EDITOR=true git rebase --continue || true
    done
  fi
  echo "custom rebased onto $latest"
  echo "$latest" > "${SYNCED_TAG_FILE:-/dev/null}"
}

main "$@"
