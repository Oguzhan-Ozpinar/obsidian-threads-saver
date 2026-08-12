# Instagram, Threads, and YouTube Saver for Obsidian

Save supported Instagram, Threads, and YouTube links as searchable Markdown in your own Obsidian vault. The plugin detects the platform, keeps the original source, can download Meta media locally, embeds YouTube videos without storing them in the vault, and can transcribe spoken video content through OpenAI or an OpenAI-compatible self-hosted Whisper server.

> This is an independent, unofficial community plugin. It is not affiliated with or endorsed by Meta, Instagram, Threads, OpenAI, or Obsidian.

## Features

- Instagram posts, carousels, Reels, legacy video links, and share links
- Threads posts, share links, and same-author chain unrolling
- YouTube videos, Shorts, live links, embeds, and short links
- Separate per-post folders or managed archive files for each platform
- Local JPG, PNG, WebP, GIF, and MP4 downloads
- Optional video transcription into searchable Markdown
- Clipboard command, optional focus detection, editor context menu, bulk inbox processing, and Obsidian deep links
- Custom Markdown/frontmatter templates and escaped visual post cards
- Identity-aware updates that avoid overwriting unrelated notes

## Supported links

```text
https://www.instagram.com/p/SHORTCODE
https://instagram.com/reel/SHORTCODE
https://instagram.com/reels/SHORTCODE
https://instagram.com/tv/SHORTCODE
https://instagram.com/share/p/SHORTCODE
https://instagr.am/p/SHORTCODE

https://www.threads.com/@username/post/POST_ID
https://threads.net/t/POST_ID
https://threads.com/share/POST_ID

https://www.youtube.com/watch?v=VIDEO_ID
https://youtu.be/VIDEO_ID
https://www.youtube.com/shorts/VIDEO_ID
https://www.youtube.com/live/VIDEO_ID
```

Only HTTPS URLs on supported exact hosts are accepted. Tracking parameters and fragments are removed before fetching.

## Usage

### Clipboard

1. Copy a supported Instagram, Threads, or YouTube link.
2. Run **Save Instagram, Threads, or YouTube link from clipboard** in Obsidian.
3. The post is saved to the configured destination.

Clipboard focus detection is disabled by default. When enabled, the plugin checks the clipboard only after Obsidian regains focus and offers an action for supported links.

### Active-note inbox and editor

- Run **Process all Instagram, Threads, and YouTube links in active note** to turn successful URLs into links to saved notes or archive sections. Failed URLs remain unchanged for retrying.
- Run **Insert Instagram, Threads, or YouTube link at cursor** for a compact quoted block.
- Right-click a supported URL and choose **Convert social post link**.

### iOS and iPadOS

Use an encoded URL with this protocol:

```text
obsidian://social-saver?url=ENCODED_SOCIAL_URL
```

The legacy `obsidian://threads-saver` protocol remains supported. See the [iOS Shortcut guide](docs/IOS_SHORTCUT.md). On Android, copy the link and use the clipboard command or optional focus detection.

## Transcription

1. Open **Settings → Instagram and Threads Saver → Transcription**.
2. Enable **Transcribe videos**. The plugin automatically adds `{{transcript}}` to custom note templates when needed.
3. Select **OpenAI API** or **Self-hosted Whisper** and enter its credential.
4. Save a Reel or another supported video post.

The note receives a searchable `### Transcript` section. Transcription is optional and disabled by default. OpenAI may incur API usage charges; self-hosted transcription uses your own server resources. Self-hosted servers must expose an OpenAI-compatible `/v1/audio/transcriptions` endpoint. See the [Coolify deployment guide](infra/whisper-service/README.md).

### YouTube transcription

When **Transcribe YouTube videos** is enabled, the self-hosted service first
retrieves manual or automatically generated captions using
`youtube-transcript-api`. This does not download the video and normally does
not invoke Whisper. If captions are unavailable, the service can use the
optional Whisper fallback: it temporarily downloads audio, transcribes it,
and deletes the temporary file. The YouTube player remains an embed in the
note; no video is stored in the vault.

