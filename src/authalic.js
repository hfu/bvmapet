// Authalic latitude on WGS84, for HEALPix in EqualTiles (z = sin of the
// authalic latitude). Formulas: Snyder, Map Projections (1987), 3-11 and 3-12.
const E2 = 0.00669437999014;
const E = Math.sqrt(E2);
const D2R = Math.PI / 180;

const q = (s) => (1 - E2) * (s / (1 - E2 * s * s) + Math.atanh(E * s) / E);
const QP = q(1);

// Geodetic latitude in degrees -> z.
export function zOfLat(lat) {
	if (lat >= 90) return 1;
	if (lat <= -90) return -1;
	return q(Math.sin(lat * D2R)) / QP;
}

// z -> geodetic latitude in degrees (Newton's method).
export function latOfZ(z) {
	if (z >= 1) return 90;
	if (z <= -1) return -90;
	const target = z * QP;
	let phi = Math.asin(z);
	for (let i = 0; i < 8; i++) {
		const s = Math.sin(phi);
		const w = 1 - E2 * s * s;
		const step = (q(s) - target) / ((2 * (1 - E2) * Math.cos(phi)) / (w * w));
		phi -= step;
		if (Math.abs(step) < 1e-14) break;
	}
	return phi / D2R;
}
