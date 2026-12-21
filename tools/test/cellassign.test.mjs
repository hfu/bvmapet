import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { nestOf, hpxTilePointLonLat } from "../../src/hpx-source/healpix.js";
import { assignToCells } from "../cellassign.mjs";

const ORDER = 15;
const EXTENT = 4096;
const IX = 17427;
const IY = 26953;

function area(ring) {
	return ring.reduce((sum, [x, y], i) => {
		const [nx, ny] = ring[(i + 1) % ring.length];
		return sum + x * ny - y * nx;
	}, 0);
}

function inCell(tiles, ix, iy) {
	return tiles.find(({ npix }) => npix === nestOf(ORDER, 0, ix, iy)).parts;
}

test("Snelli Pond: clip the ETAK road area without retracing a cell edge", () => {
	const fixture = JSON.parse(readFileSync(new URL("./fixtures/snelli-road.json", import.meta.url)));
	const coords = fixture.coordinates.map((ring, index) => {
		const open = ring.slice(0, -1);
		return (area(open) > 0) === (index === 0) ? open : open.reverse();
	});
	const tiles = assignToCells({ type: "polygon", coords }, ORDER);
	for (const ring of inCell(tiles, IX, IY)) {
		const edgeIntervals = [];
		for (let i = 0; i < ring.length; i++) {
			const [x, y] = ring[i];
			const [nx, ny] = ring[(i + 1) % ring.length];
			if (x === EXTENT && nx === EXTENT) edgeIntervals.push([Math.min(y, ny), Math.max(y, ny)]);
		}
		edgeIntervals.sort(([a], [b]) => a - b);
		for (let i = 1; i < edgeIntervals.length; i++) {
			assert.ok(edgeIntervals[i - 1][1] <= edgeIntervals[i][0], "overlapping edges on the pond");
		}
	}
	for (const [ix, iy, shells] of [[IX, IY, 1], [IX + 1, IY, 3], [IX + 1, IY + 1, 2]]) {
		assert.equal(inCell(tiles, ix, iy).filter((ring) => area(ring) > 0).length, shells);
	}
});

test("a hole that crosses a cell boundary becomes a cutout, and an enclosed hole stays a hole", () => {
	const npix = nestOf(ORDER, 0, IX, IY);
	const coords = [
		[[500, 500], [4600, 500], [4600, 3600], [500, 3600]],
		[[3000, 1400], [3000, 2500], [4500, 2500], [4500, 1400]],
		[[1100, 1000], [1100, 1400], [1500, 1400], [1500, 1000]],
	].map((ring) => ring.map(([x, y]) => hpxTilePointLonLat(ORDER, npix, x, y, EXTENT)));
	const rings = inCell(assignToCells({ type: "polygon", coords }, ORDER), IX, IY);
	assert.deepEqual(rings.map((ring) => Math.sign(area(ring))), [1, -1]);
	assert.ok(rings[0].some(([x, y]) => x === 3000 && y === 1400), "cutout is part of the shell");
	assert.ok(rings[1].every(([x]) => x < EXTENT), "hole is inside the cell");
});

test("a gap that snaps closed on a cell edge leaves two separate shells", () => {
	const npix = nestOf(ORDER, 0, IX, IY);
	const ring = [[-500, 500], [3600, 500], [3600, 1500], [0.25, 1800], [3600, 2100], [3600, 3500], [-500, 3500]];
	for (const rotate of [false, true]) {
		const coords = ring.map(([x, y]) => {
			const [u, v] = rotate ? [EXTENT - y, x] : [x, y];
			return hpxTilePointLonLat(ORDER, npix, u, v, EXTENT);
		});
		const rings = inCell(assignToCells({ type: "polygon", coords: [coords] }, ORDER), IX, IY);
		assert.deepEqual(rings.map((part) => Math.sign(area(part))), [1, 1]);
	}
});

test("whole polygon: one tile, not cut, reaches past the cell edge", () => {
	// A square over the edge between cell (IX, IY) and cell (IX + 1, IY).
	const at = (x, y) => hpxTilePointLonLat(ORDER, nestOf(ORDER, 0, IX, IY), x, y);
	const ring = [at(3700, 1000), at(4200, 1000), at(4200, 1400), at(3700, 1400)];
	const coords = [area(ring) > 0 ? ring : [...ring].reverse()];
	const cut = assignToCells({ type: "polygon", coords }, ORDER);
	assert.equal(cut.length, 2, "the default still cuts at the edge");
	const whole = assignToCells({ type: "polygon", coords }, ORDER, EXTENT, { whole: "vertex-mean" });
	assert.equal(whole.length, 1);
	const [{ parts }] = whole;
	assert.equal(parts.length, 1);
	assert.ok(area(parts[0]) > 0, "shell is positive");
	assert.ok(parts[0].some(([x]) => x > EXTENT), "reaches past the right edge");
	const cutArea = cut.reduce((s, t) => s + t.parts.reduce((a, p) => a + area(p), 0), 0);
	assert.ok(Math.abs(area(parts[0]) - cutArea) / cutArea < 0.01, "same area as the pieces together");
});

test("whole polygon: the cell is the one that holds the representative point", () => {
	const at = (x, y) => hpxTilePointLonLat(ORDER, nestOf(ORDER, 0, IX, IY), x, y);
	// The centroid is in the right-hand cell; the left part reaches into the left cell.
	const ring = [at(3000, 1000), at(4096 + 1500, 1000), at(4096 + 1500, 1400), at(3000, 1400)];
	const coords = [area(ring) > 0 ? ring : [...ring].reverse()];
	const [tile] = assignToCells({ type: "polygon", coords }, ORDER, EXTENT, { whole: "centroid" });
	assert.equal(tile.npix, nestOf(ORDER, 0, IX + 1, IY));
	assert.ok(tile.parts[0].some(([x]) => x < 0), "reaches past the left edge");
});
