// A deliberately narrow writer for Blender's rigid, indexed triangle groups.
// Positions stay in metres. Only the GLB buffer views need a decoder.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { MeshoptEncoder as encoder } from 'meshoptimizer'

const compression = 'EXT_meshopt_compression'
const align = (size) => (size + 3) & ~3
export function sourceFile(path) {
  const bytes = readFileSync(path)
  assert.equal(bytes.readUInt32LE(0), 0x46546c67)
  const length = bytes.readUInt32LE(12)
  const data = JSON.parse(bytes.subarray(20, 20 + length))
  assert.equal(data.nodes.length, data.scenes[0].nodes.length)
  const types = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }
  const sizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }
  function array(id) {
    if (id == null) return null
    const a = data.accessors[id],
      v = data.bufferViews[a.bufferView]
    assert.ok(!a.sparse && !v.byteStride && !v.buffer)
    const start = bytes.byteOffset + 28 + length + (v.byteOffset || 0) + (a.byteOffset || 0)
    return new types[a.componentType](bytes.buffer, start, a.count * sizes[a.type])
  }
  return { data, array, size: bytes.length }
}

function minMax(position) {
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < position.length; i++) {
    const c = i % 3
    min[c] = Math.min(min[c], position[i])
    max[c] = Math.max(max[c], position[i])
  }
  return { min, max }
}

