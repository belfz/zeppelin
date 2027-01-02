# The sky at the ship

The viewer bundles [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy/tree/master/source/js) by Don Cross under the [MIT license](../public/astronomy-license.txt). No runtime service or device location is needed. The voyage editor accepts 1700–2200. The reference checks below span 1936 to 2026.

[skyAt](../src/astronomy.js) takes UTC milliseconds, geodetic latitude and east longitude in degrees, height in metres and true heading. It uses the library’s UT time model with the supplied UTC as UT, without a separate Earth rotation correction. Equator with coordinates of date and aberration enabled includes observer parallax. Horizon supplies geometric altitude and azimuth clockwise from true north. The apparent centre includes the library’s normal atmospheric refraction model. Height changes the observer position. Refraction assumes a standard atmosphere and a level astronomical horizon. Local pressure, horizon dip, terrain and upper-limb contact times are outside this model.

The lunar phase is the geocentric ecliptic longitude difference from the Sun, increasing from 0° at new Moon through 180° at full. The distinct phase angle is the Sun–Moon–Earth angle. The illuminated fraction uses that angle. The projected solar direction on the Moon’s tangent plane sets the bright limb clockwise from local up toward increasing azimuth. Heading only rotates the resulting directions into the ship’s frame. Each camera shares the same sample. Observer edits invalidate it immediately. With a fixed observer, the clock normally updates it once per simulated second. Near solar contact or during a lunar eclipse the sampler follows every change in simulated time. Pausing reuses that sample.

The [5,070 catalogue stars](stargazing/stars/README.md) and [Milky Way](stargazing/band/README.md) share one J2000 rotation. The points rotate into the ship's frame. For the diffuse light, each viewing ray follows that rotation in reverse before it is converted to Galactic coordinates. The [independent XEphem comparison](stargazing/reference/README.md) covers both transformations across nine dates and observer settings.

## Offline reference checks

Run `npm test`. The [test data](../scripts/astronomy-test.mjs) use zero time offset and sea level. These US Naval Observatory tables are the reference, with UTC dates and positions included in the links.

