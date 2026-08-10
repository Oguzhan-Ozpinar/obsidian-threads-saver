import assert from "node:assert/strict";
import { access, readFile, stat } from "node:fs/promises";

const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
const packageJson = JSON.parse(await readFile("package.json", "utf8"));
const versions = JSON.parse(await readFile("versions.json", "utf8"));
const legacyBratId = "obsidian-threads-saver";

assert.match(manifest.id, /^[a-z][a-z-]*[a-z]$/, "Invalid plugin ID");
assert.ok(
	manifest.id === legacyBratId || !manifest.id.includes("obsidian"),
	"Plugin ID must not contain obsidian",
);
assert.ok(!manifest.id.endsWith("plugin"), "Plugin ID must not end in plugin");
assert.match(manifest.version, /^\d+\.\d+\.\d+$/, "Invalid manifest version");
assert.equal(packageJson.version, manifest.version, "Package and manifest versions differ");
assert.equal(packageJson.name, manifest.id, "Package name and plugin ID differ");
assert.equal(
	versions[manifest.version],
	manifest.minAppVersion,
	"versions.json is missing the current manifest mapping",
);
assert.ok(
	!/[^A-Za-z0-9 ()+-]/.test(manifest.name),
	"Plugin name contains unsupported punctuation",
);

for (const file of ["main.js", "manifest.json", "styles.css"]) {
	await access(file);
	assert.ok((await stat(file)).size > 0, `${file} is empty`);
}

console.log(
	`Release ${manifest.version} is ready: main.js, manifest.json, and styles.css validated.`,
);
