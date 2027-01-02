# Follow the Milky Way

[Watch 29 seconds of the July sky](summer.mp4) · [Find the winter stars](../stars/README.md) · [Check the bearings in XEphem](../reference/README.md)

![Aurelia in silhouette against the Milky Way](orbit.webp)

## Try it aboard

Import any of these saves through **Load Game → Import JSON**. They open at 22:00 UTC on 21 July 1936. Set the aurora chance to zero for the clearest comparison if you raised it earlier.

| Save | Where to look |
|---|---|
| [High above Seeburg](cygnus.json) | Look for bright Deneb above the centre. Follow the fork in the dark dust lane along the Northern Cross. Try **B** for the field glasses. |
| [Facing south](south.json) | The bright patches above the terminal run down towards Sagittarius. Follow the band up and left, then around to the northeast to see Cassiopeia. |
| [Starboard windows](starboard.json) | A live crossing at 1×. The dining lights are off. Look through the sloping glass just above the mountains, then turn the lights on or return to the helm with **H**. [Window view](starboard.webp) |

The playable saves retain the ship's actual position, orientation and weather. The reference captures use the Lake Constance observer at 47.65° N, 9.48° E and 1,500 m, with adaptive exposure and the HUD hidden.

## Three shots from the game

- **0–10 s** · From the apron, facing south. The clock moves from 22:00 on 21 July through midnight to 01:00 on 22 July. Watch how the dust lane tilts past the bow.
- **10–20 s** · Back at 22:00. The ship turns from 112° to 4° with UTC held still. The camera holds an absolute bearing of 177°. The capture disables automatic hull centring so you can compare the same stars pixel for pixel.
- **20–29 s** · The exterior camera swings from high in the east towards the north. The clock runs at 1× and the clouds and [aurora](curtain.webp) are visible in front of the band.

These are scripted camera and heading changes in the game renderer. The film is silent, 1600 × 900 at 30 fps. There are no added sky layers or labels in the recording.

## At the same angle

The left column of images already includes the [new point stars](../stars/README.md). The right adds the diffuse light. Both use the normal 69° vertical field of view from the apron. The first three pairs are clear and moonless at 22:00 UTC on 21 July 1936. The last two repeat the south view at the indicated UTC times. The July Moon comparison has nearly the same sidereal time. At twilight the star field has moved.

| 1936 · UTC | Stars alone | Stars and Milky Way |
|---|---|---|
| South · 177° / 32° | ![Before, south](south-before.webp) | ![Star clouds and dark lanes over the Alps](south-after.webp) |
| East · 100° / 54° | ![Before, high east](cygnus-before.webp) | ![Great Rift through Cygnus](cygnus-after.webp) |
| Northeast · 49° / 37° | ![Before, northeast](north-before.webp) | ![Milky Way towards Cassiopeia](north-after.webp) |
| Bright Moon · 4 July, 23:07 | ![Clear Moon view](julyMoon-before.webp) | ![Moonlight washes out the band](julyMoon-after.webp) |
| Twilight · 21 July, 20:06 | ![Dusk before](julyDusk-before.webp) | ![Band hidden at dusk](julyDusk-after.webp) |

Compare the same high eastern view at [midnight](midnight.webp) and [01:00](late.webp). From [33.86° S, 151.21° E at 12:00 UTC](southern.webp), the centre of the Galaxy passes almost overhead. On the [northeast view with an aurora](aurora.webp) the curtains stay tied to the geographic horizon.

Try the winter watch again at 21:00 UTC on 20 January. [A](cassiopeia.webp), [B](sisters.webp), [C](dipper.webp) and [D](orion.webp) show all four patterns with the Milky Way present. Compare [Orion behind cloud](clouds.webp) and the [texture wrap towards the Galactic anticentre](seam.webp). An independent agent identified the four patterns on unlabelled frames in each pass. A human recognition test is still open.

## Source and projection

