// HEALPix math, borrowed from the @ortho-earth/core dist build — the
// same files the globe engine itself ships. healpix.js is
// dependency-free; healpixvt.js depends only on it. The package's
// exports map does not expose these two subpaths, so they are
// imported by path.
//
// These two files are the adapter's only HEALPix dependency. If the
// adapter is ever extracted into its own package, they (GPL-3.0,
// ortho-earth authors) are what has to travel with it — or be
// replaced by another NESTED implementation (healpy-compatible:
// lonLatToNest matches healpy.ang2pix(nest=True, lonlat=True)).
export {
	lonLatToNest,
	cellOf,
	hpxBoundary,
	hpxNeighbors,
} from "../../node_modules/@ortho-earth/core/dist/healpix.js";
export { hpxTilePointLonLat } from "../../node_modules/@ortho-earth/core/dist/healpixvt.js";
