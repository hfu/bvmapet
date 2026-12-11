// Region catalog — the site's single source of truth for which
// EqualTiles bundles exist, where they are hosted, what they are
// called, where each region opens, and how its data is attributed.
// Both editions import this module; no region is hard-coded in
// edition code.
//
// Shape: a region is one data product (one or more face archives
// on depot) with one or more named areas — the initial-view
// candidates the switcher offers. A region whose bundle covers
// several separated places (the hokkaido bundle: Sapporo, Soya
// and Etorofu in one archive) is one entry with several
// areas, not several regions. A region spanning several HEALPix
// faces lists several bundles; readers dispatch by face.
//
// Relation to bundle/index.json: that file is the ortho engine's
// catalog contract (createHpxVtSource fetches <base>/index.json,
// then <base>/<file> with a bare filename; sw.js proxies those
// names to depot). It stays as it is. This catalog is the site's
// own; scripts/build.mjs checks the two agree on every bundle's
// face, file name and depot URL, and fails the build if they
// drift. When a bundle is republished under a versioned name
// (see delivery.md), update both.

export const REGIONS = [
	{
		// Hokkaido 北海道： one bundle, three areas (Sapporo, Soya,
		// Etorofu) — the initial version of the region that is to
		// cover all Hokkaido (hokkaido-bundle-plan-2026-12-11.md).
		// It replaced the sapporo region 2026-12-11; the old
		// equaltiles-sapporo-face1.pmtiles stays on depot,
		// unreferenced. Coverage is a union of boxes (recorded in
		// the bundle manifest); empty (sea) cells are not baked,
		// so the styles render absent cells as sea: background =
		// water colour, AdmArea fill = land colour on top.
		id: "hokkaido",
		label: "Hokkaido 北海道",
		shortLabel: "北海道",
		bundles: [
			{
				face: 1,
				file: "equaltiles-hokkaido-face1.pmtiles",
				url: "https://depot.optgeo.org/equaltiles-hokkaido-face1.pmtiles",
				tiles: 48655,
				bytes: 86873668,
			},
		],
		minOrder: 11,
		maxOrder: 14,
		libreMinZoom: 10,
		areas: [
			{
				id: "sapporo",
				label: "Sapporo 札幌",
				shortLabel: "札幌",
				center: [141.3508, 43.0686], // Sapporo station
				libreZoom: 14,
				// Ortho zoom is not libreZoom - 2: at 12 the engine
				// drew no bundle tiles at all (sea backdrop only,
				// measured 2026-12-12 headless); 15 draws fully.
				orthoZoom: 15,
			},
			{
				// Centred on Wakkanai station 稚内駅 (the earlier
				// wide view centred on the sea between Wakkanai,
				// Rishiri and Rebun; Cape Soya and the islands are
				// a pan away).
				id: "soya",
				label: "Soya 宗谷（稚内・利尻・礼文）",
				shortLabel: "宗谷",
				center: [141.677, 45.417], // Wakkanai station
				libreZoom: 14,
				orthoZoom: 16, // 15 still blank here (2026-12-12)
			},
			{
				// Centred on the Shana 紗那 town area.
				id: "etorofu",
				label: "Etorofu 択捉島",
				shortLabel: "択捉",
				center: [147.8767, 45.2261],
				libreZoom: 14,
				orthoZoom: 15,
			},
		],
		attribution:
			'出典：<a href="https://maps.gsi.go.jp/vector/" target="_blank">国土地理院最適化ベクトルタイル</a>を加工した bvmap-koicha（dwg7）を HEALPix セルに再配分',
		// Attribution for the nightsky style's source. Null means
		// keep the style's own published attribution (it describes
		// this region's data and the sprite). A region whose data
		// the style's attribution does not describe overrides it.
		nightskyAttribution: null,
	},
	{
		// Syowa Station （昭和基地）: the official English spelling
		// (National Institute of Polar Research; the station sign)
		// is the Japanese-style romanization "Syowa"; "Showa" is
		// the Hepburn-style spelling also seen in English. The
		// region id and bundle name keep the published "syowa".
		id: "syowa",
		label: "Syowa Station 昭和基地",
		shortLabel: "昭和基地",
		bundles: [
			{
				face: 8,
				file: "equaltiles-syowa-face8.pmtiles",
				url: "https://depot.optgeo.org/equaltiles-syowa-face8.pmtiles",
				tiles: 108,
				bytes: 1626978,
			},
		],
		minOrder: 11,
		maxOrder: 14,
		areas: [
			{
				// Bundle rectangle lon 39.53333–39.60939,
				// lat −69.01945–−68.99861 (syowa.md); the view
				// centres on Syowa Station within it.
				id: "syowa",
				label: "Syowa Station 昭和基地",
				shortLabel: "昭和基地",
				center: [39.575, -69.006],
				libreZoom: 15,
				orthoZoom: 17, // 15/16 blank, 17 draws (2026-12-12)
			},
		],
		attribution:
			'出典：<a href="https://web1.gsi.go.jp/antarctic/01.html" target="_blank">国土地理院 南極地形図ベクトルデータ</a>（1/2,500 東オングル島周辺、1/25,000 昭和基地周辺）を加工し、bvmap スキーマに写像して HEALPix セルに再配分',
		nightskyAttribution:
			'出典：<a href="https://web1.gsi.go.jp/antarctic/01.html" target="_blank">国土地理院 南極地形図ベクトルデータ</a>を加工 · スプライトアイコンは国土地理院最適化ベクトルタイルの原本を改変して使用（dwg7）',
	},
];

