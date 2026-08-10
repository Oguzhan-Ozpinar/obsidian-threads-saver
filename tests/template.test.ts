import assert from "node:assert/strict";
import { ensureTranscriptPlaceholder } from "../src/template";

const withMedia = "{{content}}\n\n{{media}}\n\n{{reply_chain}}";
assert.equal(
	ensureTranscriptPlaceholder(withMedia),
	"{{content}}\n\n{{media}}\n\n{{transcript}}\n\n{{reply_chain}}",
);

const withTranscript = "{{media}}\n\n{{transcript}}";
assert.equal(ensureTranscriptPlaceholder(withTranscript), withTranscript);

const withoutMedia = "{{content}}";
assert.equal(
	ensureTranscriptPlaceholder(withoutMedia),
	"{{content}}\n\n{{transcript}}\n",
);

console.log("Template placeholder tests passed.");
