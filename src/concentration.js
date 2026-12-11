// The default concentration （濃度） shift: s = -1, the house
// strength — the strength the bundle is served at unless the
// reader asks otherwise. The libre edition's slider ranges
// over s in [-2, 0] （うすい / 標準 / 濃い at the integers).
export const DEFAULT_SHIFT = -1;

// Legacy: the default concentration as a target cell-count
// ratio (1/1.8). Kept for hosts that still pass `concentration`;
// new code should use the shift.
export const DEFAULT_CONCENTRATION = 1 / 1.8;

// Convert a concentration (a target ratio of loaded cell
// counts, 1 = the unshifted rule) to a whole order shift.
// Orders are integers, so the ratio is rounded to the nearest
// order step *away from 1*: asking for thinner always lands on
// a step at or below the target, asking for stronger on a step
// at or above it. One step quarters (or quadruples) cell area;
// the achieved count ratio is gentler than that because of the
// boundary cells in every tile cover.
export function concentrationShift(concentration) {
	if (!(concentration > 0) || !Number.isFinite(concentration))
		throw new Error(`bvmapet: invalid concentration ${concentration}`);
	if (concentration === 1) return 0;
	const steps = Math.log(concentration) / Math.log(4);
	return concentration > 1 ? Math.ceil(steps) : Math.floor(steps);
}

// Latitude correction for the concentration shift.
//
// s is tuned at a reference latitude (Sapporo, where the house
// strength was chosen). A Mercator display magnifies the ground
// by sec φ, so at display zoom Z a screenful covers ground
// ∝ cos φ across, while a HEALPix cell's ground size does not
// depend on latitude at all. Uncorrected, cells therefore look
// bigger on screen — and fewer per screenful, i.e. the
// concentration feels thinner — the further from the equator
// the map centre sits. Adding
//
//   Δ(φ) = log2(cos φ0 / cos φ)
//
// to s (s_eff = s + Δ) keeps the cells' screen size, and so
// the felt concentration, constant across latitudes: Δ is
// about +1.03 at Syowa Station (69°S, so standard s = -1 reads
// one order finer there) and about -0.45 at the equator. The
// host must apply the same s_eff to its style's zoom
// evaluation, or the simultaneous-shift lockstep breaks.
// φ0 matches the sapporo area centre in src/regions.js.
export const CONCENTRATION_REFERENCE_LATITUDE = 43.0686;

export function latitudeCorrection(
	latitude,
	referenceLatitude = CONCENTRATION_REFERENCE_LATITUDE,
) {
	if (!Number.isFinite(latitude))
		throw new Error(`bvmapet: invalid latitude ${latitude}`);
	// Web Mercator ends at ±85.0511°; clamp so cos stays sane
	// for centres reported beyond it.
	const clampLat = (deg) => Math.min(85.0511, Math.max(-85.0511, deg));
	const rad = (deg) => (clampLat(deg) * Math.PI) / 180;
	return Math.log2(Math.cos(rad(referenceLatitude)) / Math.cos(rad(latitude)));
}

const EMPTY_TILE = new Uint8Array(0);