export function targetFile(data, folder, sizes) {
  const stats = {
    triangles: 0,
    vertices: 0,
    primitives: 0,
    geometryBytes: 0,
    decodedGeometryBytes: 0,
    textureBytes: 0,
    textureMiB: 0,
  }
  const fallback = { byteLength: 0, extensions: { [compression]: { fallback: true } } }
  const actual = { byteLength: 0 }
  const chunks = []
  const doc = {
    asset: { version: '2.0', generator: 'Aurelia • Blender viewing export' },
    extensionsUsed: [compression, 'KHR_mesh_quantization'],
    extensionsRequired: [compression, 'KHR_mesh_quantization'],
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    meshes: [],
    materials: [],
    textures: [],
    images: [],
    samplers: data.samplers,
    buffers: [actual, fallback],
    bufferViews: [],
    accessors: [],
  }
  function append(bytes) {
    const start = actual.byteLength
    const length = align(bytes.byteLength)
    chunks.push(bytes)
    if (length !== bytes.byteLength) chunks.push(Buffer.alloc(length - bytes.byteLength))
    actual.byteLength += length
    return { buffer: 0, byteOffset: start, byteLength: bytes.byteLength }
  }
  const images = new Map(),
    finishes = new Map()
  function texture(id) {
    const t = data.textures[id],
      source = t.source
    if (images.has(source)) return images.get(source)
    const bytes = readFileSync(folder + '/' + source + '.jpg')
    const [width, height] = sizes[source]
    const bufferView = doc.bufferViews.push(append(bytes)) - 1
    stats.textureBytes += bytes.length
    // RGBA8 upload and a full chain of mipmaps.
    stats.textureMiB += (width * height * 4 * 4) / 3 / 1048576
    const index =
      doc.images.push({ name: data.images[source].name, mimeType: 'image/jpeg', bufferView }) - 1
    const mapped = doc.textures.push({ sampler: t.sampler, source: index }) - 1
    images.set(source, mapped)
    return mapped
  }
  function finish(id) {
    if (finishes.has(id)) return finishes.get(id)
    const mat = structuredClone(data.materials[id])
    delete mat.extras
    delete mat.normalTexture
    delete mat.occlusionTexture
    const pbr = mat.pbrMetallicRoughness
    if (pbr.metallicRoughnessTexture) {
      delete pbr.metallicRoughnessTexture
      pbr.metallicFactor = 0.12
      pbr.roughnessFactor = 0.58
    }
    for (const entry of [mat.emissiveTexture, pbr.baseColorTexture]) {
      if (entry) entry.index = texture(entry.index)
    }
    for (const name of Object.keys(mat.extensions || {}))
      if (!doc.extensionsUsed.includes(name)) doc.extensionsUsed.push(name)
    const ix = doc.materials.push(mat) - 1
    finishes.set(id, ix)
    return ix
  }
  function accessor(array, count, stride, type, componentType, filter) {
    const indices = type === 'SCALAR'
    const mode = indices ? 'TRIANGLES' : 'ATTRIBUTES'
    const encoded = encoder.encodeGltfBuffer(
      new Uint8Array(array.buffer, array.byteOffset, array.byteLength),
      count,
      stride,
      mode,
    )
    const compressed = { ...append(encoded), count, byteStride: stride, mode, filter }
    const view = {
      buffer: 1,
      byteOffset: fallback.byteLength,
      byteLength: count * stride,
      target: indices ? 34963 : 34962,
      extensions: { [compression]: compressed },
    }
    if (!indices) view.byteStride = stride
    fallback.byteLength += align(view.byteLength)
    stats.geometryBytes += encoded.length
    const bufferView = doc.bufferViews.push(view) - 1
    const entry = { bufferView, componentType, count, type }
    if (!indices && componentType !== 5126) entry.normalized = true
    if (type === 'VEC3' && componentType === 5126) Object.assign(entry, minMax(array))
    return doc.accessors.push(entry) - 1
  }
  function primitive({ material, index, position, normal, uv, color }) {
    // Reorder all attributes together, dropping any vertices lost in simplification.
    const [remap, count] = encoder.reorderMesh(index, true, true)
    const p = new Float32Array(count * 3),
      n = new Float32Array(count * 4)
    const t = uv && new Float32Array(count * 2)
    const c = color && new Uint8Array(count * 4)
    for (let i = 0; i < remap.length; i++) {
      const j = remap[i]
      if (j === 0xffffffff) continue
      for (let a = 0; a < 3; a++) {
        p[j * 3 + a] = Math.round(position[i * 3 + a] * 4096) / 4096
        n[j * 4 + a] = normal[i * 3 + a]
      }
      if (t) for (let a = 0; a < 2; a++) t[j * 2 + a] = Math.round(uv[i * 2 + a] * 65536) / 65536
      if (c) for (let a = 0; a < 4; a++) c[j * 4 + a] = Math.round(color[i * 4 + a] / 257)
    }
    const attributes = {
      POSITION: accessor(p, count, 12, 'VEC3', 5126),
      NORMAL: accessor(encoder.encodeFilterOct(n, count, 8, 12), count, 8, 'VEC3', 5122, 'OCTAHEDRAL'),
    }
    if (t) attributes.TEXCOORD_0 = accessor(t, count, 8, 'VEC2', 5126)
    if (c) attributes.COLOR_0 = accessor(c, count, 4, 'VEC4', 5121)
    const small = count < 65535
    const indices = accessor(
      small ? new Uint16Array(index) : index,
      index.length,
      small ? 2 : 4,
      'SCALAR',
      small ? 5123 : 5125,
    )
    stats.triangles += index.length / 3
    stats.vertices += count
    stats.primitives++
    return { attributes, indices, material: finish(material) }
  }
  function node(root, groups) {
    const primitives = groups.map(primitive)
    const mesh = doc.meshes.push({ name: root.name, primitives }) - 1
    const id = doc.nodes.push({ ...root, mesh }) - 1
    doc.scenes[0].nodes.push(id)
  }
  function write(dest) {
    const meta = Buffer.from(JSON.stringify(doc))
    const length = align(meta.length)
    const total = 28 + length + actual.byteLength
    const header = Buffer.alloc(28 + length, 32)
    header.write('glTF')
    header.writeUInt32LE(2, 4)
    header.writeUInt32LE(total, 8)
    header.writeUInt32LE(length, 12)
    header.write('JSON', 16)
    meta.copy(header, 20)
    header.writeUInt32LE(actual.byteLength, 20 + length)
    header.writeUInt32LE(0x004e4942, 24 + length)
    const glb = Buffer.concat([header, ...chunks])
    assert.equal(glb.length, total)
    writeFileSync(dest, glb)
    stats.textureMiB = +stats.textureMiB.toFixed(2)
    stats.decodedGeometryBytes = fallback.byteLength
    return { ...stats, bytes: total, images: doc.images.length, nodes: doc.nodes.length }
  }
  return { node, write }
}
