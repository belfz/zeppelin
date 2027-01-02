# Follow the Milky Way

[Watch 39 seconds of the July sky](summer.mp4) · [Find the winter stars](../stars/README.md) · [Check the bearings in XEphem](../reference/README.md)

![Aurelia in silhouette against the Milky Way](orbit.webp)

## Try it aboard

Import any of these saves through **Load Game → Import JSON**. They open at 22:00 UTC on 21 July 1936. Set the aurora chance to zero for the clearest comparison if you raised it earlier.

| Save | Where to look |
|---|---|
| [The Great Rift at 7×](rift.json) | Press **B** without moving the mouse. Look for two pink clouds on either side of the dark fork in Cygnus. Lower the glasses to see how they fit into the Milky Way. |
| [Scutum at 7×](scutum.json) | Press **B** to see amber starlight behind the dust. Compare the sharp points with the softer light of unresolved stars. |
| [High above Seeburg](cygnus.json) | Look for bright Deneb above the centre. Follow the fork in the dark dust lane along the Northern Cross. Try **B** for the field glasses. |
| [Facing south](south.json) | The bright patches above the terminal run down towards Sagittarius. Follow the band up and left, then around to the northeast to see Cassiopeia. |
| [Starboard windows](starboard.json) | A live crossing at 1×. The dining lights are off. Look through the sloping glass just above the mountains, then turn the lights on or return to the helm with **H**. [Window view](starboard.webp) |

The playable saves retain the ship's actual position, orientation and weather. The reference captures use the Lake Constance observer at 47.65° N, 9.48° E and 1,500 m, with adaptive exposure and the HUD hidden.

## Four shots from the game

- **0–10 s** · Raise the field glasses and pan across the Great Rift. The view moves from 101° to 88° true at an elevation of 67.2°.
- **10–20 s** · From the apron, facing south. The clock moves from 22:00 on 21 July through midnight to 01:00 on 22 July. Watch how the dust lane tilts past the bow.
- **20–30 s** · Back at 22:00. The ship turns from 112° to 4° with UTC held still. The camera holds an absolute bearing of 177°. The capture disables automatic hull centring so you can compare the same stars pixel for pixel.
- **30–39 s** · The exterior camera swings from high in the east towards the north. The clock runs at 1× and the clouds and [aurora](curtain.webp) are visible in front of the band.

These are scripted camera and heading changes in the game renderer. The film is silent, 1600 × 900 at 30 fps. There are no added sky layers or labels in the recording.

## Through the field glasses