- Lake Constance, 1 June 1936 · [Sun](https://aa.usno.navy.mil/calculated/altaz?body=10&date=1936-06-01&intv_mag=1&lat=47.65&lon=9.48&tz=0&tz_sign=1) and [Moon](https://aa.usno.navy.mil/calculated/altaz?body=11&date=1936-06-01&intv_mag=60&lat=47.65&lon=9.48&tz=0&tz_sign=1).
- Sydney, 24 June 1936 · [Sun](https://aa.usno.navy.mil/calculated/altaz?body=10&date=1936-06-24&intv_mag=120&lat=-33.87&lon=151.21&tz=0&tz_sign=1) and [daytime Moon](https://aa.usno.navy.mil/calculated/altaz?body=11&date=1936-06-24&intv_mag=120&lat=-33.87&lon=151.21&tz=0&tz_sign=1).
- Tromsø, 2026 · [June](https://aa.usno.navy.mil/calculated/altaz?body=10&date=2026-06-21&intv_mag=120&lat=69.65&lon=18.96&tz=0&tz_sign=1) and [December](https://aa.usno.navy.mil/calculated/altaz?body=10&date=2026-12-21&intv_mag=120&lat=69.65&lon=18.96&tz=0&tz_sign=1) solstices.
- June 1936 · [Four primary phases](https://aa.usno.navy.mil/calculated/moon/phases?year=1936) and [midnight illuminated fractions](https://aa.usno.navy.mil/calculated/moon/fraction?year=1936&task=00&tz=0&tz_sign=1&tz_label=false).

The maximum separation in seven samples above 5° was 0.051° against a 0.5° target. The five fractions differed by at most 0.43 percentage points against a one-point target. The USNO tables round to 0.1° and two decimal places. Separate checks bracket the apparent solar centre crossing around 03:30 UTC and compare lunar altitude near setting at 01:00 UTC on 1 June.

## Eclipse geometry and independent checks

[Disc overlap](../src/eclipse.js) gives the obscured **area** of the Sun from the two angular radii and the angle between their topocentric directions. It handles a miss, external contact, a partial overlap and either disc contained in the other. The light calculation uses the separation before refraction. Near conjunction the sky applies a common refraction displacement to keep the picture and the contacts in agreement. This neglects differential flattening very near the horizon.

For the Moon, project the geocentric Sun–Earth shadow cone to the Moon’s distance, using the same effective Earth radius as [Astronomy Engine](https://github.com/cosinekitty/astronomy/blob/v2.1.19/source/js/astronomy.ts) (6,371 km plus 88 km). Project its offset onto the Moon’s local right and up axes before shading the surface. Numerically integrate the soft edge over the disc to scale direct moonlight. The ordinary illuminated fraction stays independent of the eclipse.

The [tests](../scripts/eclipse-test.mjs) bracket contact times to a millisecond to make regressions easy to spot. The actual precision is measured in seconds. The tables use UT or UT1, and the game treats UTC as UT. Differences in ephemerides, apparent radii, Earth orientation and atmospheric assumptions matter near contact.

| Site and date | Reference | Game, UTC |
| --- | --- | --- |
| Munich · 11 Aug 1999 · 48°08′ N, 11°34′ E, 530 m | [NASA RP 1398, table 17](https://eclipse.gsfc.nasa.gov/SEpubs/19990811/tables/table_17.html) gives all four contacts at 09:16:20.6, 10:37:12.3, 10:39:20.1 and 12:01:25.8 | 09:16:18.6, 10:37:07.1, 10:39:17.7 and 12:01:20.3. Largest difference 5.5 s. |
| Albuquerque · 14 Oct 2023 · 35.084° N, 106.651° W, test height 100 m | [USNO solar eclipse computer](https://aa.usno.navy.mil/calculated/eclipse/solar?eclipse=22023&height=100&label=Albuquerque%2C+NM&lat=35.084&lon=-106.651&submit=Get+Data) gives annularity from 16:34:31.5 to 16:39:18.5 and 89.7% coverage | 16:34:31.2 to 16:39:15.7. At 16:36:54 the covered area is 89.74%. |
| Seeburg · 21 Jan 2019 | [EclipseWise DE430](https://www.eclipsewise.com/lunar/LEprime/2001-2100/LE2019Jan21Tprime.html) gives six lunar contacts at 02:36:08, 03:33:35, 04:41:04, 05:43:40, 06:51:05 and 07:48:29 | 02:36:11, 03:33:32, 04:40:49, 05:43:43, 06:50:57 and 07:48:18. All within 16 s. The last contact is below Seeburg’s horizon. |

For the fictional ports we also evaluated NASA’s Besselian elements at the in-game mast coordinates, using the published ΔT and a smooth limb. These comparisons are external to the renderer.

- **Falkenau** (48.72806° N, 11.51694° E, 985 m). The [1999 elements](https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm1951/SE1999Aug11Tbeselm.html) give totality from 10:37:16 to 10:38:47. The game places it from 10:37:06 to 10:38:48, starting about 10 s early. At 10:38 UTC, Seeburg is at 96.2% coverage and Valdora at 96.7%. By 10:41:30 Valdora has reached totality and Falkenau has left it.
- **Seeburg** (47.65000° N, 9.48167° E, 441 m). The [2026 elements](https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm2001/SE2026Aug12Tbeselm.html) give a maximum of 89.95% at 18:17:15 on 12 August. The game gives 89.98% at 18:17:09. At 18:17:00 the Sun is at 289.07° true and 2.99° apparent elevation. The [nearby Friedrichshafen observation table](https://www.timeanddate.com/eclipse/in/germany/friedrichshafen?iso=20260812) lists 20:17 local summer time and a magnitude of 0.914. Magnitude measures the fraction of a diameter covered.
