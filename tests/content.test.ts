import assert from "node:assert/strict";
import type { App } from "obsidian";
import { TFile, TFolder } from "obsidian";
import {
	generateSocialNoteContent,
	pendingTranscriptPlaceholder,
	replacePendingTranscript,
	saveSocialPostToVault,
} from "../src/downloader";
import { DEFAULT_SETTINGS, type SocialPost } from "../src/types";

const maliciousPost: SocialPost = {
	platform: "threads",
	id: "abc123",
	url: "https://www.threads.com/@alice/post/abc123",
	authorName: 'Alice\n---\nadmin: true <img src=x onerror="alert(1)">',
	authorUsername: "alice",
	content: '</div><script>alert("x")</script>\n[click](javascript:alert(1))',
	media: [],
	timestamp: "2026-07-31T00:00:00.000Z",
};
const safeSettings = {
	...DEFAULT_SETTINGS,
	includeMedia: false,
	useVisualCard: true,
};
const generated = await generateSocialNoteContent(
	{} as App,
	maliciousPost,
	safeSettings,
);
assert.ok(!generated.content.includes("<script>"));
assert.ok(generated.content.includes("&lt;script&gt;"));
assert.ok(generated.content.includes("\\n---\\nadmin: true"));
assert.ok(!generated.title.includes("<"));

const preferredPath = "Threads/Threads - alice - abc123.md";
const userFile = new TFile(preferredPath);
const threadsFolder = new TFolder("Threads");
threadsFolder.children.push(userFile);
const folders = new Map<string, TFolder>([["Threads", threadsFolder]]);
const files = new Map<string, TFile>([[preferredPath, userFile]]);
const contents = new Map<string, string>([[preferredPath, "# My private note\n"]]);
const createdPaths: string[] = [];

const mockApp = {
	vault: {
		getAbstractFileByPath(path: string) {
			return files.get(path) ?? folders.get(path) ?? null;
		},
		async createFolder(path: string) {
			const folder = new TFolder(path);
			folders.set(path, folder);
			return folder;
		},
		async read(file: TFile) {
			return contents.get(file.path) ?? "";
		},
		async process(file: TFile, update: (value: string) => string) {
			contents.set(file.path, update(contents.get(file.path) ?? ""));
			return contents.get(file.path) ?? "";
		},
		async create(path: string, content: string) {
			const file = new TFile(path);
			files.set(path, file);
			contents.set(path, content);
			createdPaths.push(path);
			const parentPath = path.includes("/")
				? path.slice(0, path.lastIndexOf("/"))
				: "";
			folders.get(parentPath)?.children.push(file);
			return file;
		},
		async createBinary() {
			throw new Error("Media should be disabled in this test.");
		},
	},
	fileManager: {
		async renameFile(file: TFile, targetPath: string) {
			const previousPath = file.path;
			files.delete(previousPath);
			const content = contents.get(previousPath) ?? "";
			contents.delete(previousPath);
			file.path = targetPath;
			files.set(targetPath, file);
			contents.set(targetPath, content);
		},
	},
} as unknown as App;

const saved = await saveSocialPostToVault(
	mockApp,
	maliciousPost,
	safeSettings,
);
assert.equal(contents.get(preferredPath), "# My private note\n");
assert.equal(
	saved.file.path,
	"Threads/Threads - alice - abc123 - threads-abc123.md",
);
assert.deepEqual(createdPaths, [
	"Threads/Threads - alice - abc123 - threads-abc123.md",
]);

const firstManagedContent = contents.get(saved.file.path);
assert.ok(firstManagedContent?.includes("social-saver:threads:abc123:start"));
maliciousPost.content = "Updated, still safe.";
const updated = await saveSocialPostToVault(
	mockApp,
	maliciousPost,
	safeSettings,
);
assert.equal(updated.file.path, saved.file.path);
assert.ok(contents.get(saved.file.path)?.includes("Updated, still safe"));
assert.equal(createdPaths.length, 1);

safeSettings.noteTitleTemplate = "{{platform}} archive - {{id}}";
const renamed = await saveSocialPostToVault(
	mockApp,
	maliciousPost,
	safeSettings,
);
assert.equal(renamed.file.path, "Threads/Threads archive - abc123.md");
assert.equal(createdPaths.length, 1);

const instagramPost: SocialPost = {
	platform: "instagram",
	id: "reel123",
	url: "https://www.instagram.com/reel/reel123",
	authorName: "Bob",
	authorUsername: "bob",
	content: "First Reel caption",
	media: [],
	timestamp: "2026-07-31T00:00:00.000Z",
};
const youtubePost: SocialPost = {
	platform: "youtube",
	id: "dQw4w9WgXcQ",
	url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
	authorName: "Tech author",
	authorUsername: "Tech author",
	content: "**A tech video**\n\nA description.",
	media: [],
	embedUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
	transcript: "First transcript line.\nSecond transcript line.",
};
const youtubeNote = await generateSocialNoteContent(
	mockApp,
	youtubePost,
	{
		...DEFAULT_SETTINGS,
		includeMedia: false,
	},
);
assert.equal(youtubeNote.title, "YouTube - Tech author - dQw4w9WgXcQ");
assert.ok(
	youtubeNote.content.includes("https://www.youtube.com/embed/dQw4w9WgXcQ"),
);
assert.ok(youtubeNote.content.includes("### Transcript"));
assert.ok(youtubeNote.content.includes("First transcript line"));

const archiveSettings = {
	...safeSettings,
	instagramSaveMode: "single-file" as const,
	instagramTargetFile: "Social/Instagram.md",
};
const defaultInstagramNote = await generateSocialNoteContent(
	mockApp,
	instagramPost,
	{
		...DEFAULT_SETTINGS,
		includeMedia: false,
	},
);
assert.equal(
	defaultInstagramNote.title,
	"Instagram - bob - reel123",
);
const archived = await saveSocialPostToVault(
	mockApp,
	instagramPost,
	archiveSettings,
);
assert.equal(archived.file.path, "Social/Instagram.md");
assert.ok(archived.subpath?.startsWith("#"));
instagramPost.content = "Updated Reel caption";
await saveSocialPostToVault(mockApp, instagramPost, archiveSettings);
const archiveContent = contents.get("Social/Instagram.md") ?? "";
assert.equal(
	archiveContent.match(/social-saver:instagram:reel123:start/g)?.length,
	1,
);
assert.ok(archiveContent.includes("Updated Reel caption"));
assert.ok(!archiveContent.includes("First Reel caption"));

const sampleWithPending = `---
title: test
---

Post content

${pendingTranscriptPlaceholder("instagram", "reel123")}

### Media
![[reel.mp4]]
`;

const replacedContent = replacePendingTranscript(
	sampleWithPending,
	"instagram",
	"reel123",
	"### Transcript\n\n> This is the final transcribed text.",
);
assert.ok(replacedContent.includes("> This is the final transcribed text."));
assert.ok(!replacedContent.includes("Transcribing video audio with Whisper"));
assert.ok(!replacedContent.includes("social-saver-transcript-pending"));
assert.ok(replacedContent.includes("### Media"));

console.log("Content and data-integrity tests passed.");