export const DEFAULT_REGION_ID = REGIONS[0].id;

export function regionById(id) {
	return REGIONS.find((r) => r.id === id) ?? null;
}

// Resolve ?region= / ?area= against the catalog. These
// parameters are shortcuts that only choose the initial view
// (2026-12-12): once the initial position is decided they are
// removed from the URL (clearRegionFromUrl below), and the
// switcher buttons never write them — the hash carries the
// view state from then on. An area named without its region
// still resolves (?area=syowa), the retired ?region=sapporo
// falls back to the hokkaido region's Sapporo area, and
// unknown values fall back to the default region and its
// first area, so a stale or mistyped link still opens a map.
export function resolveRegion(search) {
	const params = new URLSearchParams(search ?? "");
	const wantedRegion = params.get("region");
	const wantedArea = params.get("area");
	let region = regionById(wantedRegion);
	if (!region && wantedRegion === "sapporo") region = REGIONS[0];
	if (!region && wantedArea)
		region = REGIONS.find((r) => r.areas.some((a) => a.id === wantedArea));
	region ??= REGIONS[0];
	const area =
		region.areas.find((a) => a.id === wantedArea) ??
		(wantedRegion === "sapporo"
			? region.areas.find((a) => a.id === "sapporo")
			: null) ??
		region.areas[0];
	return { region, area };
}

// Remove the ?region= / ?area= shortcut parameters from the
// URL once the initial view is decided (replaceState, so no
// history entry). Everything else — ?style=,
// ?concentration=, and the hash that carries the view — is
// left untouched.
export function clearRegionFromUrl() {
	const url = new URL(location.href);
	if (!url.searchParams.has("region") && !url.searchParams.has("area"))
		return;
	url.searchParams.delete("region");
	url.searchParams.delete("area");
	history.replaceState(null, "", url);
}

// The switcher UI shared by both editions: two segmented
// controls (region, and area when the active region has more
// than one) under a section label, built from the catalog and
// reporting picks through onPick(region, area). Buttons carry
// the short label; the full label is the tooltip. Styling is
// the card's (.segmented in src/card.css). Returns { update }
// to reflect state changed elsewhere (e.g. the initial URL).
export function buildRegionSwitcher(container, { onPick }) {
	container.textContent = "";
	const section = document.createElement("div");
	section.className = "card-section";
	const label = document.createElement("div");
	label.className = "card-label";
	label.textContent = "地域 Region";
	const regionRow = document.createElement("div");
	regionRow.className = "segmented";
	regionRow.setAttribute("role", "group");
	regionRow.setAttribute("aria-label", "Region");
	const areaRow = document.createElement("div");
	areaRow.className = "segmented";
	areaRow.setAttribute("role", "group");
	areaRow.setAttribute("aria-label", "Area");
	section.append(label, regionRow, areaRow);
	container.append(section);

	let active = null; // { region, area }

	function segment(row, item, isOn, onClick) {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.textContent = item.shortLabel ?? item.label;
		btn.title = item.label;
		btn.classList.toggle("on", isOn);
		btn.setAttribute("aria-pressed", String(isOn));
		btn.addEventListener("click", onClick);
		row.append(btn);
	}

	function render() {
		regionRow.textContent = "";
		for (const region of REGIONS)
			segment(regionRow, region, region.id === active?.region.id, () => {
				if (region.id !== active?.region.id)
					onPick(region, region.areas[0]);
			});
		areaRow.textContent = "";
		const areas = active?.region.areas ?? [];
		areaRow.style.display = areas.length > 1 ? "" : "none";
		if (areas.length > 1)
			for (const area of areas)
				segment(areaRow, area, area.id === active?.area.id, () => {
					if (area.id !== active?.area.id) onPick(active.region, area);
				});
	}

	return {
		update(region, area) {
			active = { region, area };
			render();
		},
	};
}
