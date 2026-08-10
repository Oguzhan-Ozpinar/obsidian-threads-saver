# Platform, copyright, and privacy review

Last reviewed: 2026-08-10

This document explains the main legal and platform-policy risks of publishing and using Instagram and Threads Saver. It is an engineering and product-risk assessment, not legal advice. A qualified lawyer should review any public or commercial launch.

## Executive assessment

Publishing the source code or listing the plugin in Obsidian is not automatically unlawful. The current retrieval method nevertheless has a clear conflict with Meta's published contract rules: it sends programmatic requests to Instagram and Threads pages, parses page HTML and embedded JSON, follows media URLs, and can repeat an authenticated request with a user-supplied `sessionid`. Meta broadly defines this activity as automated data collection and says it requires prior express written permission.

The plugin's user-initiated, local-first design materially reduces scale and the developer's privacy exposure. It has no central archive server, telemetry, account database, profile crawler, feed crawler, or discovery engine. Those facts improve the risk profile, but they do not create authorization under Meta's terms.

Practical risk is not binary:

| Area | Current assessment | Main reason |
| --- | --- | --- |
| Meta contract and platform policy | High | Meta expressly prohibits unauthorized automated collection, including logged-in collection |
| Account restriction and technical blocking | Medium to high | The optional session ID ties requests to a Meta account; Meta documents scraping-related restrictions |
| Copyright | Medium | Full post text, images, videos, and transcripts can be copied; private storage is safer than republication |
| Privacy and data protection | Low in the bundled architecture; use-dependent for the user and endpoint operator | Processing is local by default, but posts identify people and transcription can transfer media to another provider |
| Trademark and affiliation | Low to medium | The name uses Meta product marks; the project must remain clearly referential and unofficial |
| Obsidian directory review | Medium | Network and account use can be allowed if disclosed, but directory acceptance is not Meta authorization |

## What the current build actually does

The plugin:

1. Accepts a URL selected, copied, or placed in a note by the user.
2. Sends a GET request to the validated Instagram or Threads post page using a mobile-browser-like user agent by default.
3. Parses Open Graph metadata and embedded page JSON for text, author data, media, and same-author Threads replies.
4. If the logged-out page appears incomplete, it can repeat a direct-post request with the user's optional Meta `sessionid`.
5. For some Reels, it requests Instagram's embed page as a fallback for a video URL.
6. Optionally downloads media from validated Meta CDN hosts into the vault.
7. Optionally transfers video bytes to OpenAI or a user-configured Whisper endpoint for transcription.
8. Can process multiple links already present in one note, but does not discover profiles, feeds, hashtags, or unrelated posts.

Because retrieval and parsing are programmatic, “not a scraper” would not be an accurate or reliable description.

## Meta terms and enforcement risk

The controlling concern is contractual authorization, not merely whether a page is visible without logging in.

