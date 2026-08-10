const TRANSCRIPT_PLACEHOLDER = /\{\{\s*transcript\s*\}\}/i;
const MEDIA_PLACEHOLDER = /\{\{\s*media\s*\}\}/i;
const REPLY_CHAIN_PLACEHOLDER = /\{\{\s*reply_chain\s*\}\}/i;

export function ensureTranscriptPlaceholder(template: string): string {
	if (TRANSCRIPT_PLACEHOLDER.test(template)) return template;

	if (MEDIA_PLACEHOLDER.test(template)) {
		return template.replace(
			MEDIA_PLACEHOLDER,
			(match) => `${match}\n\n{{transcript}}`,
		);
	}

	if (REPLY_CHAIN_PLACEHOLDER.test(template)) {
		return template.replace(
			REPLY_CHAIN_PLACEHOLDER,
			() => `{{transcript}}\n\n{{reply_chain}}`,
		);
	}

	const separator = template.endsWith("\n") ? "" : "\n";
	return `${template}${separator}\n{{transcript}}\n`;
}
