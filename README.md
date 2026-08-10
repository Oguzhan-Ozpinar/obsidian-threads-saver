# Instagram and Threads Saver for Obsidian

Save supported Instagram and Threads posts as searchable Markdown in your own Obsidian vault. The plugin detects the platform, keeps the original source, can download media locally, and can transcribe spoken video content through OpenAI or an OpenAI-compatible self-hosted Whisper server.

> This is an independent, unofficial community plugin. It is not affiliated with or endorsed by Meta, Instagram, Threads, OpenAI, or Obsidian.

> [!IMPORTANT]
> This plugin makes programmatic requests to Instagram and Threads pages. Meta describes automated or programmatic page retrieval as automated data collection and generally requires prior express written permission. Personal, local, or non-commercial use does not by itself create that permission. Review [Platform terms, copyright, and responsible use](#platform-terms-copyright-and-responsible-use) before installing or distributing the plugin.

## Features

- Instagram posts, carousels, Reels, legacy video links, and share links
- Threads posts, share links, and same-author chain unrolling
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
```

Only HTTPS URLs on supported exact hosts are accepted. Tracking parameters and fragments are removed before fetching.

## Usage

### Clipboard

1. Copy a supported Instagram or Threads link.
2. Run **Save Instagram or Threads post from clipboard** in Obsidian.
3. The post is saved to the configured destination.

Clipboard focus detection is disabled by default. When enabled, the plugin checks the clipboard only after Obsidian regains focus and offers an action for supported links.

### Active-note inbox and editor

- Run **Process all Instagram and Threads links in active note** to turn successful URLs into links to saved notes or archive sections. Failed URLs remain unchanged for retrying.
- Run **Insert Instagram or Threads post at cursor** for a compact quoted block.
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

## Main settings

| Setting | Behavior | Default |
| --- | --- | --- |
| Instagram destination | Per-post folder or managed archive file | `Instagram/` |
| Threads destination | Per-post folder or managed archive file | `Threads/` |
| Include media | Add supported media to the note | On |
| Download media locally | Copy media into the vault | On |
| Download videos | Include MP4 and Reel downloads | On |
| Transcribe videos | Add spoken video content to the note | Off |
| Transcription provider | OpenAI API or self-hosted Whisper | OpenAI |
| Attachments folder | Parent folder for platform media | `attachments/social-saver/` |
| Unroll Threads chains | Include sequential same-author replies | On |
| Visual post card | Add an escaped HTML card | Off |
| Clipboard detection | Check the clipboard when Obsidian regains focus | Off |
| Meta session ID | Optional authenticated page access | Empty |

The note body template has a **Reset to default** action. Provider credentials and the Meta session ID can be shown temporarily with the eye button.

## Privacy and network access

| Destination | Purpose | Data sent | When |
| --- | --- | --- | --- |
| Instagram and Threads page hosts | Retrieve the user-selected post page | Post URL, IP address, request headers, and optionally the configured Meta session ID | When the user saves or inserts a supported link |
| Validated Meta CDN hosts | Display or download post media | Media URL, IP address, and request headers | When media is included |
| Instagram Reel embed page | Try to locate a Reel video when the post page exposes only a cover | Reel ID, IP address, and request headers | Only for the video fallback |
| OpenAI API | Transcribe selected video bytes | Video file, generated filename, model name, API credential, IP address, and request metadata | Only when transcription is enabled and OpenAI is selected |
| User-configured Whisper endpoint | Transcribe selected video bytes | Video file, generated filename, model name, bearer token, IP address, and request metadata | Only when transcription is enabled and self-hosted Whisper is selected |

- Meta session IDs, OpenAI API keys, and self-hosted bearer tokens are stored in Obsidian Secret Storage, not in `data.json` or vault notes.
- The plugin has no built-in developer transcription endpoint. Requests go directly from the user's Obsidian installation to the selected service. The plugin developer does not receive archived posts, media, credentials, or transcripts unless the user deliberately configures a service operated by the developer.
- The plugin has no telemetry, analytics, developer-operated archive service, or remote database and never automatically deletes vault files.
- A self-hosted endpoint is controlled by its operator and may receive the video/audio, IP address, authorization token, and request metadata. Its logging, retention, security, deletion, hosting location, and subprocessors are outside the plugin's control.
- OpenAI states that API data is not used for model training by default, but abuse-monitoring logs may be retained under its current [API data controls](https://platform.openai.com/docs/models/default-usage-policies-by-endpoint). Users must review the provider's current terms before sending third-party media.
- Opening a retained remote media link can contact Meta's CDN.

See [SECURITY.md](SECURITY.md) for reporting and threat-model details.

## Platform terms, copyright, and responsible use

This plugin is a user-operated archiving tool, not an official Meta integration. It does not search profiles, feeds, hashtags, or recommendations, and it does not operate a developer-controlled collection service. Those limits reduce scale and privacy exposure, but they do **not** make the page retrieval authorized by Meta.

Meta's current rules are explicit:

- The [Instagram Terms of Use](https://www.facebook.com/help/instagram/581066165581870) prohibit automated access or collection without express permission, including while logged in, and prohibit helping others violate or circumvent the terms.
- The [Meta Automated Data Collection Terms](https://www.facebook.com/legal/automated_data_collection_terms) require separate express written permission before automated collection. Accepting or linking to those terms is not permission.
- Instagram's [robots.txt](https://www.instagram.com/robots.txt) repeats that automated collection is prohibited without express written permission.
- Meta may restrict requests or accounts it associates with unauthorized collection. A configured session ID therefore creates additional account and privacy risk.

Do not describe this plugin as “not scraping.” It programmatically retrieves and parses page data, which may fall within Meta's definition of automated data collection even when a user supplies one URL at a time. A disclaimer, open-source license, personal-use purpose, or local-only storage does not override platform terms or applicable law.

If you use the plugin:

- Obtain any platform permission required for your use and stop using the plugin if Meta blocks, objects to, or withdraws access.
- Archive only public content or content you created or are authorized to copy. Do not use a session ID to obtain private, restricted, deleted, or otherwise unavailable content.
- Do not use the bulk command, thread unrolling, media downloads, or transcription for systematic collection, monitoring, profiling, dataset creation, resale, or commercial exploitation.
- Keep archives private. Do not republish or share copied text, images, videos, or transcripts unless you have permission or a valid legal exception.
- Minimize retention, protect the vault, and delete material when it is no longer needed or when a rights holder makes a valid request.
- Do not send third-party audio/video to OpenAI or another transcription provider unless you have the necessary rights and a lawful basis for that transfer.
- Take extra care with children, sensitive data, private individuals, deleted posts, and content that reveals health, political, religious, biometric, location, or other sensitive information.

Public availability is not a blanket waiver of copyright or privacy rights. Turkey's data-protection authority specifically warns that public personal data may not be reused beyond the person's purpose for making it public without another lawful basis; see its [guidance on publicized data](https://www.kvkk.gov.tr/Icerik/6843/-ALENILESTIRME-HAKKINDA-KAMUOYU-DUYURUSU). Transcription through an overseas provider may also create a cross-border personal-data transfer; see the KVKK's [current cross-border transfer guidance](https://www.kvkk.gov.tr/Icerik/2053/Yurtdisina-Aktarim).

Meta can change page markup, APIs, and access controls without notice. Private, deleted, age-restricted, region-restricted, or login-gated content may fail. For the complete risk assessment and safer publication options, read [LEGAL.md](LEGAL.md).

This information is provided for transparency and is not legal advice. Laws and platform terms vary by jurisdiction and change over time.

## Installation

Requires Obsidian 1.11.4 or later.

### BRAT

1. Install and enable BRAT in Obsidian.
2. Choose **Add beta plugin** and enter `Oguzhan-Ozpinar/obsidian-threads-saver`.
3. Enable **Instagram and Threads Saver** under **Settings → Community plugins**.

### Manual

Copy `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release into:

```text
<your-vault>/.obsidian/plugins/obsidian-threads-saver/
```

Reload Obsidian and enable **Instagram and Threads Saver**.

### BRAT 1.x compatibility release

Version 1.3.0 deliberately keeps the original `obsidian-threads-saver` plugin ID so existing 1.2.x BRAT installations can retain their plugin folder, settings, and secrets. The visible name remains **Instagram and Threads Saver**.

Because BRAT prioritizes the highest semantic version and version 2.0.0 already exists with the community-directory ID, edit the repository entry in BRAT and freeze it to **1.3.0**. Do not install 1.3.x and 2.x side by side. After updating, check the transcription endpoint, token, provider, and **Transcribe videos** setting once.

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