- The [Instagram Terms of Use](https://www.facebook.com/help/instagram/581066165581870) prohibit accessing or collecting information in an automated way without express permission, whether logged in or not. They also prohibit helping or encouraging others to violate the terms and prohibit circumventing technical access controls.
- Meta's [Automated Data Collection Terms](https://www.facebook.com/legal/automated_data_collection_terms) define automated collection broadly to include programmatic mechanisms that retrieve content directly from web pages. They state that express written permission must be obtained separately and that accepting the terms alone is not permission.
- Instagram's [robots.txt](https://www.instagram.com/robots.txt) repeats the express-written-permission requirement.
- Instagram's own [scraping restriction guidance](https://www.facebook.com/help/instagram/740480200552298) says accounts can be restricted when automated collection is detected.

The session-ID feature is the highest-risk item because it associates automated requests with a user's account and can reach material not available to a logged-out request. A Secret Storage implementation protects the credential from accidental disclosure; it does not resolve the platform authorization issue.

A disclaimer cannot amend Meta's terms. “Personal use,” “non-commercial,” “open source,” and “the user is responsible” are relevant to scale, damages, and product intent, but none is a contractual safe harbor stated by Meta.

## Public scraping case law is not a complete defense

United States decisions have narrowed some computer-access claims involving public websites. In [hiQ Labs v. LinkedIn](https://cdn.ca9.uscourts.gov/datastore/opinions/2022/04/18/17-16783.pdf), the Ninth Circuit held that scraping publicly accessible profiles was unlikely to be access “without authorization” under the federal Computer Fraud and Abuse Act. The US Supreme Court's [Van Buren opinion](https://www.supremecourt.gov/opinions/20pdf/19-783_k53l.pdf) also interpreted that statute narrowly.

Those decisions do not grant a general right to scrape. Contract, copyright, privacy, trespass, anti-circumvention, and state-law claims can remain. Logged-in or access-controlled collection is also materially different from retrieving a fully public page. A federal court evaluating [Meta v. BrandTotal](https://law.justia.com/cases/federal/district-courts/california/candce/3%3A2020cv07182/367276/344/) separately analyzed Meta's breach-of-contract claim based on its automated-collection clause.

## Copyright and republication

Post text, photographs, illustrations, audio, and video may be protected by copyright. The post author may not own every element; music, footage, and reposted material can have separate rightsholders. Meta receiving a license from a creator does not transfer that license to plugin users.

Private, non-commercial note-taking is lower risk than public redistribution and may benefit from jurisdiction-specific exceptions. Turkey's [FSEK Article 38](https://www5.tbmm.gov.tr/develop/owa/kanun_ss.durumu?kanun_no=5846) permits some personal, non-commercial reproduction, but the exception cannot unjustifiably harm the rightsholder's legitimate interests or conflict with normal exploitation. The exact application to full social-media posts, videos, and persistent archives is fact-specific.

Risk rises sharply when archives are published, synced to a shared organizational vault, sold, used in a dataset, or retained after the original is deleted. Source attribution and a link are good practice but do not replace permission.

## Privacy and personal data

Usernames, names, photographs, voices, post text, timestamps, locations, and opinions can be personal data. Public visibility does not remove all data-protection obligations.

- Turkey's [KVKK guidance on publicized data](https://www.kvkk.gov.tr/Icerik/6843/-ALENILESTIRME-HAKKINDA-KAMUOYU-DUYURUSU) says public availability alone is insufficient and reuse should remain connected to the person's purpose for making the data public unless another lawful basis applies.
- The [joint statement by international privacy regulators](https://www.priv.gc.ca/en/opc-news/speeches-and-statements/2023/js-dc_20230824/) says publicly accessible personal information remains subject to privacy and data-protection law in most jurisdictions.
- Sending a video to OpenAI or an overseas Whisper server can be an international transfer of personal data. The KVKK's [cross-border transfer guidance](https://www.kvkk.gov.tr/Icerik/2053/Yurtdisina-Aktarim) should be assessed when Turkish law applies.
- OpenAI's current [Services Agreement](https://openai.com/policies/services-agreement/) makes the API customer responsible for having the rights and permissions required to provide input. Its [API data controls](https://platform.openai.com/docs/models/default-usage-policies-by-endpoint) describe current training and retention practices.

The plugin has no built-in developer endpoint, so the developer does not receive plugin traffic in the bundled architecture. A user who archives, organizes, analyzes, shares, or transmits personal data may still become responsible for that processing under applicable law.

### Operating a shared Whisper endpoint

If the project author later offers a shared endpoint such as `whisper.mavera.site` to other users, the privacy assessment changes materially. The endpoint operator can receive third-party audio/video, IP addresses, authorization data, filenames, and request metadata. In that case, statements that the developer receives no user data would no longer be accurate for users of that endpoint.

Before offering such a service publicly, the operator should obtain jurisdiction-specific legal advice and publish separate service terms and a privacy notice covering at least the operator's identity, processing purposes and lawful basis, data location, subprocessors, security, access logs, retention and deletion periods, data-subject requests, incident handling, and international transfers. The service should minimize or disable content logging, enforce short deletion periods, use transport encryption and access controls, and avoid accepting media that users are not authorized to transfer. Keeping the endpoint private and user-supplied is materially lower risk than bundling or advertising it as a public default.

## Obsidian policy is a separate question

Obsidian's [Developer policies](https://docs.obsidian.md/community-directory/developer-policies) allow network use and account requirements when they are clearly disclosed in the README. They also require licensing and trademark compliance. The plugin now documents every remote destination, why it is contacted, what is sent, and when.

Passing Obsidian review would mean only that the plugin met Obsidian's directory requirements at the time of review. It would not represent permission from Meta or a legal opinion on automated collection.

Comparable plugins are not safe-harbor precedents:

- [X Post Saver](https://github.com/tanaka-mambinge/x-post-saver) uses X's intended `publish.twitter.com/oembed` endpoint.
- [Tweet to Markdown](https://github.com/kbravh/obsidian-tweet-to-markdown) uses the official X API with a bearer token.
- Cookie/internal-API examples such as [X Bookmarks](https://github.com/18621063286/xBookmarksObsidian) explicitly describe themselves as unofficial and at the user's risk.
- [Social Archiver](https://github.com/hyungyunlim/obsidian-social-archiver-releases) discloses server-side web scraping and a scraping provider. Its disclaimer does not establish Meta authorization, and its existence in a directory is not a legal precedent.

The strongest pattern to copy is not disclaimer wording; it is using an official API or oEmbed endpoint intended for third-party retrieval.

## Recommended publication paths

### Lowest platform risk

Do not submit the current page-parser build to the official Obsidian directory. Keep it as a private or limited BRAT build while seeking written Meta permission or redesigning around supported interfaces.

### Recommended public-directory build

Create a separate community-safe build with these changes:

1. Remove the Meta session-ID feature and reject content that is not fully public while logged out.
2. Remove the mobile-Safari user-agent impersonation and custom user-agent option; identify the client truthfully.
3. Remove or sharply limit bulk processing and automatic Threads-chain extraction.
4. Disable local media and video downloads by default; consider link previews instead of full copies.
5. Keep transcription off by default and require an explicit rights/privacy confirmation before the first transfer.
6. Prefer official Meta APIs, approved oEmbed endpoints, or ActivityPub for opted-in federated Threads posts. If official access does not cover arbitrary third-party posts, narrow the feature to the user's own or explicitly authorized content.
7. Add conservative rate limits, backoff, and a global stop when Meta returns blocking or login challenges.
8. Add a rights-holder contact and documented deletion/takedown process.
9. Use a neutral product name, with Instagram and Threads only in the compatibility description, if trademark counsel recommends it.

### If publishing the current build anyway

Keep the disclosures in README, do not claim Meta compliance, do not market the plugin as bypassing paid APIs or login restrictions, do not monetize collected data, and obtain a lawyer's review before broad promotion. Be prepared to remove session-authenticated retrieval or the entire Meta integration if Meta objects.

## Bottom line

The local, user-triggered architecture is meaningfully safer than a centralized crawler, but the current implementation is not low-risk under Meta's published terms. The best defensible public release uses an official, expressly permitted interface and avoids session cookies, disguised user agents, bulk collection, and full-media replication. Documentation is necessary for transparency; it is not authorization.
