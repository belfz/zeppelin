# The sky at the ship

The viewer bundles [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy/tree/master/source/js) by Don Cross under the [MIT license](../public/astronomy-license.txt). No runtime service or device location is needed. The voyage editor accepts 1700–2200. The comparison below samples dates in 1936 and 2026.

[skyAt](../src/astronomy.js) takes UTC milliseconds, geodetic latitude and east longitude in degrees, height in metres and true heading. It uses the library’s UT time model with the supplied UTC as UT, without a separate Earth rotation correction. Equator with coordinates of date and aberration enabled includes observer parallax. Horizon supplies geometric altitude and azimuth clockwise from true north. The apparent centre includes the library’s normal atmospheric refraction model. Height changes the observer position. Refraction assumes a standard atmosphere and a level astronomical horizon. Local pressure, horizon dip, terrain and upper-limb contact times are outside this model.

The lunar phase is the geocentric ecliptic longitude difference from the Sun, increasing from 0° at new Moon through 180° at full. The distinct phase angle is the Sun–Moon–Earth angle. The illuminated fraction uses that angle. The projected solar direction on the Moon’s tangent plane sets the bright limb clockwise from local up toward increasing azimuth. Heading only rotates the resulting directions into the ship’s frame. Each camera shares the same sample, updated once per simulated second or on observer edits.

The [5,070 catalogue stars](stargazing/stars/README.md) and [Milky Way](stargazing/band/README.md) share one J2000 rotation. The points rotate into the ship's frame. For the diffuse light, each viewing ray follows that rotation in reverse before it is converted to Galactic coordinates. The [independent XEphem comparison](stargazing/reference/README.md) covers both transformations across nine dates and observer settings.

## Offline reference checks

Run `npm test`. The [test data](../scripts/astronomy-test.mjs) use zero time offset and sea level. These US Naval Observatory tables are the reference, with UTC dates and positions included in the links.

- Lake Constance, 1 June 1936 · [Sun](https://aa.usno.navy.mil/calculated/altaz?body=10&date=1936-06-01&intv_mag=1&lat=47.65&lon=9.48&tz=0&tz_sign=1) and [Moon](https://aa.usno.navy.mil/calculated/altaz?body=11&date=1936-06-01&intv_mag=60&lat=47.65&lon=9.48&tz=0&tz_sign=1).
- Sydney, 24 June 1936 · [Sun](https://aa.usno.navy.mil/calculated/altaz?body=10&date=1936-06-24&intv_mag=120&lat=-33.87&lon=151.21&tz=0&tz_sign=1) and [daytime Moon](https://aa.usno.navy.mil/calculated/altaz?body=11&date=1936-06-24&intv_mag=120&lat=-33.87&lon=151.21&tz=0&tz_sign=1).
- Tromsø, 2026 · [June](https://aa.usno.navy.mil/calculated/altaz?body=10&date=2026-06-21&intv_mag=120&lat=69.65&lon=18.96&tz=0&tz_sign=1) and [December](https://aa.usno.navy.mil/calculated/altaz?body=10&date=2026-12-21&intv_mag=120&lat=69.65&lon=18.96&tz=0&tz_sign=1) solstices.
- June 1936 · [Four primary phases](https://aa.usno.navy.mil/calculated/moon/phases?year=1936) and [midnight illuminated fractions](https://aa.usno.navy.mil/calculated/moon/fraction?year=1936&task=00&tz=0&tz_sign=1&tz_label=false).

The maximum separation in seven samples above 5° was 0.051° against a 0.5° target. The five fractions differed by at most 0.43 percentage points against a one-point target. The USNO tables round to 0.1° and two decimal places. Separate checks bracket the apparent solar centre crossing around 03:30 UTC and compare lunar altitude near setting at 01:00 UTC on 1 June.
