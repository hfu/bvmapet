// Rewrite the metadata JSON of a PMTiles v3 archive in place
// (attribution / description / name), leaving the header fields,
// root directory, leaf directories, and tile data byte-identical.
// Only the metadata section and the section offsets after it move.
//
//   node tools/repack-metadata.mjs --in <archive.pmtiles> \
//     --out <archive.pmtiles> \
//     [--attribution <s>] [--description <s>] [--name <s>]
//
// Use this to align the embedded attribution with a delivery
// manifest without re-baking: tile contents do not change, so
// verification of the original bake carries over. The metadata
// must not contain local file paths or other private detail;
// this tool refuses to write metadata that looks like it does.
import { readFileSync, writeFileSync } from "node:fs";

const args = {};
for (let i = 2; i < process.argv.length; i += 2)
	args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
if (!args.in || !args.out) {
	console.error(
		"usage: node tools/repack-metadata.mjs --in <in.pmtiles> --out <out.pmtiles> [--attribution <s>] [--description <s>] [--name <s>]",
	);
	process.exit(1);
}

const buf = readFileSync(args.in);
if (buf.toString("ascii", 0, 7) !== "PMTiles" || buf[7] !== 3) {
	console.error("not a PMTiles v3 archive");
	process.exit(1);
}
const u64 = (o) => Number(buf.readBigUInt64LE(o));
const sections = {
	root: [u64(8), u64(16)],
	metadata: [u64(24), u64(32)],
	leaf: [u64(40), u64(48)],
	tiles: [u64(56), u64(64)],
};

const metadata = JSON.parse(
	buf.subarray(sections.metadata[0], sections.metadata[0] + sections.metadata[1]).toString("utf8"),
);
for (const key of ["attribution", "description", "name"]) {
	if (args[key] !== undefined) metadata[key] = args[key];
}
const metaJson = JSON.stringify(metadata);
if (/(^|["\s])(\/Users\/|\/home\/|~\/|[A-Za-z]:\\)/.test(metaJson)) {
	console.error("metadata appears to contain a local file path; refusing to write");
	process.exit(1);
}
const metaBuf = Buffer.from(metaJson, "utf8");

// Reassemble in the writer's section order: header, root directory,
// metadata, leaf directories, tile data.
const HEADER_LEN = 127;
const rootDir = buf.subarray(sections.root[0], sections.root[0] + sections.root[1]);
const leafDir = buf.subarray(sections.leaf[0], sections.leaf[0] + sections.leaf[1]);
const tileData = buf.subarray(sections.tiles[0], sections.tiles[0] + sections.tiles[1]);

const header = Buffer.from(buf.subarray(0, HEADER_LEN));
const w64 = (pos, v) => header.writeBigUInt64LE(BigInt(v), pos);
const rootOffset = HEADER_LEN;
const metadataOffset = rootOffset + rootDir.length;
const leafOffset = leafDir.length ? metadataOffset + metaBuf.length : 0;
const tilesOffset = metadataOffset + metaBuf.length + leafDir.length;
w64(8, rootOffset);
w64(16, rootDir.length);
w64(24, metadataOffset);
w64(32, metaBuf.length);
w64(40, leafOffset);
w64(48, leafDir.length);
w64(56, tilesOffset);
w64(64, tileData.length);

const out = Buffer.concat([header, rootDir, metaBuf, leafDir, tileData]);
writeFileSync(args.out, out);
console.log(
	`${args.out}: ${out.length} bytes (was ${buf.length}), metadata ${metaBuf.length} bytes (was ${sections.metadata[1]}), tile data ${tileData.length} bytes unchanged`,
);
console.log(`attribution: ${metadata.attribution ?? ""}`);
