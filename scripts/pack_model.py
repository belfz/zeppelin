"""Repack the static Blender export without changing any rendered samples."""

import json
from pathlib import Path
from struct import pack, unpack_from


def compact(data):
    header, version, size, length, kind = unpack_from("<4s4I", data)
    assert (header, version, size, kind) == (b"glTF", 2, len(data), 0x4E4F534A)
    doc = json.loads(data[20 : 20 + length])
    binary = memoryview(data)[28 + length :]
    assert len(doc["buffers"]) == 1 and len(binary) == doc["buffers"][0]["byteLength"]
    # The rifle also carries blend shapes for the gloved hand. Preserve
    # those accessors and refuse unfamiliar animation and skin references.
    assert not ({"skins", "animations", "extensions"} & doc.keys())
    assert set(doc.get("extensionsUsed", [])) <= {"KHR_materials_emissive_strength"}
    views, accessors, chunks = [], [], bytearray()
    remap, offsets = {}, {}

    def copy_view(item):
        view = doc["bufferViews"][item["bufferView"]].copy()
        start = view.get("byteOffset", 0)
        block = binary[start : start + view["byteLength"]]
        # Share identical binary payloads, keeping the correct stride and
        # target for each view. Byte comparisons are exact.
        key = (view.get("target"), view.get("byteStride"), block)
        if key not in offsets:
            offsets[key] = len(views)
            view["byteOffset"] = len(chunks)
            views.append(view)
            chunks.extend(block)
            chunks.extend(bytes(-len(chunks) % 4))
        item["bufferView"] = offsets[key]

    def keep(index):
        if index not in remap:
            accessor = doc["accessors"][index]
            if "bufferView" in accessor:
                copy_view(accessor)
            if "sparse" in accessor:
                copy_view(accessor["sparse"]["indices"])
                copy_view(accessor["sparse"]["values"])
            remap[index] = len(accessors)
            accessors.append(accessor)
        return remap[index]

    for mesh in doc["meshes"]:
        for part in mesh["primitives"]:
            for target in part.get("targets", []):
                for name, index in target.items():
                    target[name] = keep(index)
            attrs = part["attributes"]
            material = doc["materials"][part["material"]]
            maps = [material, material.get("pbrMetallicRoughness", {})]
            if not any(k.endswith("Texture") for m in maps for k in m):
                attrs.pop("TEXCOORD_0", None)
            part["attributes"] = {name: keep(i) for name, i in attrs.items()}
            part["indices"] = keep(part["indices"])
    for image in doc["images"]:
        copy_view(image)
    doc.update(accessors=accessors, bufferViews=views, buffers=[{"byteLength": len(chunks)}])
    meta = json.dumps(doc, separators=(",", ":"), ensure_ascii=False).encode()
    meta += b" " * (-len(meta) % 4)
    head = pack("<4s4I", header, version, 28 + len(meta) + len(chunks), len(meta), kind)
    return head + meta + pack("<I4s", len(chunks), b"BIN\0") + chunks


if __name__ == "__main__":
    path = Path("public/aurelia.glb")
    original = path.read_bytes()
    result = compact(original)
    print(f"Static GLB: {len(original):,} → {len(result):,} bytes")
    path.write_bytes(result)
