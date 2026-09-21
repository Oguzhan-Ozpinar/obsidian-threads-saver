import { Editor, Notice, Plugin, TFile } from "obsidian";
import {
	quoteMarkdown,
	replacePendingTranscript,
	saveSocialPostToVault,
} from "./downloader";
import {
	migrateStoredSettings,
	type LegacyStoredSettings,
} from "./migrations";
import { parseSocialPost } from "./parser";
import {
	escapeMarkdownText,
	escapeMarkdownUrl,
	extractAllSocialUrls,
	extractSocialUrlMatches,
	parseSupportedSocialUrl,
} from "./security";
import { InstagramThreadsSaverSettingTab } from "./settings";
import {
	transcribeVideo,
	type TranscriptionConfig,
} from "./transcription";
import { fetchYouTubeTranscript } from "./youtube";
import {
	DEFAULT_SETTINGS,
	type PendingTranscription,
	type PluginSettings,
	type SavedPostResult,
	type SocialPost,
} from "./types";

interface ProcessAndSaveOptions {
	openFile?: boolean;
	showNotices?: boolean;
}

const SESSION_SECRET_ID = "social-saver-sessionid";
const OPENAI_TRANSCRIPTION_SECRET_ID = "social-saver-openai-api-key";
const SELF_HOSTED_TRANSCRIPTION_SECRET_ID = "social-saver-self-hosted-token";

