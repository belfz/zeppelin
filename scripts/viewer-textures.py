"""Make mip-friendly viewing maps in a temporary directory, using the GLB alone."""
import io
import json
from pathlib import Path
from struct import unpack_from
import sys

from PIL import Image

# Keep the registration and tail insignia legible, with a much smaller
# allocation for the cloth than the original 8192 x 4096 RGB photograph.
limits = {
    "envelope": 3072,
    "elevator": 1024,
    "rudder": 1024,
    "freight": 1024,
    "instruments": 512,
    "alpine": 512,
    "crossing": 512,
    "carpet": 256,
}
source = Path(sys.argv[1]).read_bytes()
folder = Path(sys.argv[2])
length = unpack_from("<I", source, 12)[0]
document = json.loads(source[20:20 + length])
sizes = {}
desktop = 0
for i, image in enumerate(document["images"]):
    name = image["name"]
    size = limits.get(name, 256)
    view = document["bufferViews"][image["bufferView"]]
    start = 28 + length + view.get("byteOffset", 0)
    with Image.open(io.BytesIO(source[start:start + view["byteLength"]])) as tex:
        desktop += tex.width * tex.height * 4 * (4 / 3)
        if name.endswith(("-normal", "-mr")):
            continue
        if tex.mode != "RGB":
            raise ValueError(f"{name} needs an alpha-aware export")
        tex.thumbnail((size, size), Image.Resampling.LANCZOS)
        tex.save(folder / f"{i}.jpg", quality=91 if size >= 1024 else 84, optimize=True)
        sizes[i] = tex.size
print(json.dumps({"sizes": sizes, "desktopMiB": round(desktop / 1048576, 2)}))
