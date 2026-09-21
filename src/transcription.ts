import { requestUrl } from "obsidian";
import type { TranscriptionProvider } from "./types";

const OPENAI_TRANSCRIPTION_ENDPOINT =
	"https://api.openai.com/v1/audio/transcriptions";
const OPENAI_TRANSCRIPTION_MODEL = "gpt-4o-mini-transcribe";
const SELF_HOSTED_TRANSCRIPTION_MODEL = "Systran/faster-whisper-base";
const MAX_TRANSCRIPTION_BYTES = 100 * 1024 * 1024;

export interface TranscriptionInput {
	fileName: string;
	data: ArrayBuffer;
}

export interface TranscriptionConfig {
	provider: TranscriptionProvider;
	credential: string;
	selfHostedEndpoint?: string;
}

function concatBytes(parts: Uint8Array[]): ArrayBuffer {
	const total = parts.reduce((length, part) => length + part.byteLength, 0);
	const output = new Uint8Array(total);
	let offset = 0;
	for (const part of parts) {
		output.set(part, offset);
		offset += part.byteLength;
	}
	return output.buffer;
}

function multipartBody(
	file: TranscriptionInput,
	model: string,
	language?: string,
): { body: ArrayBuffer; contentType: string } {
	const boundary = `--------------------------social-saver-${Date.now().toString(16)}`;
	const encoder = new TextEncoder();
	const prefix = [
		`--${boundary}\r\n`,
		'Content-Disposition: form-data; name="model"\r\n\r\n',
		`${model}\r\n`,
		`--${boundary}\r\n`,
		`Content-Disposition: form-data; name="file"; filename="${file.fileName}"\r\n`,
		"Content-Type: video/mp4\r\n\r\n",
	].join("");
	const languagePart = language
		? [
				`\r\n--${boundary}\r\n`,
				'Content-Disposition: form-data; name="language"\r\n\r\n',
				`${language}\r\n`,
			].join("")
		: "";
	const suffix = `\r\n--${boundary}--\r\n`;
	return {
		body: concatBytes([
			encoder.encode(prefix),
			new Uint8Array(file.data),
			encoder.encode(languagePart),
			encoder.encode(suffix),
		]),
		contentType: `multipart/form-data; boundary=${boundary}`,
	};
}

function responseError(response: { status: number; text: string }): string {
	try {
		const payload = JSON.parse(response.text) as {
			error?: { message?: string };
		};
		if (payload.error?.message) return payload.error.message;
	} catch {
		// Fall through to the HTTP status below.
	}
	return `Transcription request failed (HTTP ${response.status}).`;
}

export async function transcribeVideo(
	config: TranscriptionConfig,
	file: TranscriptionInput,
	language?: string,
): Promise<string> {
	const credential = config.credential.trim();
	if (!credential) {
		throw new Error(
			config.provider === "openai"
				? "OpenAI API key is not configured."
				: "Self-hosted transcription token is not configured.",
		);
	}
	if (file.data.byteLength > MAX_TRANSCRIPTION_BYTES) {
		throw new Error("Video exceeds the 100 MiB transcription limit.");
	}
	const endpoint =
		config.provider === "openai"
			? OPENAI_TRANSCRIPTION_ENDPOINT
			: validateConfiguredEndpoint(config.selfHostedEndpoint);
	const request = multipartBody(
		file,
		config.provider === "openai"
			? OPENAI_TRANSCRIPTION_MODEL
			: SELF_HOSTED_TRANSCRIPTION_MODEL,
		language?.trim() || undefined,
	);
	const response = await requestUrl({
		url: endpoint,
		method: "POST",
		contentType: request.contentType,
		headers: {
			Authorization: `Bearer ${credential}`,
			Accept: "application/json",
		},
		body: request.body,
		throw: false,
	});
	if (response.status < 200 || response.status >= 300) {
		throw new Error(responseError(response));
	}
	const payload = response.json as { text?: unknown };
	if (typeof payload.text !== "string" || !payload.text.trim()) {
		throw new Error("Transcription service returned no text.");
	}
	return payload.text.trim();
}

export function validateConfiguredEndpoint(value?: string): string {
	const raw = value?.trim() ?? "";
	if (!raw || /[\r\n]/.test(raw)) {
		throw new Error("Self-hosted transcription endpoint is not configured.");
	}
	try {
		const endpoint = new URL(raw);
		const localHttp =
			endpoint.protocol === "http:" &&
			["localhost", "127.0.0.1"].includes(endpoint.hostname);
		if (endpoint.protocol !== "https:" && !localHttp) {
			throw new Error("Self-hosted endpoint must use HTTPS.");
		}
		return endpoint.toString();
	} catch (error) {
		if (error instanceof Error && error.message.includes("HTTPS")) {
			throw error;
		}
		throw Object.assign(
			new Error("Self-hosted transcription endpoint is invalid."),
			{ cause: error },
		);
	}
}
