# /// script
# requires-python = ">=3.12,<3.15"
# dependencies = [
#     "astropy==8.0.3", "astropy-healpix==2.0.1",
#     "numpy==2.6.0", "scipy==1.18.1", "pillow==13.0.0",
# ]
# ///
"""Build the offline diffuse Milky Way from ESA/Gaia/DPAC DR4 catalogue statistics.

Run: uv run scripts/milky-way.py /tmp/gaia-cache assets/milky-way.webp
Only a missing input triggers a download (about 96 MiB per FITS file).
ARI's raw map definitions: https://gaia.ari.uni-heidelberg.de/help.html#skymapComputation
Credit: https://gea.esac.esa.int/archive/documentation/GDR4/Miscellaneous/sec_credit_and_citation_instructions/
"""
from argparse import ArgumentParser
from hashlib import file_digest
from pathlib import Path
from shutil import copyfileobj
from urllib.request import urlopen

import numpy as np
from astropy import units as u
from astropy.io import fits
from astropy_healpix import HEALPix
from PIL import Image
from scipy.ndimage import gaussian_filter, grey_opening, zoom

SOURCE = "https://gaia.ari.uni-heidelberg.de/stats/gaiadr4.gaia_source/map_{}.fits"
INPUTS = {
    "density": "4933e12f252a8ed501b0699a27f5284dc67c101d304b2400ecbf34529039b2d8",
    "phot_g_mean_flux": "9d447f95a410205edd9370835e5460a2522f0b2c966c7a44c66b3e8b7bc8e072",
}
# A 3072 x 1536 equirectangular Galactic sky cropped to +/-28.125 degrees.
# Carry a 48-row margin through all filters and discard it before packing.
WIDTH, HEIGHT, MARGIN = 3072, 480, 48
MODE = ("nearest", "wrap")


def digest(path):
    with path.open("rb") as file:
        return file_digest(file, "sha256").hexdigest()


def read_map(cache, name):
    path = cache / f"{name}.fits"
    source = path if path.exists() else path.with_suffix(".part")
    if source != path:
        with urlopen(SOURCE.format(name), timeout=120) as response, source.open("wb") as file:
            copyfileobj(response, file)
    if digest(source) != INPUTS[name]:
        raise ValueError(f"Unexpected SHA-256 for {source}. Check the Gaia release before rebuilding.")
    if source != path:
        source.replace(path)
    with fits.open(path) as hdus:
        header = hdus[1].header
        if (header["COOFRAME"], header["NSIDE"], header["ORDERING"]) != ("GALACTIC", 1024, "NESTED"):
            raise ValueError(f"Unexpected sky grid in {path}")
        return np.nan_to_num(hdus[1].data["data"].astype(np.float64), copy=False)


def reproject(cache):
    count = read_map(cache, "density")
    # Mean flux times total count is a proxy. Some catalogued sources lack G photometry.
    flux = read_map(cache, "phot_g_mean_flux")
    flux *= count
    grid = HEALPix(nside=1024, order="nested")
    # Sample the original HEALPix fields once on a common 6144-column grid.
    # A 3x3 cell integrates light at 2048-wide scale. A 2x2 cell preserves
    # finer detail in the less noisy counts at the final 3072-wide scale.
    rows = HEIGHT + 2 * MARGIN
    n = np.zeros((rows * 2 // 3, WIDTH * 2 // 3))
    light = np.zeros_like(n)
    fine = np.zeros((rows, WIDTH))
    lon = np.pi * (1 - (np.arange(2 * WIDTH) + 0.5) / WIDTH)
    for y in range(0, 2 * rows, 96):
        lat = np.pi * (rows - np.arange(y, y + 96) - 0.5) / WIDTH
        pixel = grid.lonlat_to_healpix(lon[None, :] * u.rad, lat[:, None] * u.rad)
        cells = pixel.reshape(32, 3, -1, 3)
        n[y // 3:y // 3 + 32] = count[cells].mean(axis=(1, 3))
        # A bright individual star should not raise the surrounding sky.
        light[y // 3:y // 3 + 32] = np.median(flux[cells], axis=(1, 3))
        fine[y // 2:y // 2 + 48] = count[pixel.reshape(48, 2, WIDTH, 2)].mean(axis=(1, 3))
    return n, light, fine


def enlarge(field):
    # Align texel centres and filter across the longitude seam.
    return zoom(field, 1.5, grid_mode=True, mode="grid-wrap")


def blur(field, sigma):
    return gaussian_filter(field, sigma, mode=MODE)


def density(n, fine):
    # Keep one local brightness ceiling at both resolutions, so compact
    # clusters clipped from the broad field cannot turn into bright pinpoints.
    limit = np.log1p(1.7 * grey_opening(n, size=9, mode=MODE))
    broad = enlarge(blur(np.minimum(np.log1p(n), limit), 0.82))
    detail = blur(np.minimum(np.log1p(fine), enlarge(blur(limit, 0.58))), 0.75)

    # Trust the finer sampling only where local variation already exceeds
    # estimated counting noise (~1 / sqrt(9 * n)) in the broad map.
    mean = blur(broad, 1.5)
    sd = np.sqrt(np.maximum(0, blur(broad * broad, 1.5) - mean * mean))
    noise = 0.015 + 0.4 * np.exp(-0.5 * mean)
    t = np.clip((sd - noise) / 0.1, 0, 1)
    # Bound the blend so an isolated bin cannot change density by over 20%.
    bound = np.log(1.2)
    return broad + t * t * (3 - 2 * t) * np.clip(detail - broad, -bound, bound)


def band(cache):
    n, light, fine = reproject(cache)
    stars = density(n, fine)
    # Keep the optical field at its original angular smoothing scale.
    limit = 5 * grey_opening(light, size=7, mode=MODE)
    optical = enlarge(blur(np.log1p(np.minimum(light, limit) / 1800), 1.8))
    signal = np.exp(0.5 * (stars + optical))[MARGIN:-MARGIN]
    # Relative display weights, not absolute surface photometry. Remove the
    # foreground floor, compress the bright bulge and fade outside the band.
    curve = np.arcsinh(np.maximum(signal - 68, 0) / 510) / np.arcsinh((4600 - 68) / 510)
    lat = np.abs(HEIGHT / 2 - np.arange(HEIGHT) - 0.5) * 360 / WIDTH
    t = np.clip((28 - lat) / 15, 0, 1)[:, None]
    weight = np.clip(curve ** 0.82 * t * t * (3 - 2 * t), 0, 1)
    # 128 levels keep the losslessly encoded lookup small, without block seams.
    return np.rint(np.rint(weight * 127) * (255 / 127)).astype(np.uint8)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    pixels = band(args.cache)
    Image.fromarray(pixels).save(args.output, format="WEBP", lossless=True, quality=100, method=6)
    with Image.open(args.output) as result:
        np.testing.assert_array_equal(np.asarray(result.convert("L")), pixels)
    print(f"{digest(args.output)}  {args.output} ({args.output.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
