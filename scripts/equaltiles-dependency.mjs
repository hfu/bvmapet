import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const upstream = "https://github.com/yuiseki/maplibre-gl-equaltiles.git";
const revision = "24e2fccb6f0f3487d88d5a7127e3e9b80143a2fb";
const cache = fileURLToPath(new URL("../node_modules/.cache/bvmapet-equaltiles/", import.meta.url));

export function prepareEqualTiles() {
	const checkout = join(cache, revision);
	const entry = join(checkout, "build", "index.js");
	if (existsSync(entry)) return entry;

	mkdirSync(cache, { recursive: true });
	const staging = mkdtempSync(join(cache, "build-"));
	try {
		const run = (program, args) => execFileSync(program, args, { cwd: staging, stdio: "inherit" });
		run("git", ["init", "--quiet"]);
		run("git", ["fetch", "--depth=1", upstream, revision]);
		const fetched = execFileSync("git", ["rev-parse", "FETCH_HEAD"], { cwd: staging, encoding: "utf8" }).trim();
		if (fetched !== revision) throw new Error(`Unexpected EqualTiles revision: ${fetched}`);
		run("git", ["checkout", "--quiet", "--detach", fetched]);
		run("npm", ["ci", "--include=dev", "--no-audit", "--no-fund"]);
		run("npm", ["run", "build"]);

		if (!existsSync(join(staging, "build", "index.js"))) throw new Error("Missing EqualTiles build");
		try {
			renameSync(staging, checkout);
		} catch (error) {
			// Another build may have finished while this one was compiling.
			if (!existsSync(entry)) throw error;
		}
		return entry;
	} finally {
		rmSync(staging, { recursive: true, force: true });
	}
}
