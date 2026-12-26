# equat reader

`index.js` is `packages/reader` (with `packages/core`) of [hfu/equat](https://github.com/hfu/equat) at commit `e81e920`,
CC0-1.0, bundled with esbuild. It reads one `.equat` file (an EqualTiles bundle in a single file) by range requests.
`pmtiles` is left out of the bundle and comes from this repository's dependencies (its npm package has no license file, so a copy is in `LICENSE-pmtiles`). Do not edit the file; build it again in a checkout of equat:

```bash
npx esbuild packages/reader/src/index.ts --bundle --format=esm --platform=browser --target=es2022 --alias:@equat/core=./packages/core/src/index.ts --external:pmtiles '--external:node:*' --legal-comments=none --outfile=index.js
```
