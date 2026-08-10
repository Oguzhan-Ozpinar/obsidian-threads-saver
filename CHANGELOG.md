# Changelog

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
