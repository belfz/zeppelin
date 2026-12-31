// Run after pack_model.py. Both files are selections of the *same* Blender
// scene. No collision data, gameplay metadata or separately authored hulls.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Matrix4, Matrix3, Quaternion, Vector3 } from 'three'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { sourceFile, targetFile } from './viewer-gltf.mjs'

const source = 'public/aurelia.glb'
const { data, array, size } = sourceFile(source)
const temporary = mkdtempSync(join(tmpdir(), 'aurelia-maps-'))
const identity = new Matrix4()
const group = (file, name, detail = 'fitting', root = { name }) => ({ file, name, detail, root })

// Allow-list rather than copying newly added gameplay parts by default.
// Keep parts visible behind glass with the first download and never repeat
// them in the tour. Keep the angular origin of every moving or sector light.
function classify(node, mat) {
  const { name, extras: e = {}, translation, rotation, scale } = node
  const flight = (title, detail = 'outer') => group('exterior', title, detail)
  const tour = (title, detail) => group('cutaway', title, detail)
  if (e.berthState === 'moored') return
  const pivot = e.tailSurface
    ? { tailSurface: e.tailSurface }
    : e.sector
      ? { sector: e.sector }
      : name.startsWith('Rotor ')
        ? { rotor: true }
        : null
  if (pivot)
    return group('exterior', name, 'pivot', { name, translation, rotation, scale, extras: pivot })
  const panel = name.match(/^(Removable(?: Lining)?|Gallery windows) (Port|Starboard)$/)
  if (panel) {
    const backing = panel[1] === 'Removable Lining'
    return group(
      backing ? 'cutaway' : 'exterior',
      name,
      panel[1] === 'Removable' ? 'skin' : backing ? 'frame' : 'outer',
      { name, extras: { panel: panel[2] } },
    )
  }
  if (/^(Bow|Stern) (Port|Starboard)$/.test(name)) return flight('Bow and stern', 'skin')
  if (/^(boarding|freight) (aperture|linen panel)$/.test(name) || name.startsWith('Scout shell'))
    return flight('Closed hatches', 'joined')
  if (/^(Landing (wheel|fork) |Wheelhouse fairing)/.test(name))
    return flight('Undercarriage and coachwork')
  if (/^(Diesel |Forward keel aerials|Mooring gear|Running light mount)/.test(name))
    return flight('Engine cars and moorings')
  if (/stabilizer$|^(Upper|Lower) rudder$/.test(name)) return flight('Tail fins', 'skin')
  if (name === 'Control car and keel ladder' || e.casementAxis) return flight('Control car', 'joined')
  if (
    /^(Helm (consoles|rudder wheel|elevator wheel|telegraph lever|navigation chart)|CONTROL CAR)/.test(
      name,
    )
  )
    return flight('Wheelhouse', 'fitting')
  if (name === 'Cabins saloon and promenades') {
    if (['Satin brass', 'Opal', 'Walnut rails'].includes(mat)) return tour('Promenade fittings')
    return flight('Passenger deck', 'joined')
  }
  if (name.includes('Lining')) return tour('End caps', 'frame')
  if (/^Cell |^Ring |^Cargo cell restraints/.test(name)) return tour('Trusses and gas cells', 'frame')
  if (
    /^(Cargo deck|Cargo bay|Cargo frame|Cargo cable|Cargo guarded|Cargo inspection|Cargo Inspection|Cargo Tool|Keel)/.test(
      name,
    ) ||
    e.consignment
  )
    return tour('Hold and catwalk', /^(Cargo deck|Keel reserve)/.test(name) ? 'frame' : 'fitting')
  if (e.accessPart && !/falls|sling/.test(name)) return tour('Stairs and cargo hatch')
  if (e.scoutPart && !/pilot|helmet/.test(name)) return tour('Suspended scout')
  if (
    e.slidingDoor ||
    /^(Dining (table|chair)|Lounge (chair|table|cabinet)|Atlantic crossing|Sideboard|Library shelves|\w+ sash|Lake crossing|Galley lining|Room \d+ berths)/.test(
      name,
    )
  )
    return tour('Passenger rooms')
}

function transform(node) {
  const pos = new Vector3(),
    rot = new Quaternion(),
    size = new Vector3(1, 1, 1)
  if (node.translation) pos.fromArray(node.translation)
  if (node.rotation) rot.fromArray(node.rotation)
  if (node.scale) size.fromArray(node.scale)
  return new Matrix4().compose(pos, rot, size)
}

