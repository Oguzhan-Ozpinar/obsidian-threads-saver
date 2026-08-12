import { requestUrl } from "obsidian";
import { validateConfiguredEndpoint } from "./transcription";

const MAX_TRANSCRIPT_BYTES = 5 * 1024 * 1024;

export interface YouTubeTranscriptConfig {
	endpoint: string;
	credential: string;
}

export interface YouTubeTranscriptResult {
	text: string;
	language?: string;
	languageCode?: string;
	isGenerated?: boolean;
	source?: "captions" | "whisper";
}

function responseError(response: { status: number; text: string }): string {
	try {
		const payload = JSON.parse(response.text) as {
			detail?: unknown;
			error?: { message?: unknown };
		};
		const detail =
			typeof payload.detail === "string"
				? payload.detail
				: typeof payload.error?.message === "string"
					? payload.error.message
					: "";
		if (detail) return detail;
	} catch {
		// Fall through to the HTTP status below.
	}
	return `YouTube transcript request failed (HTTP ${response.status}).`;
}

export async function fetchYouTubeTranscript(
	config: YouTubeTranscriptConfig,
	videoId: string,
	languages = ["tr", "en"],
): Promise<YouTubeTranscriptResult> {
	const endpoint = validateConfiguredEndpoint(config.endpoint);
	const credential = config.credential.trim();
	if (!credential) {
		throw new Error("YouTube transcript bearer token is not configured.");
	}
	if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
		throw new Error("Invalid YouTube video ID.");
	}

	const response = await requestUrl({
		url: endpoint,
		method: "POST",
		contentType: "application/json",
		headers: {
			Authorization: `Bearer ${credential}`,
			Accept: "application/json",
		},
		body: JSON.stringify({
			video_id: videoId,
			languages: languages.filter((language) => /^[a-z]{2,3}$/i.test(language)),
			allow_asr: true,
		}),
		throw: false,
	});
	if (response.status < 200 || response.status >= 300) {
		throw new Error(responseError(response));
	}
	if (response.arrayBuffer.byteLength > MAX_TRANSCRIPT_BYTES) {
		throw new Error("YouTube transcript exceeds the 5 MiB limit.");
	}
	const payload = response.json as {
		text?: unknown;
		language?: unknown;
		language_code?: unknown;
		is_generated?: unknown;
		source?: unknown;
	};
	if (typeof payload.text !== "string" || !payload.text.trim()) {
		throw new Error("YouTube transcript service returned no text.");
	}
	return {
		text: payload.text.trim(),
		language: typeof payload.language === "string" ? payload.language : undefined,
		languageCode:
			typeof payload.language_code === "string"
				? payload.language_code
				: undefined,
		isGenerated:
			typeof payload.is_generated === "boolean"
				? payload.is_generated
				: undefined,
		source:
			payload.source === "whisper" || payload.source === "captions"
				? payload.source
				: undefined,
	};
}