function escapeRegExp(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

function inlinePostMarkdown(
	platform: "threads" | "instagram" | "youtube",
	authorUsername: string,
	content: string,
	url: string,
): string {
	const label =
		platform === "threads"
			? "Threads"
			: platform === "instagram"
				? "Instagram"
				: "YouTube";
	const quoted = content
		.split(/\r?\n/)
		.map((line) => `> ${escapeMarkdownText(line)}`)
		.join("\n");
	return `> **@${escapeMarkdownText(authorUsername)}** · ${label}\n${quoted}\n> [Original post](${escapeMarkdownUrl(url)})\n`;
}

export default class SocialSaverPlugin extends Plugin {
	settings: PluginSettings = { ...DEFAULT_SETTINGS };
	private focusListener: (() => void) | null = null;
	private lastProcessedClipboardUrl = "";

	async onload(): Promise<void> {
		await this.loadSettings();

		this.addRibbonIcon(
			"archive",
			"Save Instagram, Threads, or YouTube link from clipboard",
			() => {
				void this.handleSaveFromClipboard();
			},
		);

		this.addCommand({
			id: "social-save-from-clipboard",
			name: "Save Instagram, Threads, or YouTube link from clipboard",
			callback: () => this.handleSaveFromClipboard(),
		});
		this.addCommand({
			id: "social-insert-at-cursor",
			name: "Insert Instagram, Threads, or YouTube link at cursor",
			editorCallback: (editor: Editor) => this.handleInsertAtCursor(editor),
		});
		this.addCommand({
			id: "social-convert-links-in-active-note",
			name: "Process all Instagram, Threads, and YouTube links in active note",
			callback: () => this.handleConvertActiveNoteLinks(),
		});

		this.registerEvent(
			this.app.workspace.on("editor-menu", (menu, editor) => {
				const selection = editor.getSelection();
				const lineNumber = editor.getCursor().line;
				const source = selection || editor.getLine(lineNumber);
				const match = extractSocialUrlMatches(source)[0];
				if (!match) return;

				menu.addItem((item) => {
					item
						.setTitle("Convert social post link")
						.setIcon("archive")
						.onClick(() =>
							this.processAndReplaceLinkInEditor(
								editor,
								match.raw,
								match.canonicalUrl,
								Boolean(selection),
								lineNumber,
							),
						);
				});
			}),
		);

		const protocolHandler = async (params: Record<string, string>) => {
			const parsed = params.url
				? parseSupportedSocialUrl(params.url)
				: null;
			if (!parsed) {
				new Notice("Deep link contains an unsupported or unsafe URL.");
				return;
			}
			await this.processAndSaveUrl(parsed.canonicalUrl);
		};
		this.registerObsidianProtocolHandler("social-saver", protocolHandler);
		this.registerObsidianProtocolHandler("threads-saver", protocolHandler);

		this.focusListener = () => {
			if (!this.settings.clipboardAutoDetect) return;
			void this.checkClipboardOnFocus();
		};
		window.addEventListener("focus", this.focusListener);
		this.addSettingTab(new InstagramThreadsSaverSettingTab(this.app, this));
	}

	onunload(): void {
		if (this.focusListener) {
			window.removeEventListener("focus", this.focusListener);
			this.focusListener = null;
		}
	}

	async loadSettings(): Promise<void> {
		const stored = ((await this.loadData()) ?? {}) as LegacyStoredSettings;
		const migration = migrateStoredSettings(stored);
		this.settings = migration.settings;

		if (stored.sessionCookie && !this.getSessionCookie()) {
			this.setSessionCookie(stored.sessionCookie);
			migration.migrated = true;
		}
		if (stored.sessionCookie || migration.migrated) {
			await this.saveSettings();
		}
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	getSessionCookie(): string {
		return this.app.secretStorage.getSecret(SESSION_SECRET_ID) ?? "";
	}

	setSessionCookie(value: string): void {
		this.app.secretStorage.setSecret(SESSION_SECRET_ID, value.trim());
	}

	getOpenAiApiKey(): string {
		return (
			this.app.secretStorage.getSecret(OPENAI_TRANSCRIPTION_SECRET_ID) ?? ""
		);
	}

	setOpenAiApiKey(value: string): void {
		this.app.secretStorage.setSecret(
			OPENAI_TRANSCRIPTION_SECRET_ID,
			value.trim(),
		);
	}

	getSelfHostedTranscriptionToken(): string {
		return (
			this.app.secretStorage.getSecret(SELF_HOSTED_TRANSCRIPTION_SECRET_ID) ??
			""
		);
	}

	setSelfHostedTranscriptionToken(value: string): void {
		this.app.secretStorage.setSecret(
			SELF_HOSTED_TRANSCRIPTION_SECRET_ID,
			value.trim(),
		);
	}

	getTranscriptionConfig(): TranscriptionConfig {
		return {
			provider: this.settings.transcriptionProvider,
			credential:
				this.settings.transcriptionProvider === "openai"
					? this.getOpenAiApiKey()
					: this.getSelfHostedTranscriptionToken(),
			selfHostedEndpoint: this.settings.selfHostedTranscriptionEndpoint,
		};
	}

	getYouTubeTranscriptEndpoint(): string {
		const explicit = this.settings.youtubeTranscriptEndpoint.trim();
		if (explicit) return explicit;
		const audioEndpoint = this.settings.selfHostedTranscriptionEndpoint
			.trim()
			.replace(/\/+$/, "");
		if (audioEndpoint.endsWith("/v1/audio/transcriptions")) {
			return `${audioEndpoint.slice(0, -"/v1/audio/transcriptions".length)}/v1/youtube/transcriptions`;
		}
		return "";
	}

	private async checkClipboardOnFocus(): Promise<void> {
		try {
			const text = await navigator.clipboard.readText();
			const url = extractAllSocialUrls(text)[0];
			if (url && url !== this.lastProcessedClipboardUrl) {
				this.showClipboardNotice(url);
			}
		} catch {
			// Clipboard access may be unavailable until the user grants permission.
		}
	}

	async handleSaveFromClipboard(): Promise<void> {
		try {
			const text = await navigator.clipboard.readText();
			const url = extractAllSocialUrls(text)[0];
			if (!url) {
				new Notice(
					"Clipboard does not contain a supported Instagram, Threads, or YouTube URL.",
				);
				return;
			}
			await this.processAndSaveUrl(url);
		} catch {
			new Notice("Could not read the clipboard. Check Obsidian permissions.");
		}
	}

	async handleConvertActiveNoteLinks(): Promise<void> {
		const activeFile = this.app.workspace.getActiveFile();
		if (!activeFile) {
			new Notice("No active note is open.");
			return;
		}

		const initialContent = await this.app.vault.read(activeFile);
		const matches = extractSocialUrlMatches(initialContent);
		const urls = [...new Set(matches.map((match) => match.canonicalUrl))];
		if (urls.length === 0) {
			new Notice("No supported Instagram, Threads, or YouTube URLs found.");
			return;
		}

		const progress = new Notice(`Processing social links: 0/${urls.length}`, 0);
		const saved = new Map<string, SavedPostResult>();
		const failed: string[] = [];
		try {
			for (let index = 0; index < urls.length; index += 1) {
				progress.setMessage(
					`Processing social links: ${index + 1}/${urls.length}`,
				);
				const result = await this.processAndSaveUrl(urls[index], {
					openFile: false,
					showNotices: false,
				});
				if (result) saved.set(urls[index], result);
				else failed.push(urls[index]);
			}

			if (saved.size > 0) {
				await this.app.vault.process(activeFile, (latest) => {
					let updated = latest;
					for (const match of extractSocialUrlMatches(latest)) {
						const result = saved.get(match.canonicalUrl);
						if (!result) continue;
						const noteLink = this.app.fileManager.generateMarkdownLink(
							result.file,
							activeFile.path,
							result.subpath,
						);
						const markdownLink = new RegExp(
							`\\[([^\\]\\n]+)\\]\\(${escapeRegExp(match.raw)}\\)`,
							"g",
						);
						updated = updated.replace(markdownLink, (_full, alias: string) =>
							this.app.fileManager.generateMarkdownLink(
								result.file,
								activeFile.path,
								result.subpath,
								alias,
							),
						);
						updated = updated.split(`<${match.raw}>`).join(noteLink);
						updated = updated.split(match.raw).join(noteLink);
					}
					return updated;
				});
			}
		} finally {
			progress.hide();
		}

		new Notice(
			failed.length === 0
				? `Processed ${saved.size} social link(s).`
				: `Processed ${saved.size}; ${failed.length} failed and remained unchanged.`,
			8000,
		);
	}

	async handleInsertAtCursor(editor: Editor): Promise<void> {
		try {
			const text = await navigator.clipboard.readText();
			const url = extractAllSocialUrls(text)[0];
			if (!url) {
				new Notice(
					"Clipboard does not contain a supported Instagram, Threads, or YouTube URL.",
				);
				return;
			}
			const post = await parseSocialPost(
				url,
				this.getSessionCookie(),
				this.settings.customUserAgent,
				{ fetchVideos: false },
			);
			editor.replaceSelection(
				inlinePostMarkdown(
					post.platform,
					post.authorUsername,
					post.content,
					post.url,
				),
			);
			new Notice("Social post inserted.");
		} catch (error) {
			new Notice(`Could not insert post: ${errorMessage(error)}`);
		}
	}

	async processAndReplaceLinkInEditor(
		editor: Editor,
		rawUrl: string,
		canonicalUrl: string,
		hasSelection: boolean,
		lineNumber: number,
	): Promise<void> {
		try {
			const post = await parseSocialPost(
				canonicalUrl,
				this.getSessionCookie(),
				this.settings.customUserAgent,
				{ fetchVideos: false },
			);
			const markdown = inlinePostMarkdown(
				post.platform,
				post.authorUsername,
				post.content,
				post.url,
			);
			if (hasSelection) {
				editor.replaceSelection(markdown);
			} else {
				const line = editor.getLine(lineNumber);
				const start = line.indexOf(rawUrl);
				if (start < 0) throw new Error("The link moved before it was replaced.");
				editor.replaceRange(
					markdown.trimEnd(),
					{ line: lineNumber, ch: start },
					{ line: lineNumber, ch: start + rawUrl.length },
				);
			}
			new Notice("Social post link converted.");
		} catch (error) {
			new Notice(`Could not convert link: ${errorMessage(error)}`);
		}
	}

	async processAndSaveUrl(
		url: string,
		options: ProcessAndSaveOptions = {},
	): Promise<SavedPostResult | null> {
		const { openFile = true, showNotices = true } = options;
		const parsed = parseSupportedSocialUrl(url);
		if (!parsed) {
			if (showNotices) new Notice("Unsupported or unsafe social URL.");
			return null;
		}
		if (showNotices) {
			new Notice(
				`Fetching ${parsed.platform === "threads" ? "Threads" : parsed.platform === "instagram" ? "Instagram" : "YouTube"}…`,
			);
		}

		try {
			const post = await parseSocialPost(
				parsed.canonicalUrl,
				this.getSessionCookie(),
				this.settings.customUserAgent,
				{
					fetchVideos:
						(this.settings.includeMedia && this.settings.downloadVideos) ||
						this.settings.transcribeVideos,
				},
			);
			if (parsed.platform === "youtube" && this.settings.transcribeYouTubeVideos) {
				const endpoint = this.getYouTubeTranscriptEndpoint();
				if (!endpoint) {
					throw new Error(
						"YouTube transcription is enabled, but no YouTube transcript endpoint is configured.",
					);
				}
				const transcript = await fetchYouTubeTranscript(
					{
						endpoint,
						credential: this.getSelfHostedTranscriptionToken(),
					},
					post.id,
				);
				post.transcript = transcript.text;
			}
			const result = await saveSocialPostToVault(
				this.app,
				post,
				this.settings,
				this.getTranscriptionConfig(),
			);
			this.lastProcessedClipboardUrl = parsed.canonicalUrl;
			if (openFile) {
				await this.app.workspace.getLeaf(false).openFile(result.file);
			}
			const platformLabel =
				post.platform === "threads"
					? "Threads"
					: post.platform === "instagram"
						? "Instagram"
						: "YouTube";
			if (showNotices) {
				if (
					result.pendingTranscriptions &&
					result.pendingTranscriptions.length > 0
				) {
					new Notice(
						`Saved ${platformLabel} note. Transcribing video in background...`,
						5000,
					);
				} else {
					new Notice(`Saved ${platformLabel} note.`);
				}
			}
			if (
				result.pendingTranscriptions &&
				result.pendingTranscriptions.length > 0
			) {
				void this.transcribePendingInBackground(
					post,
					result.file,
					result.pendingTranscriptions,
					this.getTranscriptionConfig(),
				);
			}
			return result;
		} catch (error) {
			console.error("Instagram and Threads Saver could not process the URL:", error);
			if (showNotices) {
				new Notice(`Could not save post: ${errorMessage(error)}`, 8000);
			}
			return null;
		}
	}

	private async transcribePendingInBackground(
		post: SocialPost,
		file: TFile,
		tasks: PendingTranscription[],
		transcriptionConfig: TranscriptionConfig,
	): Promise<void> {
		const platformLabel =
			post.platform === "threads"
				? "Threads"
				: post.platform === "instagram"
					? "Instagram"
					: "YouTube";
		try {
			const transcriptParts: string[] = [];
			for (const task of tasks) {
				const text = await transcribeVideo(transcriptionConfig, {
					fileName: task.fileName,
					data: task.binary,
				});
				if (text.trim()) {
					transcriptParts.push(
						tasks.length > 1
							? `#### Video ${task.videoIndex}\n\n${quoteMarkdown(text)}`
							: quoteMarkdown(text),
					);
				}
			}

			const finalTranscript =
				transcriptParts.length > 0
					? `### Transcript\n\n${transcriptParts.join("\n\n")}`
					: `### Transcript\n\n> *No speech detected in video.*`;

			await this.app.vault.process(file, (content) =>
				replacePendingTranscript(
					content,
					post.platform,
					post.id,
					finalTranscript,
				),
			);

			new Notice(
				`Transcription complete! Added to ${platformLabel} note (${post.id}).`,
				6000,
			);
		} catch (error) {
			console.error("Transcription error in background:", error);
			const errMessage = errorMessage(error);
			const failedTranscript = `### Transcript\n\n> ⚠️ *Transcription failed: ${escapeMarkdownText(errMessage)}*`;

			await this.app.vault
				.process(file, (content) =>
					replacePendingTranscript(
						content,
						post.platform,
						post.id,
						failedTranscript,
					),
				)
				.catch((err) => {
					console.error("Failed to update note with transcription error:", err);
				});

			new Notice(
				`Transcription failed for ${platformLabel} note (${post.id}): ${errMessage}`,
				8000,
			);
		}
	}

	private showClipboardNotice(url: string): void {
		const parsed = parseSupportedSocialUrl(url);
		if (!parsed) return;
		const platform =
			parsed.platform === "threads"
				? "Threads"
				: parsed.platform === "instagram"
					? "Instagram"
					: "YouTube";
		const notice = new Notice("", 8000);
		const container = notice.messageEl.createDiv({
			cls: "threads-notice-container",
		});
		container
			.createDiv({ cls: "threads-notice-title" })
			.setText(`${platform} link detected in clipboard`);
		const actions = container.createDiv({ cls: "threads-notice-actions" });
		const save = actions.createEl("button", {
			text: "Save to vault",
			cls: "threads-btn-primary",
		});
		const ignore = actions.createEl("button", {
			text: "Ignore",
			cls: "threads-btn-secondary",
		});
		save.addEventListener("click", () => {
			notice.hide();
			void this.processAndSaveUrl(parsed.canonicalUrl);
		});
		ignore.addEventListener("click", () => {
			this.lastProcessedClipboardUrl = parsed.canonicalUrl;
			notice.hide();
		});
	}
}
