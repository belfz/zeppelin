# /// script
# requires-python = ">=3.12,<3.15"
# dependencies = [
#     "astropy==8.0.3", "astropy-healpix==2.0.1",
#     "numpy==2.6.0", "scipy==1.18.1", "pillow==13.0.0",
# ]
# ///
"""Build the offline diffuse Milky Way from ESA/Gaia/DPAC DR4 and WHAM DR1.

Run: uv run scripts/milky-way.py /tmp/gaia-cache assets/milky-way.webp --viewer assets/milky-way-viewer.webp
Only missing inputs are downloaded. See public/sky-credits.txt for acknowledgements.
ARI's raw map definitions: https://gaia.ari.uni-heidelberg.de/help.html#skymapComputation
H-alpha: https://lambda.gsfc.nasa.gov/product/foreground/fg_wham_h_alpha_map_info.html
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
WHAM = "https://lambda.gsfc.nasa.gov/data/foregrounds/wham/lambda_WHAM_1_256.fits"
INPUTS = {
    "density": "4933e12f252a8ed501b0699a27f5284dc67c101d304b2400ecbf34529039b2d8",
    "phot_g_mean_flux": "9d447f95a410205edd9370835e5460a2522f0b2c966c7a44c66b3e8b7bc8e072",
    "bp_rp": "2c0004cb07f395a65072d6333cfaa0aa4f42aaef663ea127ef5c346462deb52d",
    "wham": "252e43ce47e9b3e8b1179ec665cf9c680ad412eeaf3366941c73c8aa6a7c7e03",
}
# Galactic north up, longitude increasing left. Discard the margin after filtering.
WIDTH, HEIGHT, MARGIN = 6144, 960, 96
MODE = ("nearest", "wrap")


def digest(path):
    with path.open("rb") as file:
        return file_digest(file, "sha256").hexdigest()


def read_map(cache, name):
    path = cache / f"{name}.fits"
    source = path if path.exists() else path.with_suffix(".part")
    if source != path:
        url = WHAM if name == "wham" else SOURCE.format(name)
        with urlopen(url, timeout=120) as response, source.open("wb") as file:
            copyfileobj(response, file)
    if digest(source) != INPUTS[name]:
        raise ValueError(f"Unexpected SHA-256 for {source}. Check the source release before rebuilding.")
    if source != path:
        source.replace(path)
    with fits.open(path) as hdus:
        header = hdus[1].header
        expected = ("G", 256) if name == "wham" else ("GALACTIC", 1024)
        frame = header["COORDSYS" if name == "wham" else "COOFRAME"]
        if (frame, header["NSIDE"]) != expected or header["ORDERING"] != "NESTED":
            raise ValueError(f"Unexpected sky grid in {path}")
        return np.nan_to_num(hdus[1].data.field(0).ravel().astype(np.float32), copy=False)


def reproject(cache):
    count = read_map(cache, "density")
    # Proxy for integrated light. Not all sources have G photometry.
    flux = read_map(cache, "phot_g_mean_flux") * count
    colour = read_map(cache, "bp_rp")
    wham = read_map(cache, "wham")
    # Deeper, circular survey fields in the bulge (Baade's Window and Sgr I)
    # contain many more faint sources. Cap counts near the surrounding density
    # after computing flux, so the survey boundaries don't appear in the sky.
    np.minimum(count, 4800, out=count)
    grid = HEALPix(nside=1024, order="nested")
    rows = HEIGHT + 2 * MARGIN
    fine = np.empty((rows, WIDTH), dtype=np.float32)
    index = np.empty_like(fine)
    n = np.empty((rows // 3, WIDTH // 3), dtype=np.float32)
    light = np.empty_like(n)
    hydrogen = np.empty_like(n)
    # Integrate nine subpoints per final texel to soften HEALPix cell edges.
    # Group the centres in threes for the broad light field and the 1° WHAM beam.
    lon = np.pi * (1 - 2 * (np.arange(3 * WIDTH) + 0.5) / (3 * WIDTH))
    for y in range(0, rows, 48):
        lat = np.pi * (rows - 2 * (np.arange(3 * y, 3 * (y + 48)) + 0.5) / 3) / WIDTH
        pixel = grid.lonlat_to_healpix(lon[None, :] * u.rad, lat[:, None] * u.rad)
        fine[y:y + 48] = count[pixel].reshape(48, 3, WIDTH, 3).mean(axis=(1, 3))
        centres = pixel[1::3, 1::3]
        index[y:y + 48] = colour[centres]
        cells = centres.reshape(16, 3, WIDTH // 3, 3)
        dest = slice(y // 3, y // 3 + 16)
        n[dest] = count[cells].mean(axis=(1, 3))
        light[dest] = np.median(flux[cells], axis=(1, 3))
        # NESTED numbering groups sixteen NSIDE 1024 cells under each 256 parent.
        hydrogen[dest] = wham[cells // 16].mean(axis=(1, 3))
    return n, light, fine, index, hydrogen


def enlarge(field):
    return zoom(field, 3, grid_mode=True, mode="grid-wrap")


def blur(field, sigma):
    return gaussian_filter(field, sigma, mode=MODE)


def smoothstep(t):
    x = np.clip(t, 0, 1)
    return x * x * (3 - 2 * x)


def starlight(n, light, fine):
    # Suppress compact clusters and isolated stars. The HYG catalogue supplies
    # the sharp point sources separately. Work in log brightness for contrast.
    ceiling = np.log1p(1.7 * grey_opening(n, size=9, mode=MODE))
    counts = blur(np.minimum(np.log1p(n), ceiling), 0.82)
    limit = 5 * grey_opening(light, size=7, mode=MODE)
    optical = blur(np.log1p(np.minimum(light, limit) / 1800), 1.8)
    broad = enlarge(0.5 * (counts + optical))

    # Replace the broad map's soft edges with finer dust lanes. Back off
    # where the local contrast approaches the counting noise (~1/sqrt(N)).
    fine = blur(np.minimum(np.log1p(fine), enlarge(blur(ceiling, 0.58))), 0.65)
    lanes = fine - blur(fine, 5.4)
    rms = np.sqrt(blur(lanes * lanes, 4))
    trust = smoothstep((rms - 0.48 * np.exp(-0.5 * fine)) / 0.094)
    residual = 1.56 * lanes - (broad - blur(broad, 5.4))
    detail = 0.35 * np.tanh(residual / 0.35) * (0.28 + 0.72 * trust)
    # Preserve the smallest filaments only where counts are high.
    detail += 0.60 * smoothstep((fine - 5.3) / 1.8) * np.clip(fine - blur(fine, 1.8), -0.12, 0.12)
    signal = np.exp(broad + detail)
    curve = np.arcsinh(np.maximum(signal - 68, 0) / 510) / np.arcsinh((4600 - 68) / 510)
    return np.clip(curve ** 0.82, 0, 1.04).astype(np.float32)


def band(cache):
    n, light, fine, index, hydrogen = reproject(cache)
    latitude = (np.arange(len(fine)) + 0.5 - len(fine) / 2) * (360 / WIDTH)
    edge = smoothstep((28 - np.abs(latitude)) / 15).astype(np.float32)[:, None]
    level = starlight(n, light, fine) * edge

    # Display palette. The mean Gaia BP−RP colour index drives the local
    # blue-to-amber balance independently of the intensity of the star clouds.
    warm = smoothstep((blur(index.clip(0.7, 4.7), 1.41) - 1.42) / 1.63)
    core = smoothstep((level - 0.43) / 0.60)
    red = 0.735 + 0.46 * warm + 0.30 * core
    green = 0.967 - 0.086 * warm + 0.085 * core
    rgb = np.stack((red, green, 3 - red - green), axis=-1)
    rgb *= (level * (0.82 + 0.18 * smoothstep(level / 0.84)))[:, :, None]

    # Reserve rose highlights for strong H-alpha emission. WHAM gives
    # integrated intensity in Rayleighs. Keep the dark rifts visible.
    line = smoothstep(np.log(np.maximum(hydrogen, 63) / 63) / np.log(445 / 63))
    emission = enlarge(blur(line, 1.5)) * edge * (0.57 + 0.43 * smoothstep(level / 0.48))
    rgb += emission[:, :, None] * np.array([0.48, 0.105, 0.19], dtype=np.float32)
    return np.rint(np.clip(rgb[MARGIN:-MARGIN] * 0.566, 0, 1) * 255).astype(np.uint8)


def write(image, path):
    image.save(path, format="WEBP", quality=100, method=6)
    with Image.open(path) as result:
        original = np.asarray(image)
        stored = np.asarray(result)
        # One texture covers the full 360°. Prevent a visible crop edge
        # and catch loss of low-contrast detail in compression.
        assert not stored[[0, -1]].any()
        assert np.mean(np.abs(stored.astype(np.int16) - original)) < 1
    print(f"{digest(path)}  {path} ({path.stat().st_size} bytes)")


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--viewer", type=Path, help="Half-size colour map for the exterior viewer")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    image = Image.fromarray(band(args.cache))
    write(image, args.output)
    if args.viewer:
        write(image.reduce(2), args.viewer)


if __name__ == "__main__":
    main()
