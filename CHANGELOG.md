# Changelog

## [2.0.1] - 2026-09-21

### Added

- Non-blocking asynchronous video transcription with background vault updates.
- Temporary status placeholder in notes while Whisper transcribes in the background.
- Increased per-media download limit from 20 MB to 100 MB and total limit to 250 MB.
- Increased video transcription size limit from 20 MB to 100 MB.

### Changed

- Cleaned up obsolete legacy commands from the command palette.
- English status notices for background transcription events.

## [2.0.0] - 2026-08-10

### Added

- A dedicated transcription settings section with provider-specific fields.
- A **Reset to default** action for the note body template.
- Automatic `{{transcript}}` insertion when transcription is enabled, including migration for existing custom templates.
- Show/hide controls for transcription credentials.
- Automated release-package validation and official Obsidian lint checks.

### Changed

- Renamed the plugin to **Instagram and Threads Saver** across the manifest, commands, documentation, and generated notes.
- Changed the plugin ID to the community-directory-compatible `instagram-threads-saver`.
- Reorganized settings into account, destinations, content, transcription, templates, capture automation, and advanced sections.
- Production bundles are now minified and `main.js` is published only as a release asset.

### Security

- Provider credentials remain in Obsidian Secret Storage.
- Transcription settings remain hidden until video transcription is explicitly enabled.

### Upgrade note

- The plugin ID changed from `obsidian-threads-saver`. BRAT users may need to remove the old beta entry and add the repository again.

## [1.2.0] - 2026-08-10

### Added

- Optional speech transcription for video posts and Reels.
- OpenAI transcription provider support.
- OpenAI-compatible self-hosted Whisper provider support.
- Searchable `### Transcript` sections in saved notes.
- Secure storage for OpenAI keys and self-hosted bearer tokens through Obsidian Secret Storage.
- Coolify deployment files for the self-hosted Whisper service.

### Security

- Video transcription remains disabled by default.
- Self-hosted transcription credentials are kept out of `data.json` and vault notes.
