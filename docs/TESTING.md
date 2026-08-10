# Test checklist

## Automated

Run:

```bash
npm ci
npm run check
npm run release:check
npm audit
```

The suite covers strict URL/host validation, header-control characters, media CDN validation, HTML/Markdown/YAML escaping, filename safety, managed updates, and protection against overwriting a same-named user note.

## Desktop smoke test

- Save one direct Threads post and one direct Instagram post.
- Save an Instagram carousel and Reel with local media on/off.
- With an OpenAI API key configured, save a Reel with **Transcribe videos** enabled and confirm the note contains `### Transcript`.
- With the self-hosted provider configured, point the endpoint at `/v1/audio/transcriptions`, save a Reel, and confirm bearer authentication and the transcript response.
- Confirm transcription remains disabled and no OpenAI request is made when the toggle is off.
- Enable transcription with a custom template that lacks `{{transcript}}`; confirm the placeholder is added automatically.
- Use **Reset to default** and confirm the complete built-in note body template returns.
- Confirm media MIME and size failures fall back to remote links.
- Save the same post twice and confirm the managed note updates.
- Place an unrelated note at the preferred filename and confirm it is untouched.
- Test per-post and single-archive modes for both platforms.
- Process a mixed Threads/Instagram inbox; failed links must remain unchanged.
- Test context-menu conversion with and without selected text.
- Confirm clipboard detection does nothing while disabled.
- Migrate from a 1.0.x `data.json`; verify `sessionCookie` is absent after save and present in Secret Storage.
- Upgrade from 1.2.0 with transcription enabled and a custom template; confirm the transcript placeholder migration is persisted.

## Adversarial smoke test

- Reject HTTP, custom ports, userinfo, lookalike domains, embedded URLs, control characters, and unsupported paths.
- Confirm `<script>`, `</div>`, Markdown links, `---`, quotes, and multiline author names render as inert text.
- Confirm `../` in destination settings is rejected.
- Confirm `/t/` and `/share/` routes never receive an explicit session cookie.

## Mobile

- iOS/iPadOS: test the encoded `obsidian://social-saver` Shortcut from both apps.
- Android: test copy → Obsidian → clipboard command and optional focus notice.
- Repeat image/carousel/Reel cases on a memory-constrained device.

Meta page markup is not a stable API. Real public fixtures should be checked before every release without committing session cookies or private content.
