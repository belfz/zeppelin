// The same renderer, target, survey, time and camera. Turn selection
// on and off without stepping the clock. Never read pixels in a timing run.
import assert from 'node:assert/strict'
import { sample } from './scenery-paths.mjs'

async function compare(poses) {
  const w = window.lounge
  const { T, camera, renderer, ship } = w
  const surface = ship.parent.getObjectByName('Alpine districts').children[0]
  const { geometry, material } = surface
  const scene = new T.Scene()
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.matrixAutoUpdate = false
  mesh.layers.enableAll()
  scene.add(mesh)
  // Encode the actual projected metres independently of texture filtering.
  // Empty background and foreground mountains must agree at every pixel.
  const positions = new T.ShaderMaterial({
    uniforms: material.uniforms,
    vertexShader: material.vertexShader,
    fragmentShader: `
    varying vec3 vPoint;
    void main(){gl_FragColor=vec4(fract(vPoint/vec3(127.,259.,113.)),1.);}
    `,
  })
  const width = 640,
    height = 360
  const target = new T.WebGLRenderTarget(width, height)
  const all = new Uint8Array(4 * width * height),
    next = new Uint8Array(all.length)
  const frame = () => new Promise(requestAnimationFrame)
  const result = []
  const complete = geometry.instanceCount
  let used
  function select(...args) {
    surface.onBeforeRender(...args)
    used = geometry.instanceCount
  }
  function fullGrid() {}
  function draw(shader, output, clip = false) {
    mesh.material = shader
    mesh.onBeforeRender = clip ? select : fullGrid
    mesh.onAfterRender = surface.onAfterRender
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(target, 0, 0, width, height, output)
    if (geometry.instanceCount !== complete) throw Error('Failed to restore full grid')
  }
  function delta() {
    let changed = 0,
      peak = 0,
      valid = 0,
      total = 0
    for (let i = 0; i < all.length; i += 4) {
      if (all[i] || all[i + 1] || all[i + 2]) valid++
      const d = Math.max(
        Math.abs(all[i] - next[i]),
        Math.abs(all[i + 1] - next[i + 1]),
        Math.abs(all[i + 2] - next[i + 2]),
        Math.abs(all[i + 3] - next[i + 3]),
      )
      if (d > 0) changed++
      peak = Math.max(peak, d)
      total += d
    }
    return { changed, peak, total, valid }
  }
  try {
    for (const pose of poses) {
      w.setPose(pose)
      await frame()
      await frame()
      mesh.matrix.copy(surface.matrixWorld)
      mesh.matrixWorldNeedsUpdate = true
      const old = renderer.getRenderTarget()
      try {
        renderer.setRenderTarget(target)
        draw(positions, all)
        draw(positions, next, true)
        const projection = delta()
        // The hardware can return slightly different filtered samples
        // on two consecutive draws. Measure this with a full/full pair.
        draw(material, all)
        draw(material, next)
        const repeat = delta()
        draw(material, next, true)
        result.push({ used, ...projection, repeat, colour: delta() })
      } finally {
        renderer.setRenderTarget(old)
      }
    }
  } finally {
    target.dispose()
    positions.dispose()
  }
  return { complete, width, height, result, local: !!material.uniforms.highGround }
}

export async function inspectPatches(page, port, scenes) {
  const paths = scenes.flatMap((name) => [0, 0.25, 0.5, 0.75, 1].map((t) => ({ name, t })))
  const data = await page.evaluate(
    compare,
    paths.map(({ name, t }) => sample(name, t, port)),
  )
  const { complete, result, width, height } = data
  // A frozen 12 m build has two fewer rings than the current 3 m grid.
  assert.equal(complete, data.local ? 112 : 88)
  assert.ok(result.some((r) => r.used < complete / 2))
  assert.ok(result.some((r) => r.valid > width * height * 0.5))
  for (let i = 0; i < result.length; i++) Object.assign(result[i], paths[i])
  console.log(
    result.length + ' projections',
    Math.min(...result.map((r) => r.used)),
    Math.max(...result.map((r) => r.used)),
    'submitted',
    result.reduce((sum, r) => sum + r.changed, 0),
    'changed position pixels',
  )
  for (const key of ['repeat', 'colour'])
    console.log(
      key,
      result.reduce((sum, r) => sum + r[key].total, 0),
      'total channel deviation',
    )
  return data
}