// Merge only static parts that can be drawn together. Use the complete
// transform, including the inverse transpose for nonuniformly scaled props.
function geometry(node, part, detail) {
  const { POSITION, NORMAL, TEXCOORD_0, COLOR_0 } = part.attributes
  const position = array(POSITION).slice(),
    normal = array(NORMAL).slice()
  const material = data.materials[part.material]
  const needsUV = material.pbrMetallicRoughness.baseColorTexture || material.emissiveTexture
  const uv = needsUV ? array(TEXCOORD_0) : null,
    color = array(COLOR_0)
  if (needsUV) assert.ok(uv)
  let index = new Uint32Array(array(part.indices))
  const matrix = detail === 'pivot' ? identity : transform(node)
  if (!matrix.equals(identity)) {
    const nm = new Matrix3().getNormalMatrix(matrix)
    const v = new Vector3()
    for (let i = 0; i < position.length; i += 3) {
      v.fromArray(position, i).applyMatrix4(matrix).toArray(position, i)
      v.fromArray(normal, i).applyNormalMatrix(nm).toArray(normal, i)
    }
    if (matrix.determinant() < 0)
      for (let i = 0; i < index.length; i += 3) {
        const temp = index[i]
        index[i] = index[i + 1]
        index[i + 1] = temp
      }
  }
  // Errors are in metres. Never move a panel border, hinge, window seam or
  // hatch rim. For tiny fittings preserve colour changes and planar faces.
  const limit = { skin: [0.5, 0.008], outer: [0.56, 0.012], frame: [0.6, 0.02], fitting: [0.14, 0.035] }[
    detail
  ]
  if (limit && index.length > 360) {
    const [ratio, error] = limit
    const flags = ['ErrorAbsolute', ...(detail === 'fitting' ? ['Permissive', 'Prune'] : ['LockBorder'])]
    const target = Math.floor((index.length * ratio) / 3) * 3
    if (uv) {
      const w = detail === 'skin' ? 12 : 0.035
      ;[index] = MeshoptSimplifier.simplifyWithAttributes(
        index,
        position,
        3,
        uv,
        2,
        [w, w],
        null,
        target,
        error,
        flags,
      )
    } else [index] = MeshoptSimplifier.simplify(index, position, 3, target, error, flags)
  }
  return { position, normal, uv, color, index, material: part.material }
}

function batch(parts) {
  const vertices = parts.reduce((s, p) => s + p.position.length / 3, 0)
  const index = new Uint32Array(parts.reduce((s, p) => s + p.index.length, 0))
  const position = new Float32Array(3 * vertices),
    normal = new Float32Array(3 * vertices)
  const uv = parts[0].uv && new Float32Array(2 * vertices),
    color = parts[0].color && new Uint16Array(4 * vertices)
  let offset = 0,
    i = 0
  for (const p of parts) {
    position.set(p.position, 3 * offset)
    normal.set(p.normal, 3 * offset)
    uv?.set(p.uv, 2 * offset)
    color?.set(p.color, 4 * offset)
    for (const n of p.index) index[i++] = n + offset
    offset += p.position.length / 3
  }
  return { index, position, normal, uv, color, material: parts[0].material }
}
async function build() {
  await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
  const { sizes, desktopMiB } = JSON.parse(
    execFileSync('.venv/bin/python', ['scripts/viewer-textures.py', source, temporary]),
  )
  const groups = new Map()
  const textureBytes = data.images.reduce((s, t) => s + data.bufferViews[t.bufferView].byteLength, 0)
  const geometryBytes = data.bufferViews.reduce((s, v) => s + v.byteLength, 0) - textureBytes
  const desktop = {
    bytes: size,
    textureBytes,
    geometryBytes,
    textureMiB: desktopMiB,
    images: data.images.length,
    nodes: data.nodes.length,
    primitives: 0,
    triangles: 0,
  }
  for (const node of data.nodes) {
    assert.ok(!node.children && !node.matrix && node.mesh != null)
    for (const part of data.meshes[node.mesh].primitives) {
      desktop.triangles += data.accessors[part.indices].count / 3
      desktop.primitives++
      const target = classify(node, data.materials[part.material].name)
      if (!target) continue
      const shape = geometry(node, part, target.detail)
      if (!shape.index.length) continue
      const groupKey = target.file + ' / ' + target.name
      if (!groups.has(groupKey)) groups.set(groupKey, { ...target, draws: new Map() })
      const { draws } = groups.get(groupKey)
      const key = [part.material, !!shape.uv, !!shape.color].join('-')
      if (!draws.has(key)) draws.set(key, [])
      draws.get(key).push(shape)
    }
  }
  const report = { desktop }
  for (const file of ['exterior', 'cutaway']) {
    const asset = targetFile(data, temporary, sizes)
    for (const group of groups.values())
      if (group.file === file) asset.node(group.root, [...group.draws.values()].map(batch))
    report[file] = asset.write('public/' + file + '.glb')
  }
  console.table(report)
  assert.ok(report.exterior.bytes < 11500000, 'Leave transfer budget for sky, script and UI')
  writeFileSync('docs/viewer/assets.json', JSON.stringify(report, null, 2) + '\n')
}
try {
  await build()
} finally {
  rmSync(temporary, { recursive: true, force: true })
}
