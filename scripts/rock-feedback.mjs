// Run from the repository root with node scripts/rock-feedback.mjs.
// The review helper builds in a temporary directory and starts a fresh browser profile.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { observerAt } from '../src/passage/route.js'

function probe([x, z]) {
  const { T, renderer, ship } = lounge
  const gl = renderer.getContext()
  if (!(gl instanceof WebGL2RenderingContext)) throw Error('WebGL 2 required')
  const map = ship.parent.getObjectByName('Alpine districts')
  const ground = map.children.find((o) => o.material?.uniforms?.packet)
  const { uniforms: u, vertexShader, fragmentShader } = ground.material
  const here = u.here.value,
    frame = u.rockFrame.value
  if (!frame.z || !u.bankActive.value) throw Error('Eastern rock map inactive')
  const width = 256,
    height = 128
  const mode = { value: 0 },
    centre = { value: new T.Vector2() }
  // Three draws of one program. Mode 0 retains the shipping rockPoint.
  // Mode 1 interpolates absolute coordinates, then offsets the ray in that
  // frame. Mode 2 derives the position from the exact orthographic pixel
  // centres independently of either varying. Both use the same rockShade.
  const source = fragmentShader
    .replace(
      'vec2 rockPoint(){',
      `
      uniform int probeMode;
      uniform vec2 probeCentre;
      vec2 rockPoint(){
        if(probeMode==1) return vPoint.xz;
        if(probeMode==2) return probeCentre+(gl_FragCoord.xy-vec2(128.,64.))*vec2(1.,-1.)/128.;`,
    )
    .replace(
      'vec2 rocky(vec2 p){',
      `
      vec2 rocky(vec2 samplePos){
        vec2 p=probeMode==1 ? samplePos-rockFrame.xy : samplePos;`,
    )
    .replace(
      '#include <colorspace_fragment>',
      `
      float localX=rockPoint().x-(probeMode==1?rockFrame.x:0.)-probeCentre.x;
      vec2 resultPair=vec2(.5+localX*.25,rockShade(water,vPoint.y-height));
      vec2 encodedPair=floor(clamp(resultPair,0.,1.)*65535.+.5);
      gl_FragColor=vec4(floor(encodedPair/256.),mod(encodedPair,256.))/255.;`,
    )
  if (
    !source.includes('samplePos') ||
    !source.includes('encodedPair') ||
    !source.includes('probeMode==2')
  )
    throw Error('Terrain shader changed, check diagnostic injection')
  const material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: source,
    uniforms: {
      ...u,
      probeMode: mode,
      probeCentre: centre,
      solar: { value: 1 },
      lamp: { value: new T.Vector3(Math.cos(0.4), Math.sin(0.4), 0) },
    },
  })
  const surface = new T.Mesh(ground.geometry, material)
  surface.frustumCulled = false
  const scene = new T.Scene()
  scene.add(surface)
  // 7.8125 mm pixels. At 299 km a float32 world X advances 31.25 mm.
  const camera = new T.OrthographicCamera(-1, 1, 0.5, -0.5, 0.1, 2000)
  camera.up.set(0, 0, 1)
  const target = new T.WebGLRenderTarget(width, height)
  const previous = renderer.getRenderTarget()
  function draw(value) {
    mode.value = value
    material.uniformsNeedUpdate = true
    renderer.clear()
    renderer.render(scene, camera)
    const bytes = new Uint8Array(width * height * 4)
    renderer.readRenderTargetPixels(target, 0, 0, width, height, bytes)
    return bytes
  }
  function inspect(a, b) {
    centre.value.set(a - frame.x, b - frame.y)
    camera.position.set(here.x - a, 500, here.z - b)
    camera.lookAt(here.x - a, 0, here.z - b)
    const local = draw(0),
      world = draw(1),
      oracle = draw(2)
    function measure(data) {
      let mm = 0,
        peak = 0,
        total = 0
      const samples = new Set()
      for (let pixel = 0; pixel < width * height; pixel++) {
        const i = pixel * 4,
          col = pixel % width
        const packed = data[i] * 256 + data[i + 2]
        if (pixel < width) samples.add(packed)
        const err = 4 * (packed / 65535 - 0.5) - (col + 0.5 - width / 2) / 128
        mm = Math.max(mm, Math.abs(err) * 1000)
        const delta =
          Math.abs(256 * (data[i + 1] - oracle[i + 1]) + data[i + 3] - oracle[i + 3]) / 65535
        total += delta
        peak = Math.max(peak, delta)
      }
      return { unique: samples.size, mm, mean: total / (width * height), peak }
    }
    return { x: a, z: b, local: measure(local), world: measure(world), oracle: measure(oracle) }
  }
  try {
    renderer.setRenderTarget(target)
    // Keep an independent strong contact edge alongside the fixed low
    // flight probe in case a new settlement clears one particular rock.
    const { data } = u.rockMap.value.image
    let best = 0,
      edge
    for (let j = 206; j < 306; j++)
      for (let i = 206; i < 306; i++) {
        const n = (512 * j + i) * 2
        const slope = Math.abs(data[n] - data[n + 2])
        if (slope > best) {
          best = slope
          edge = [frame.x + (i - 255) * 0.75, frame.y + (j - 255.5) * 0.75]
        }
      }
    if (!edge) throw Error('No active rock contact edge near view')
    return [inspect(x, z), inspect(...edge)]
  } finally {
    renderer.setRenderTarget(previous)
    target.dispose()
    material.dispose()
  }
}

await review('rock-feedback', async (page, out, errors) => {
  const readings = []
  const { press, click, action } = await captain(page, out, errors)
  page.setDefaultTimeout(45000)
  await press('1')
  await click('#sail')
  await action('start')
  await press('1')
  for (const [s, t, altitude, x, z] of [
    [299387, -10906, 890, 299341.359375, -10916.546875],
    [299780, -9446, 911, 299830.546875, -9436.46875],
  ]) {
    const ship = { s, t, altitude, heading: 90, pitch: 0, roll: 0 }
    await page.evaluate(
      ({ ship, eye }) => {
        const { trip } = lounge.passage
        trip.pause(true)
        Object.assign(trip.ship, ship)
        trip.clock.setObserver(eye)
      },
      { ship, eye: observerAt(ship) },
    )
    await page.waitForFunction(
      (s) =>
        lounge.ship.parent
          .getObjectByName('Alpine districts')
          ?.children.some(
            (o) =>
              o.material?.uniforms?.here?.value.x === s && o.material.uniforms.rockFrame?.value.z,
          ),
      s,
    )
    const results = await page.evaluate(probe, [x, z])
    readings.push({ s, t, results })
    for (const { local, world, oracle } of results) {
      assert.ok(oracle.mm < 0.05 && local.mm < 0.5, 'Local coordinates lost subpixel accuracy')
      assert.equal(local.unique, 256)
      assert.ok(world.unique < 100 && world.mm >= 8, 'Naive control did not expose float32 spacing')
    }
    const mean = (key) => results.reduce((sum, r) => sum + r[key].mean, 0) / results.length
    console.log('Mean shadow error at', s, t, mean('world'), '→', mean('local'))
    assert.ok(mean('world') > 0.00005, 'Expected active contact gradients')
    assert.ok(
      mean('local') < mean('world') * 0.25,
      'Local shadow error should drop by at least 75%',
    )
  }
  writeFileSync(out + '/shore.json', JSON.stringify(readings, null, 2) + '\n')
})