## Main settings

| Setting | Behavior | Default |
| --- | --- | --- |
| Instagram destination | Per-post folder or managed archive file | `Instagram/` |
| Threads destination | Per-post folder or managed archive file | `Threads/` |
| YouTube destination | Per-video folder or managed archive file | `YouTube/` |
| Include media | Add supported media to the note | On |
| Download media locally | Copy media into the vault | On |
| Download videos | Include MP4 and Reel downloads | On |
| Transcribe videos | Add spoken video content to the note | Off |
| Transcribe YouTube videos | Caption-first YouTube transcript with optional Whisper fallback | Off |
| Transcription provider | OpenAI API or self-hosted Whisper | OpenAI |
| Attachments folder | Parent folder for platform media | `attachments/social-saver/` |
| Unroll Threads chains | Include sequential same-author replies | On |
| Visual post card | Add an escaped HTML card | Off |
| Clipboard detection | Check the clipboard when Obsidian regains focus | Off |
| Meta session ID | Optional authenticated page access | Empty |

The note body template has a **Reset to default** action. Provider credentials and the Meta session ID can be shown temporarily with the eye button.

## Privacy and network access

- Optional Meta session IDs, OpenAI API keys, and self-hosted bearer tokens are stored in Obsidian Secret Storage, not in `data.json` or vault notes.
- Page requests go only to validated Instagram, Threads, and YouTube hosts. Media requests are limited to validated Meta CDN hosts.
- When Instagram/Threads transcription is enabled, video bytes are sent to the selected OpenAI or self-hosted endpoint and the resulting text is stored in the note. YouTube caption requests send only the video ID; the optional self-hosted ASR fallback temporarily fetches audio and removes it after transcription.
- The plugin has no telemetry, analytics, developer server, or remote database and never automatically deletes vault files.
- Opening a retained remote media link can contact Meta's CDN.

Meta services receive the device IP and normal request metadata. A configured session ID is sent only to validated direct post hosts. See [SECURITY.md](SECURITY.md) for reporting and threat-model details.

## Legal and platform limitations

This plugin is intended for personal note-taking and research. You are responsible for complying with the [Instagram Terms of Use](https://www.facebook.com/help/instagram/581066165581870), [Meta Automated Data Collection Terms](https://www.facebook.com/legal/automated_data_collection_terms), copyright, privacy, and other applicable laws.

Meta can change page markup and access controls without notice. Private, deleted, age-restricted, region-restricted, or login-gated content may fail.

## Installation

Requires Obsidian 1.11.4 or later.

### BRAT

1. Install and enable BRAT in Obsidian.
2. Choose **Add beta plugin** and enter `Oguzhan-Ozpinar/obsidian-threads-saver`.
3. Enable **Instagram and Threads Saver** under **Settings → Community plugins**.

### Manual

Copy `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release into:

```text
<your-vault>/.obsidian/plugins/instagram-threads-saver/
```

Reload Obsidian and enable **Instagram and Threads Saver**.

### Upgrading from 1.x beta builds

Version 2.0.0 changes the plugin ID from `obsidian-threads-saver` to the community-directory-compatible `instagram-threads-saver`. If BRAT leaves the old plugin installed, disable and remove the old entry, re-add this repository in BRAT, then enable the newly named plugin. Recheck the destination and transcription settings after migration.

## Development and release checks

```bash
npm ci
npm run check
npm run release:check
npm audit
```

Development requires Node.js 20.19 or later. The checks cover strict TypeScript, official Obsidian lint rules, URL/host validation, escaping, note integrity, migrations, templates, production bundling, and release-asset consistency.

Manual desktop and mobile checks are listed in [docs/TESTING.md](docs/TESTING.md).

## License

[MIT](LICENSE) © 2026 Oguzhan-Ozpinar.