**ESA/Gaia/DPAC**. The [Gaia archive permits reuse with credit](https://gea.esac.esa.int/archive/documentation/GDR4/Miscellaneous/sec_credit_and_citation_instructions/). Heidelberg University's Astronomisches Rechen-Institut supplies the [catalogue maps](https://gaia.ari.uni-heidelberg.de/help.html#skymapComputation). The two inputs are the DR4 [source density](https://gaia.ari.uni-heidelberg.de/stats/gaiadr4.gaia_source/map_density.fits) and [mean G-band flux](https://gaia.ari.uni-heidelberg.de/stats/gaiadr4.gaia_source/map_phot_g_mean_flux.fits). The [sky credits](../../../public/sky-credits.txt) also ship inside the standalone HTML.

[The preparation script](../../../scripts/milky-way.py) reads Galactic HEALPix cells in NESTED order at NSIDE 1024. It combines source counts with a smoothed estimate of total optical light. Median filtering and local limits suppress isolated bright sources. The higher-resolution counts recover structure where the dust lanes rise above the counting noise. Some catalogue entries lack G photometry. Intensity and tint approximate a dark-adapted view. The result is unsuitable for measuring surface brightness.

The equirectangular grid is 3072 × 1536. Only the central 480 rows, from +28.125° to −28.125° Galactic latitude, need storage. Galactic north is up, longitude increases leftwards and the Galactic centre is in the middle. Both outer rows taper to zero. Linear filtering wraps across the anticentre and clamps at the latitude edges.

[The sky shader](../../../src/sky.js) inverts the same J2000 rotation that places the HYG stars, then applies Astronomy Engine's equatorial-to-Galactic rotation. The existing backdrop supplies pitch and roll. The light sits behind the lunar limb, horizon, high clouds and aurora. Both the desktop game and viewer use the same dome material.

## Reproduce the checks

The game uses the checked-in [188,098-byte strip](../../../assets/milky-way.webp). Python is needed only to rebuild the data. The first run downloads two FITS maps of about 96 MiB each and checks their SHA-256 digests. With Python and the pinned packages cached, the second run needs no network. Rebuilding from the cached maps with CPython 3.13 reproduced the shipped bytes exactly.

```sh
uv run --python 3.13 scripts/milky-way.py /tmp/gaia-cache /tmp/band.webp
uv run --offline --python 3.13 scripts/milky-way.py /tmp/gaia-cache /tmp/band-offline.webp
cmp /tmp/band.webp /tmp/band-offline.webp
cmp /tmp/band.webp assets/milky-way.webp
```

- Run `npm test` for the [XEphem reference directions](../reference/README.md). The largest discrepancy in the matrix used for the Milky Way was 26.29 arcseconds across 20 directions, nine watches and three headings.
- Run `npm run build`, then `npm run test:sky` and `npm run test:stargazing`. [The screen test](../../../scripts/galactic-checks.mjs) measures 41 clear sightlines, including both sides of the wrap. It compares each sample with the same pixel using a black and a white map. At one bright patch the band added 44 levels on an 8-bit scale in darkness, 3 in moonlight and 0 in twilight. It added nothing inside the Moon. The first frame after a stopped clock or observer edit already showed the new sky.
- [The camera test](../../../scripts/sky-views.mjs) found all 19 visible stellar centres within 0.21 drawing-buffer pixels of their predictions across eight views. The largest apparent displacement against the independent Galactic basis was 53.1 arcseconds in the banked Lark. The test also covers a helm turn, glass on the bridge and promenade, orbit, cutaway, cloud cover and the hull blocking both layers.
- `npm run test:browser`, `npm run test:viewer` and `npm run test:aurora` cover regular controls, the lighter viewer, northern lights, attitude changes and playback. The offline checks import all seven lookout saves into both production builds.
- `npm run test:walkthrough` checks the four cutaway pins, 18 arrivals, glazing and six short Lark launch and recovery loops. Resource counts held at 1,133 geometries, 100 textures and 132 shader programs from the second loop through the sixth. A separate Brave run checked Cygnus, the starboard glass and the Pleiades at 7× on the local server and offline.
- For the stills, run `node scripts/stargazing-review.mjs --label=july`. Add `--root=/path/to/f724513` with that earlier checkout and its dependencies to render the stars alone under a different label. To record the movie, run `node scripts/milky-way-film.mjs --label=july --record` and encode the numbered frames in `artifacts/lounge/night-watch/july/summer` at 30 fps. The stills use lossless WebP.

## Frame and download costs

On an M1 Max with Chromium 159 and ANGLE Metal at 1600 × 900, six interleaved runs per edition warmed each view for 60 frames. Three runs used `--only=none --bench=200` and three used `--only=none --bench=300`. This yields 1,500 frames per cell. A one-pixel GPU readback includes rendering work and excludes display wait and media encoding. Values are median / 95th percentile in milliseconds.

| Apron view | Before #367 | Point stars | Both passes | Draw calls in each |
|---|---:|---:|---:|---:|
| High east, July | 1.9 / 3.3 | 1.9 / 2.3 | 2.0 / 4.1 | 22 |
| Northeast, January | 2.4 / 5.2 | 2.4 / 3.7 | 2.5 / 5.4 | 25 |
| Daylight, January | 2.3 / 3.3 | 2.4 / 5.4 | 2.4 / 2.9 | 23 |

Median cost increased by about 0.1 ms. The slow tail varied substantially between runs, including daylight. These are local results with this driver and workload. The dome still draws once. The existing star draw submits 5,070 points at night and disappears in daylight. The map uses 5.625 MiB as RGBA8 without mipmaps.

| Build | Production JS | JS compressed | Standalone HTML |
|---|---:|---:|---:|
| Before #367 · dba163f | 3,028,423 B | 1,459,123 B | 76,088,770 B |
| Stars · f724513 | 3,031,045 B | 1,460,076 B | 76,091,392 B |
| Stars and band | 3,283,262 B | 1,651,330 B | 76,344,842 B |

Node's default gzip per production chunk gives a total increase of 192,207 bytes. The two changes add 256,072 bytes to the standalone game. The strip is inline. The site requests the original panorama, cloud map, lunar map and star catalogue once each. The file build makes no HTTP requests.
