// Split a face archive into base64 text parts for delivery
// through this repository's text-only push path, and update
// every place that must agree about the bundle:
//
//   node tools/split-bundle.mjs --archive <faceN.pmtiles> \
//     --index <index.json> --out <bundle-dir> \
//     [--sw <sw.js>] [--cache-name bvmapet-bundle-v3]
//
// Writes into --out: <archive>.b64-0..N (4,380,000 chars each,
// the size proven against the push path), <archive>.parts.json
// (manifest with byte count and SHA-256), and index.json.
// With --sw, rewrites PARTS / BYTES / SHA256 / CACHE_NAME in
// the service worker. Bump --cache-name on every replacement,
// or returning visitors keep the old archive.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { basename } from "node:path";

const args = {};
for (let i = 2; i < process.argv.length; i += 2)
	args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
if (!args.archive || !args.index || !args.out) {
	console.error(
		"usage: node tools/split-bundle.mjs --archive <faceN.pmtiles> --index <index.json> --out <dir> [--sw <sw.js>] [--cache-name <name>]",
	);
	process.exit(1);
}

const CHUNK = 4380000;
const archiveName = basename(args.archive);
const bytes = readFileSync(args.archive);
const sha256 = createHash("sha256").update(bytes).digest("hex");
const b64 = bytes.toString("base64");
const parts = [];
for (let i = 0; i * CHUNK < b64.length; i++)
	parts.push(b64.slice(i * CHUNK, (i + 1) * CHUNK));

mkdirSync(args.out, { recursive: true });
const partInfos = parts.map((text, i) => {
	const file = `${archiveName}.b64-${i}`;
	writeFileSync(`${args.out}/${file}`, text);
	return { file, chars: text.length };
});
writeFileSync(
	`${args.out}/${archiveName}.parts.json`,
	JSON.stringify(
		{
			archive: archiveName,
			bytes: bytes.length,
			sha256,
			encoding:
				"base64, split into consecutive character chunks; concatenate the parts in order, then base64-decode",
			parts: partInfos,
			note: "The archive is a binary and the repository push path (GitHub connector push_files) carries UTF-8 text only, so the archive is stored as base64 text parts. sw.js reassembles it in the browser and answers Range requests. See README.md.",
		},
		null,
		2,
	) + "\n",
);
writeFileSync(`${args.out}/index.json`, readFileSync(args.index));

if (args.sw) {
	let sw = readFileSync(args.sw, "utf8");
	const replace = (pattern, replacement, what) => {
		if (!pattern.test(sw)) throw new Error(`split-bundle: ${what} not found in ${args.sw}`);
		sw = sw.replace(pattern, replacement);
	};
	replace(
		/const PARTS = \[[^\]]*\];/,
		`const PARTS = [${partInfos.map((p) => `"${p.file}"`).join(", ")}];`,
		"PARTS",
	);
	replace(/const BYTES = \d+;/, `const BYTES = ${bytes.length};`, "BYTES");
	replace(/const SHA256 = "[0-9a-f]+";/, `const SHA256 = "${sha256}";`, "SHA256");
	if (args["cache-name"])
		replace(
			/const CACHE_NAME = "[^"]+";/,
			`const CACHE_NAME = "${args["cache-name"]}";`,
			"CACHE_NAME",
		);
	writeFileSync(args.sw, sw);
}

console.log(
	`${archiveName}: ${bytes.length} bytes, sha256 ${sha256}, ${parts.length} parts -> ${args.out}`,
);
