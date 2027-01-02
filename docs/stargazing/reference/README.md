# Finding the 1936 sky

[XEphem 4.3.0](https://github.com/XEphem/XEphem/releases/tag/4.3.0) supplied an independent set of directions for the two Lake Constance watches. The observer is at 47.65° N, 9.48° E, 1,500 m. Azimuth runs clockwise from true north. Altitude is measured from the level horizon, before atmospheric refraction or terrain.

| Target | 21 July, 22:00 UTC · az / alt | 20 January, 21:00 UTC · az / alt |
|---|---:|---:|
| Dubhe · bowl rim | 329.85° / 31.66° | 40.41° / 44.44° |
| Megrez · handle joint | 318.61° / 35.82° | 40.01° / 34.22° |
| Alkaid · handle tip | 300.96° / 43.85° | 35.23° / 19.10° |
| Gamma Cassiopeiae | 38.82° / 38.15° | 314.83° / 48.98° |
| Alnilam · Orion's Belt | 21.24° / −41.63° | 180.40° / 41.11° |
| Alcyone · Pleiades | 39.13° / −8.66° | 232.47° / 57.69° |
| Deneb · Cygnus | 85.48° / 68.68° | 328.65° / 11.19° |
| Moon | 296.84° / −17.93° | 20.78° / −66.69° |

On the July watch, trace the Galactic equator from the south at 192.13° / 12.47° through 145.71° / 62.78° and 74.59° / 64.43° to 38.76° / 42.32° near Cassiopeia. By midnight Deneb is only 2.65° from the zenith. At 01:00 UTC it is high in the west at 260.47° / 79.84°. From 33.86° S, 151.21° E at 12:00 UTC on 21 July, Deneb is only 3.33° up while the Galactic equator at longitude 0° reaches 83.54°.

## What the check measures

Run `node scripts/planetarium-test.mjs` from the repository root. The [test](../../../scripts/planetarium-test.mjs) matches all 29 stars by their J2000 directions in [the game's HYG catalogue](../../../public/stars.json) within 0.001°. It then applies [the game's rotation](../../../src/astronomy.js) with the clock paused at each of nine UTC instants and three headings. This includes the two full-Moon comparisons and two twilight watches. We compare three-dimensional directions because azimuth alone becomes unstable near the zenith.

| Directions | Largest angular separation | Test limit |
|---|---:|---:|
| Seven Dipper, five Cassiopeia, three Belt, nine Pleiades and five Cygnus stars | 47.52″ | 72″ |
| Twelve directions on the Galactic equator | 21.04″ | 36″ |
| Twenty Galactic directions through the sky shader's matrix | 26.29″ | 36″ |
| Topocentric Sun and Moon centres | 2.64″ | 7.2″ |

The [XEphem calculation](https://github.com/XEphem/XEphem/blob/4.3.0/libastro/circum.c) includes stellar proper motion and annual aberration. The game rotates fixed catalogue directions. A small difference is expected. The test covers the sky coordinates, including targets below the horizon. Perceived brightness, the projected Milky Way texture and occlusion through glass need separate rendered checks.

## Source and reproduction

The [generator](../../../scripts/planetarium-reference.py) runs XEphem's [`xedb` command](https://github.com/XEphem/XEphem/tree/4.3.0/GUI/xephem/tools/xedb) with topocentric output, UTC interpreted as UT and pressure set to zero. It reads [XEphem's star file](https://github.com/XEphem/XEphem/blob/4.3.0/GUI/xephem/catalogs/SKY2k65.edb), derived from [SKY2000 v4, Myers et al., NASA Goddard, 2002](https://cdsarc.cds.unistra.fr/viz-bin/ReadMe/V/109?format=html). XEphem's [`gal_eq`](https://github.com/XEphem/XEphem/blob/4.3.0/libastro/eq_gal.c) converts Galactic latitude 0° at 30° longitude intervals to fixed J2000 targets. XEphem is [MIT licensed](https://github.com/XEphem/XEphem/blob/4.3.0/LICENSE) by Elwood Charles Downey. Only numerical reference data are stored here. The game and tests do not load XEphem.

In [xephem.json](xephem.json), each watch lists UTC, latitude, east longitude and height in metres. Star and plane rows start with a name or Galactic longitude followed by J2000 right ascension in hours and declination in degrees. The eight extra band rows use a Galactic longitude and latitude pair for the first field. The remaining pairs give azimuth and altitude in watch order. Sun and Moon rows omit the fixed coordinate pair. XEphem reports horizontal coordinates to the nearest arcsecond.

The [Milky Way check](../band/README.md) starts with each XEphem horizontal direction and applies the actual Galactic matrix sent to the renderer. The additional directions cover both sides of the Galactic equator and straddle the texture seam at longitudes 179.9° and 180.1°. A separate test checks the light received at the screen, including the texture's vertical orientation.

For regeneration on a Unix host with a C compiler, Make and Python 3.10+, build the command before the shared library so it links against the static library. No desktop installation is needed.

```sh
tmp=$(mktemp -d)
curl -fsSL https://codeload.github.com/XEphem/XEphem/tar.gz/refs/tags/4.3.0 -o "$tmp/xephem.tgz"
tar -xzf "$tmp/xephem.tgz" -C "$tmp"
xe="$tmp/XEphem-4.3.0"
make -C "$xe/libastro" CFLAGS='-O2 -fPIC' libastro.a
make -C "$xe/GUI/xephem/tools/xedb" xedb
make -C "$xe/libastro" CFLAGS='-O2 -fPIC' libastro.so
python3 scripts/planetarium-reference.py "$xe" > "$tmp/xephem.json"
cmp "$tmp/xephem.json" docs/stargazing/reference/xephem.json
```
