import globals from "globals";
import obsidianmd from "eslint-plugin-obsidianmd";
import tseslint from "typescript-eslint";

export default tseslint.config(
	{
		ignores: ["main.js", "node_modules/**"],
	},
	...obsidianmd.configs.recommended,
	{
		files: ["src/**/*.ts"],
		languageOptions: {
			globals: {
				...globals.browser,
			},
			parserOptions: {
				project: "./tsconfig.eslint.json",
			},
		},
		rules: {
			"no-console": ["error", { allow: ["error"] }],
			"no-control-regex": "off",
			"obsidianmd/ui/sentence-case": [
				"warn",
				{
					mode: "loose",
					enforceCamelCaseLower: false,
					brands: [
						"Instagram",
						"Threads",
						"Obsidian",
						"OpenAI",
						"Whisper",
						"Meta",
						"Secret Storage",
						"Markdown",
						"Reels",
					],
					acronyms: ["API", "HTTPS", "ID", "MIME", "MP4", "URL", "YAML"],
					ignoreRegex: [
						"^(?:https?://|Social/|attachments/|sk-|sessionid|social-archive|Optional\\. Used only for validated)",
					],
				},
			],
		},
	},
	{
		files: ["src/settings.ts"],
		rules: {
			"@typescript-eslint/no-deprecated": "off",
			"obsidianmd/settings-tab/prefer-setting-definitions": "off",
			"obsidianmd/settings-tab/prefer-update-over-display": "off",
		},
	},
	{
		files: ["tests/**/*.ts"],
		languageOptions: {
			globals: {
				...globals.node,
			},
			parserOptions: {
				project: "./tsconfig.eslint.json",
			},
		},
		rules: {
			"no-console": "off",
			"obsidianmd/no-nodejs-modules": "off",
			"obsidianmd/rule-custom-message": "off",
		},
	},
	{
		files: ["tests/**/*.mjs", "scripts/**/*.mjs", "esbuild.config.mjs"],
		languageOptions: {
			globals: {
				...globals.node,
			},
		},
		rules: {
			"no-console": "off",
			"no-unsanitized/method": "off",
			"obsidianmd/no-nodejs-modules": "off",
			"obsidianmd/rule-custom-message": "off",
		},
	},
);
