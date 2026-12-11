# Custom Orca build

This fork (`omnididact/orca`) carries a personal Orca build on the long-lived branch `custom`.
`custom` is always "one upstream release tag + a few custom commits". `main` stays a plain mirror
of `stablyai/orca`.

Personal use only: the avatar behaviour follows OpenBot, which is under the PolyForm Noncommercial
license (see `src/renderer/src/custom/plush-avatar/NOTICE.md`).

## What is different from upstream

| Change                                                | Where the code lives                                      | Hook points in upstream files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plush "bloub" avatars for bots, reacting to bot state | `src/renderer/src/custom/plush-avatar/`                   | under `src/renderer/src/components/`: `bots/BotAvatar.tsx` (import, one `if` in `BotAvatar`, one in `BotAvatarTile`, one line in `CarriedBotAvatar`), `bots/bot-avatar-image.ts` (one `if` in `useBotAvatarLook`, so every caller of the shared picture hook gets a plush), and one line each in `bots/items/BotItemRowFace.tsx`, `bots/templates/BotTemplateMascot.tsx`, `bots/sharing/BotShareReviewDialog.tsx`, `bots/SidebarBotsEmptyState.tsx`, `native-chat/NativeChatBotCreateOfferCard.tsx`, `settings/bots/use-bot-picture-setting.ts`; `electron.vite.config.ts` and `vite.web.config.ts` (`optimizeDeps.exclude`, `resolve.dedupe`); `package.json` (3 dev dependencies) |
| Upstream auto-updater switched off                    | `src/main/custom/custom-build.ts`                         | `\|\| CUSTOM_UPDATER_OFF` in 5 files under `src/main/updater/`: `lifecycle/updater-setup.ts`, `lifecycle/updater-scheduling.ts`, `lifecycle/updater-menu-checks.ts`, `nudges/updater-nudge.ts`, `releases/updater-build-selection.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Sync, build and update pipeline                       | `custom/`, `.github/workflows/custom-sync.yml`, this file | none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Every hook is marked with a `CUSTOM` comment: `git grep -n "CUSTOM"` lists them all.

### Avatars

A bot without an uploaded photo is drawn as a felt plush, everywhere a bot's picture shows. A bot
that does not exist yet (a template, a proposal, a shared bot being reviewed) or lives on another
computer gets its plush from its name. The picture pickers and the feature-tip animations still
show Orca's stock pictures. Shape and resting face come from the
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

1. **Sync and build** (`custom/sync-local.sh`, run on this Mac every 6 hours by an Orca automation):
   in its own clone (`~/.cache/orca-custom-build`) it runs `custom/sync-upstream.sh`, which rebases
   `custom` onto the newest stable upstream tag (`vX.Y.Z`), then type-checks, builds the macOS app,
   force-pushes `custom` and publishes a release named `custom-vX.Y.Z-<commit>` on this fork. With
   nothing new it exits 0. On a conflict (exit 2) or a failed step (exit 1) it changes nothing and
   prints one line saying where it stopped; the full log is `~/.cache/orca-custom-build.log`.
2. **The Mac** (`custom/update-orca.sh`): downloads the newest `custom-v…` release and replaces
   `/Applications/Orca.app`. The previous app is kept in
   `~/Library/Application Support/orca-custom-updater/Orca.previous.app`, and the stock Orca that
   the first install replaced in `Orca.stock.app` next to it. With `--now`, a build that does not
   start is swapped back for the previous app automatically.

```sh
custom/update-orca.sh              # install if newer and Orca is closed; otherwise a notification
custom/update-orca.sh --now        # quit Orca, install, reopen
custom/update-orca.sh --schedule   # check every hour in the background
custom/update-orca.sh --unschedule
```

The app's own updater is off, so "Check for updates" inside Orca always says it is up to date and
upstream can never overwrite this build.

### One-time setup

- This Mac needs `git`, `node`, `pnpm` and a signed-in `gh` (GitHub CLI) on the PATH.
- `.github/workflows/custom-sync.yml` does the same on GitHub but only when started by hand
  ("Run workflow"): GitHub rarely has a Mac free for this fork. It needs the repository secret
  `CUSTOM_SYNC_TOKEN` (a token with the `repo` and `workflow` scopes) and Issues enabled.

### Known limits

- The build is not signed with an Apple Developer ID. It runs because the update script downloads
  it with `curl` (no quarantine flag); a copy downloaded in a browser needs right-click → Open.
  macOS may ask again for folder, microphone or automation permissions after an update.
- Only the Mac's own architecture is installed; Windows and Linux builds are not published.

## When the automatic sync fails

Run it by hand and read the last line:

```sh
custom/sync-local.sh               # exit 0: published or nothing new, 2: conflict, 1: failed step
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
- `package.json` and `pnpm-lock.yaml` are resolved by the script itself (upstream's version plus the
  three avatar packages).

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

`custom/update-orca.sh --unschedule`, quit Orca, then in Finder move
`~/Library/Application Support/orca-custom-updater/Orca.stock.app` to `/Applications` and rename it
`Orca.app` (or install Orca from https://github.com/stablyai/orca/releases).
The profile in `~/Library/Application Support/orca` is shared, so nothing is lost.
