# Custom Orca build

This fork (`omnididact/orca`) carries a personal Orca build on the long-lived branch `custom`.
`custom` is always "one upstream release tag + a few custom commits". `main` stays a plain mirror
of `stablyai/orca`.

Personal use only: the avatar behaviour follows OpenBot, which is under the PolyForm Noncommercial
license (see `src/renderer/src/custom/plush-avatar/NOTICE.md`).

## What is different from upstream

| Change                                                | Where the code lives                                      | Hook points in upstream files                                                                                                                                                                                                         |
| ----------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plush "bloub" avatars for bots, reacting to bot state | `src/renderer/src/custom/plush-avatar/`                   | `src/renderer/src/components/bots/BotAvatar.tsx` (import + one `if`); `electron.vite.config.ts` and `vite.web.config.ts` (`optimizeDeps.exclude`, `resolve.dedupe`); `package.json` (3 dev dependencies)                              |
| Upstream auto-updater switched off                    | `src/main/custom/custom-build.ts`                         | `\|\| CUSTOM_UPDATER_OFF` in 5 files under `src/main/updater/`: `lifecycle/updater-setup.ts`, `lifecycle/updater-scheduling.ts`, `lifecycle/updater-menu-checks.ts`, `nudges/updater-nudge.ts`, `releases/updater-build-selection.ts` |
| Sync, build and update pipeline                       | `custom/`, `.github/workflows/custom-sync.yml`, this file | none                                                                                                                                                                                                                                  |

Every hook is marked with a `CUSTOM` comment: `git grep -n "CUSTOM"` lists them all.

Not custom, because upstream already ships them:

- **Context handoff**: in a chat's header menu (or a terminal tab's menu), "Hand off to agent"
  starts a fresh session with another agent, seeded with the conversation ("Latest status" or the
  full transcript).
- **Model switching mid-conversation**: the model pill in the chat composer changes the model of
  the running session.

### Avatars

A bot without an uploaded photo is drawn as a felt plush. Shape and resting face come from the
bot's id, colour from the bot's colour. Faces by status:

| Orca status                   | Face                              |
| ----------------------------- | --------------------------------- |
| working                       | thinking, three pulsing felt dots |
| monitoring                    | same                              |
| needs permission, unconfirmed | wide eyes with a notification dot |
| failed, interrupted           | sad                               |
| done                          | happy                             |
| paused bot                    | asleep                            |
| anything else                 | resting; reacts on hover          |

The mapping is `STATUS_MOODS` in `plush-profile.ts`. Preview all faces without starting the app:
`pnpm fixtures:shot custom/plush-avatar/PlushAvatar:moods`.

## How updates work

1. **GitHub** (`.github/workflows/custom-sync.yml`, every 6 hours, or "Run workflow" by hand):
   runs `custom/sync-upstream.sh`, which rebases `custom` onto the newest stable upstream tag
   (`vX.Y.Z`), builds the macOS app, force-pushes `custom` and publishes a release named
   `custom-vX.Y.Z-<commit>` on this fork. If the rebase conflicts or the build fails it changes
   nothing and opens the issue "Custom build sync needs attention".
2. **The Mac** (`custom/update-orca.sh`): downloads the newest `custom-v…` release and replaces
   `/Applications/Orca.app`. The previous app is kept in
   `~/Library/Application Support/orca-custom-updater/Orca.previous.app`.

```sh
custom/update-orca.sh              # install if newer and Orca is closed; otherwise a notification
custom/update-orca.sh --now        # quit Orca, install, reopen
custom/update-orca.sh --schedule   # check every hour in the background
custom/update-orca.sh --unschedule
```

The app's own updater is off, so "Check for updates" inside Orca always says it is up to date and
upstream can never overwrite this build.

### One-time setup

- The fork's default branch must be `custom`: GitHub only runs scheduled workflows from the default
  branch.
- Issues must be enabled on the fork (Settings → General → Features).
- Repository secret `CUSTOM_SYNC_TOKEN`: a GitHub token with the `repo` and `workflow` scopes.
  GitHub's built-in token may not push upstream's changes to workflow files, so without it the
  push step fails whenever upstream touched `.github/workflows/`.

### Known limits

- The build is not signed with an Apple Developer ID. It runs because the update script downloads
  it with `curl` (no quarantine flag); a copy downloaded in a browser needs right-click → Open.
  macOS may ask again for folder, microphone or automation permissions after an update.
- Only the Mac's own architecture is installed; Windows and Linux builds are not published.

## When the automatic sync fails

On a Mac with this repo cloned and `pnpm` installed:

```sh
git fetch origin && git checkout custom && git reset --hard origin/custom
custom/sync-upstream.sh            # exit 0: rebased, 3: already current, 2: conflict
```

On a conflict the script names the files and aborts. Redo it by hand:

```sh
git fetch upstream --tags
old=$(git describe --tags --abbrev=0 --match 'v[0-9]*' custom)
git rebase --onto vX.Y.Z "$old" custom     # vX.Y.Z = newest upstream tag
```

Resolve each stop, then `git add <file> && git rebase --continue`:

- A hook file from the table above: keep upstream's version of the file and re-add the marked
  `CUSTOM` lines.
- `pnpm-lock.yaml`: `git checkout --ours pnpm-lock.yaml && pnpm install --lockfile-only`.
- `package.json`: keep upstream's and re-add `@norbert_bodziony/bloub`, `@solidjs/web`, `solid-js`
  under `devDependencies` (versions are in the conflict).

Then check, build and publish:

```sh
pnpm install && pnpm -C mobile install --frozen-lockfile
pnpm tc:web && pnpm tc:node
custom/build-mac.sh                 # app and zip land in dist/
git push --force-with-lease origin custom
gh release create "custom-vX.Y.Z-$(git rev-parse --short HEAD)" dist/*.zip --target custom --latest
custom/update-orca.sh --now
```

## Rebuilding locally

```sh
pnpm install && pnpm -C mobile install --frozen-lockfile
custom/build-mac.sh                 # full app in dist/
pnpm dev                            # or: run from source
```

## Going back to stock Orca

`custom/update-orca.sh --unschedule`, then install Orca from https://github.com/stablyai/orca/releases.
The profile in `~/Library/Application Support/orca` is shared, so nothing is lost.
