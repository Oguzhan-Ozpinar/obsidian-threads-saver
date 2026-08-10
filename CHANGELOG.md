# Changelog

## [1.3.0] - 2026-08-10

This is a personal-use BRAT compatibility release. It retains the legacy `obsidian-threads-saver` plugin ID so existing 1.2.x installations keep their plugin folder, settings, and secrets. BRAT users must freeze the repository entry to 1.3.0 because the separately published 2.0.0 release has a higher semantic version.

### Added

- A dedicated transcription settings section with provider-specific fields.
- A **Reset to default** action for the note body template.
- Automatic `{{transcript}}` insertion when transcription is enabled, including migration for existing custom templates.
- Show/hide controls for transcription credentials.
- Automated release-package validation and official Obsidian lint checks.

### Documentation

- Added an explicit warning that programmatic Instagram and Threads page retrieval may fall within Meta's automated-data-collection rules.
- Added a complete network-disclosure table covering Meta page/CDN requests and optional transcription providers.
- Added a detailed platform-terms, copyright, privacy, trademark, and publication-risk review in `LEGAL.md`.
- Clarified the separate privacy obligations that arise if a shared Whisper endpoint is operated for other users.

### Changed

- Renamed the visible plugin UI to **Instagram and Threads Saver** while preserving the legacy plugin ID.
- Reorganized settings into account, destinations, content, transcription, templates, capture automation, and advanced sections.
- Production bundles are now minified and `main.js` is published only as a release asset.

### Security

- Provider credentials remain in Obsidian Secret Storage.
- Transcription settings remain hidden until video transcription is explicitly enabled.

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
