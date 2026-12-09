// CUSTOM (fork-only, see /CUSTOM.md): upstream's updater would replace this build with
// stablyai/orca's. It stays off; custom/update-orca.sh installs the fork's own releases.
// Why VITEST: upstream's updater tests still exercise the updater, so they keep passing unedited.
export const CUSTOM_UPDATER_OFF = process.env.VITEST !== 'true'