Both images in each row use the same bearing, elevation and 7× optics at 22:00 UTC on 21 July 1936. The left shows the [first Milky Way pass](https://github.com/belfz/zeppelin/commit/19095da0ccf9787fb0efcbf32b1bb791a4e903e7). The right adds the colour survey, finer dust structure and fainter catalogue stars.

| Bearing / elevation | Earlier band | Revised band |
|---|---|---|
| Cygnus · 96.95° / 67.23° | ![Initial rift](rift7x-before.webp) | ![Dark rift between two emission regions](rift7x-after.webp) |
| Scutum · 177.38° / 36.06° | ![Initial Scutum region](scutum7x-before.webp) | ![Different star colours and dust lanes towards Scutum](scutum7x-after.webp) |

## With the unaided eye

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

## Light, colour and projection

**ESA/Gaia/DPAC** provides the main star field behind the individual stars. The [Gaia archive permits reuse with credit](https://gea.esac.esa.int/archive/documentation/GDR4/Miscellaneous/sec_credit_and_citation_instructions/). We use three DR4 [catalogue maps from Heidelberg’s Astronomisches Rechen-Institut](https://gaia.ari.uni-heidelberg.de/help.html#skymapComputation). [Counts](https://gaia.ari.uni-heidelberg.de/stats/gaiadr4.gaia_source/map_density.fits) and [mean G-band flux](https://gaia.ari.uni-heidelberg.de/stats/gaiadr4.gaia_source/map_phot_g_mean_flux.fits) estimate the light in each cell. The [mean BP−RP colour index](https://gaia.ari.uni-heidelberg.de/stats/gaiadr4.gaia_source/map_bp_rp.fits) shifts the balance between blue and amber, independently of brightness.

The [Wisconsin H-Alpha Mapper survey](https://lambda.gsfc.nasa.gov/product/foreground/fg_wham_h_alpha_map_info.html) supplies the broad rose highlights. These trace glowing hydrogen, particularly around Cygnus. We use the public WHAM DR1 intensity map distributed by NASA LAMBDA, converted to HEALPix by CADE. The one-degree beam gives much coarser detail than Gaia. The palette is tuned for a dark screen. It exaggerates faint colours that are hard to see by eye. Missing G photometry, different survey depths and the display curve also limit photometric accuracy.

[The preparation script](../../../scripts/milky-way.py) reads Galactic HEALPix cells in NESTED order at NSIDE 1024 for Gaia and 256 for WHAM. It integrates nine subpoints per texel for the detailed counts. Local contrast decides how much of the fine structure survives above counting noise. Filtering suppresses compact peaks, and limiting source counts in two [deeper survey fields](https://gea.esac.esa.int/archive/documentation/GDR4/Data_processing/chap_sifcf/sec_sifcf-intro/) keeps circular boundaries out of the Galactic bulge.

The desktop sky stores the central 960 rows of a 6144 × 3072 equirectangular grid, from +28.125° to −28.125° Galactic latitude. That samples the sky every 3.52 arcminutes along a meridian. The exterior viewer uses a 3072 × 480 reduction. Both maps put north at the top and the Galactic centre in the middle, with longitude increasing leftwards. The edges fade to zero at the latitude limits.

[The sky shader](../../../src/sky.js) uses the same J2000 frame as the point stars and Astronomy Engine’s equatorial-to-Galactic rotation. The existing backdrop supplies pitch and roll. The light sits behind the lunar limb, horizon, high clouds and aurora. Trilinear filtering uses the angular size of a screen pixel to pick the level of detail. That keeps the wrap at the anticentre sharp even though the texture coordinate jumps there.

**HYG v4.1** supplies both point catalogues. The first 5,070 points include stars through magnitude 6. The 7× field glasses gradually reveal 93,979 more through magnitude 9.5. Both use a single point draw. A comparison of all 93,979 packed entries against the CSV found maximum errors of 0.27″ in right ascension and 0.18″ in declination. The viewer omits the extension. The fainter catalogue is a sample and gets less complete at the faint end. Each eight-byte record preserves the main catalogue’s coordinate precision, with magnitude and B−V rounded to hundredths. The two subsets use [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Full credits](../../../public/sky-credits.txt) also ship inside the standalone HTML.

## Reproduce the checks

Python is needed only to rebuild the data. The first run downloads three Gaia maps of about 96 MiB each and one WHAM map of about 3 MiB. The script checks their SHA-256 digests. A fresh download and a build from the offline cache both reproduced the checked-in [desktop](../../../assets/milky-way.webp) and [viewer](../../../assets/milky-way-viewer.webp) files byte for byte with CPython 3.13.

```sh
uv run --python 3.13 scripts/milky-way.py /tmp/gaia-cache /tmp/band.webp --viewer /tmp/viewer.webp
uv run --offline --python 3.13 scripts/milky-way.py /tmp/gaia-cache /tmp/band-offline.webp --viewer /tmp/viewer-offline.webp
cmp /tmp/band.webp /tmp/band-offline.webp
cmp /tmp/viewer.webp /tmp/viewer-offline.webp
cmp /tmp/band.webp assets/milky-way.webp
cmp /tmp/viewer.webp assets/milky-way-viewer.webp
```

For the point catalogues, download [hygdata_v41.csv](https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv) and run `python3 scripts/star-catalog.py /path/to/hygdata_v41.csv` from the project root.

- Run `npm test` for the [XEphem reference directions](../reference/README.md). The largest discrepancy in the matrix used for the Milky Way was 26.29 arcseconds across 20 directions, nine watches and three headings.
- Run `npm run build`, then `npm run test:sky` and `npm run test:stargazing`. [The screen test](../../../scripts/galactic-checks.mjs) measures all three colour channels along 41 clear sightlines, including both sides of the wrap. It compares each sample with the same pixel using a black and a white map. At one bright patch the band added 58 levels on an 8-bit scale in darkness, 4 in moonlight and 0 in twilight. It added nothing inside the Moon. The first frame after a stopped clock or observer edit already showed the new sky.
- At 7× the same test measures local contrast in a 256 × 256 patch of Cygnus with the points hidden. It compares each pixel with the average of its neighbours eight pixels to either side. RMS contrast rose from 0.23 to 1.39 levels. A separate [point test](../../../scripts/starlight-checks.mjs) finds HIP 17900 at magnitude 6.17 in the Pleiades field, within 0.05 pixels of its predicted centre.
- [The camera test](../../../scripts/sky-views.mjs) found all 19 visible stellar centres within about 0.21 drawing-buffer pixels of their predictions across eight views. The largest apparent displacement against the independent Galactic basis was 53.2 arcseconds in the banked Lark. The test also covers a helm turn, glass on the bridge and promenade, orbit, cutaway, cloud cover and the hull blocking both layers.
- `npm run test:browser`, `npm run test:viewer` and `npm run test:aurora` cover regular controls, the lighter viewer, northern lights, attitude changes and playback. The offline checks import all nine lookout saves into both production builds.
- `npm run test:walkthrough` checks the four cutaway pins, 18 arrivals, glazing and six short Lark launch and recovery loops. Resource counts held at 1,133 geometries, 100 textures and 132 shader programs from the second loop through the sixth. A separate Brave run checked the starboard glass, Cygnus and three 7× views on the local server and offline.
- For the stills, run `node scripts/stargazing-review.mjs --label=july`. Add `--root=/path/to/f724513` with that earlier checkout and its dependencies to render the stars alone under a different label. Use `19095da` for the earlier Milky Way. To record the movie, run `node scripts/milky-way-film.mjs --label=july --record` and encode the numbered frames in `artifacts/lounge/night-watch/july/summer` at 30 fps. The stills use lossless WebP.

## Frame and download costs

On an M1 Max with Chromium 159 and ANGLE Metal at 1600 × 900, six interleaved runs per edition warmed each view for 60 frames. `node scripts/stargazing-review.mjs --only=none --bench=300` timed the next 300 frames with a one-pixel GPU readback, excluding display wait and media encoding. The table shows median / 95th percentile in milliseconds across the 1,800 measurements per cell. Both columns use the same test harness. The left column uses `--root` with the original band at `19095da`.

| Apron view | Original band | Revised band | Draw calls in each |
|---|---:|---:|---:|
| High east, July | 4.4 / 6.1 | 4.3 / 6.1 | 22 |
| Northeast, January | 4.9 / 6.9 | 4.9 / 6.8 | 25 |
| Daylight, January | 4.8 / 6.8 | 4.7 / 6.6 | 23 |
| Cygnus at 7× | 4.1 / 5.8 | 4.1 / 6.0 | 19 |

Median changes were within 0.1 ms in this workload. At 7× the 95th percentile increased by 0.2 ms. Absolute times vary with machine load and display settings.

The dome still draws once. The existing star draw submits 5,070 points in a normal night view and 99,049 at 7×. Points outside the field of view skip shading. There is no star draw in daylight. The desktop map uses about 30 MiB as RGBA8 with mipmaps, up from 5.625 MiB. The extra point buffers use about 1.79 MiB. The viewer’s map needs about 7.5 MiB including mipmaps.

| Build | Desktop JS · gzip | Viewer JS · gzip | Standalone HTML |
|---|---:|---:|---:|
| Original band · 19095da | 1,635,942 B | 419,185 B | 76,344,842 B |
| Revised band | 2,628,581 B | 385,461 B | 77,674,156 B |

These totals use Node’s default gzip per production chunk, including shared code in each route. Each route inlines only its own map. The desktop game adds 992,639 compressed bytes and the viewer saves 33,724. The standalone game grows by 1,329,314 bytes. The site requests the original panorama, cloud map, lunar map and main star catalogue once each. The file build makes no HTTP requests.
