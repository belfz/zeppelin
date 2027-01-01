// Run from the repository root with node scripts/surface-feedback.mjs.
// Read the production terrain shader back before rasterisation. No full voyage.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'

function checkSurface(remote) {
  const {
    renderer,
    ship,
    camera,
    passage: { trip },
  } = lounge
  const mesh = ship.parent.getObjectByName('Alpine districts').children[0]
  const u = mesh.material.uniforms
  const focus = (remote ? u.airship : u.here).value
  if (remote && !u.carrierFocus.value.z) throw Error('Expected the second height window')
  const gl = renderer.getContext()
  // Link a second program from the identical expanded shader. Neither the
  // live program nor the three textures uploaded by the viewer are rebuilt.
  const program = gl.createProgram()
  function attach(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  attach(
    gl.VERTEX_SHADER,
    window.terrainSource ??
      gl.getShaderSource(renderer.properties.get(mesh.material).currentProgram.vertexShader),
  )
  attach(
    gl.FRAGMENT_SHADER,
    '#version 300 es\nprecision highp float;out vec4 colour;void main(){colour=vec4(0.);}',
  )
  gl.transformFeedbackVaryings(program, ['vPoint'], gl.INTERLEAVED_ATTRIBS)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))

  const {
    attributes: { position },
    index,
  } = mesh.geometry
  const addresses = u.patches.value
  const output = new Float32Array(addresses.length * position.count)
  const vao = gl.createVertexArray()
  const src = gl.createBuffer(),
    dst = gl.createBuffer()
  const tf = gl.createTransformFeedback()
  const loc = (name) => gl.getUniformLocation(program, name)
  try {
    gl.useProgram(program)
    gl.uniformMatrix4fv(loc('modelViewMatrix'), false, mesh.modelViewMatrix.elements)
    gl.uniformMatrix4fv(loc('projectionMatrix'), false, camera.projectionMatrix.elements)
    gl.uniform4fv(loc('atlas'), u.atlas.value.toArray())
    gl.uniform3fv(loc('here'), focus.toArray())
    gl.uniform3fv(loc('patches[0]'), addresses)
    for (const name of ['highFocus', 'carrierFocus', 'lamp'])
      gl.uniform3fv(loc(name), u[name].value.toArray())
    // The remote probe moves the grid only. The Lark and carrier lighting,
    // height windows and weights remain exactly as sent to the main view.
    for (const [i, name] of ['relief', 'highGround', 'carrierGround'].entries()) {
      const texture = renderer.properties.get(u[name].value).__webglTexture
      if (!texture) throw Error('Missing GPU texture ' + name)
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.uniform1i(loc(name), i)
    }
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, src)
    gl.bufferData(gl.ARRAY_BUFFER, position.array, gl.STATIC_DRAW)
    const p = gl.getAttribLocation(program, 'position')
    gl.enableVertexAttribArray(p)
    gl.vertexAttribPointer(p, 3, gl.FLOAT, false, 0, 0)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf)
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, dst)
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, output.byteLength, gl.STREAM_READ)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, dst)
    gl.enable(gl.RASTERIZER_DISCARD)
    gl.beginTransformFeedback(gl.POINTS)
    gl.drawArraysInstanced(gl.POINTS, 0, position.count, addresses.length / 3)
    gl.endTransformFeedback()
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, output)
    const error = gl.getError()
    if (error) throw Error('WebGL feedback failed ' + error)
  } finally {
    gl.disable(gl.RASTERIZER_DISCARD)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null)
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    gl.deleteTransformFeedback(tf)
    gl.deleteVertexArray(vao)
    gl.deleteBuffer(dst)
    gl.deleteBuffer(src)
    gl.deleteProgram(program)
    renderer.resetState()
  }

  let max = 0,
    sum = 0,
    relief = 0,
    vertices = 0,
    triangles = 0,
    joints = 0,
    seam = 0
  function test(s, h, t) {
    if (Math.max(Math.abs(s - focus.x), Math.abs(t - focus.z)) > 132) return false
    const error = Math.abs(h - trip.heightAt(s, t))
    max = Math.max(max, error)
    sum += error * error
    return true
  }
  const boundary = new Map()
  for (let a = 0; a < addresses.length; a += 3) {
    const base = a * position.count
    const step = addresses[a + 2]
    for (let i = 0; i < position.count; i++) {
      const offset = base + 3 * i
      const x = addresses[a] + position.getX(i)
      const z = addresses[a + 1] + position.getY(i)
      const s = output[offset],
        h = output[offset + 1],
        t = output[offset + 2]
      if (!Number.isFinite(s + h + t)) throw Error('Non-finite terrain vertex')
      if (step === addresses[2] && test(s, h, t)) {
        vertices++
        relief = Math.max(relief, Math.abs(h - trip.terrain.survey.elevation(s, t)))
      }
      const edge = Math.max(Math.abs(x), Math.abs(z))
      const key = '/' + s + '/' + t
      if (edge === 64) boundary.set(step + key, h)
      if (edge === 32 && step > addresses[2]) {
        const match = boundary.get(step / 2 + key)
        if (match === undefined) throw Error('Open seam at ' + step + key)
        seam = Math.max(seam, Math.abs(h - match))
        joints++
      }
    }
    // Sample both triangle orientations away from the diagonal. Use the
    // renderer's actual index buffer, independent of the contact algorithm.
    if (step === addresses[2])
      for (let i = 0; i < index.count; i += 3) {
        const a = base + 3 * index.getX(i),
          b = base + 3 * index.getX(i + 1),
          c = base + 3 * index.getX(i + 2)
        const at = (k) => (output[a + k] + output[b + k] + 2 * output[c + k]) / 4
        if (test(at(0), at(1), at(2))) triangles++
      }
  }
  // Probe each district's actual anchor pixels against index-buffer
  // triangles captured above. Check both orientations and collapsed cells,
  // independent of the height shader's choice of ring or diagonal.
  function rootContact() {
    const blocks = ship.parent.getObjectByName('Valley settlements')
    const visible = blocks.children.filter((q) => q.isGroup && q.visible)
    const target = blocks.children.find((q) => q.material?.defines?.BOUGH).material.uniforms.anchors
      .value.renderTarget
    const rgb = new Uint8Array(4 * target.width * target.height)
    renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, rgb)
    const cross = (a, b, c, d) => a * d - b * c
    function height(s, t) {
      for (let i = 0; i < addresses.length; i += 3) {
        const span = addresses[i + 2]
        const x = Math.floor(s / span) - Math.floor(focus.x / span) - addresses[i] + 16
        const z = Math.floor(t / span) - Math.floor(focus.z / span) - addresses[i + 1] + 16
        if (x < -1 || x >= 32 || z < -1 || z >= 32) continue
        for (let u = Math.max(0, x); u < 32 && u <= x + 1; u++) {
          for (let v = Math.max(0, z); v < 32 && v <= z + 1; v++) {
            for (const tri of [0, 3]) {
              const face = 6 * (v * 32 + u) + tri
              const offset = (j) => i * position.count + 3 * index.getX(face + j)
              const a = offset(0),
                b = offset(1),
                c = offset(2)
              const x = output[a],
                y = output[a + 2]
              const ux = output[b] - x,
                uy = output[b + 2] - y
              const vx = output[c] - x,
                vy = output[c + 2] - y
              const area = cross(ux, uy, vx, vy)
              if (!area) continue
              const l = cross(s - x, t - y, vx, vy) / area
              const r = cross(ux, uy, s - x, t - y) / area
              if (Math.min(l, r, 1 - l - r) < -1e-7) continue
              return (1 - l - r) * output[a + 1] + l * output[b + 1] + r * output[c + 1]
            }
          }
        }
      }
      throw Error('Open triangle under tree at ' + [s, t])
    }
    let count = 0,
      max = 0,
      worst = null,
      recovered
    for (const sector of visible) {
      const shade = sector.userData.shade
      const data = shade.instanceMatrix.array
      const offset = shade.material.uniforms.firstSite.value
      for (let i = 0; i < shade.count; i++) {
        const s = Math.fround(-sector.position.x - data[16 * i + 12])
        const t = -data[16 * i + 14]
        const sapling = Math.abs(s - 2427.2395) < 0.004 && Math.abs(t + 2542.28345) < 0.004
        if (!sapling && i % 4 !== 0 && Math.max(Math.abs(s - focus.x), Math.abs(t - focus.z)) > 256)
          continue
        const at = (offset + i) * 4
        const drawn = (rgb[at] + rgb[at + 1] * 256 + rgb[at + 2] * 65536) / 4096
        const ground = height(s, t)
        if (sapling) recovered = drawn
        count++
        const delta = Math.abs(drawn - ground)
        if (delta > max) {
          max = delta
          worst = { s, t, ground, drawn }
        }
      }
    }
    return { count, max, worst, recovered }
  }
  return {
    anchors: remote ? null : rootContact(),
    s: focus.x,
    t: focus.z,
    rate: trip.rate,
    remote,
    vertices,
    triangles,
    joints,
    seam,
    relief,
    max,
    rms: Math.sqrt(sum / (vertices + triangles)),
  }
}

await review('surface-feedback', async (page, out, errors) => {
  const { advance, press, stop } = await captain(page, out, errors)
  page.setDefaultTimeout(20000)
  const samples = []
  async function measure(label, remote = false) {
    const sample = await page.evaluate(checkSurface, remote)
    samples.push({ label, ...sample })
    console.log(label, sample)
    writeFileSync(out + '/feedback.json', JSON.stringify(samples, null, 2) + '\n')
    assert.ok(sample.vertices > 7000 && sample.triangles > 14000 && sample.joints > 1000)
    assert.ok(sample.seam < 0.001 && sample.max < 0.1)
    if (!remote) assert.ok(sample.anchors.count > 100 && sample.anchors.max < 0.01)
    return sample
  }
  await page.evaluate(() => {
    const gl = lounge.renderer.getContext()
    const original = gl.shaderSource
    gl.shaderSource = function (shader, source) {
      if (source.includes('vec3 chartCell(') && source.includes('vPoint = vec3')) {
        window.terrainSource = source
        gl.shaderSource = original
      }
      return original.call(this, shader, source)
    }
    lounge.passage.enter('load')
  })
  await page.setInputFiles('#trip-import', 'docs/scout/freight/02-free-flight.json')
  await page.waitForSelector('#quadrant')
  await page.evaluate(() => {
    lounge.passage.trip.clock.frameDelta = () => 0
  })
  await advance(0)
  const before = await measure('Cruise')
  await advance(0.25)
  const after = await measure('Cruise 20x')
  assert.ok(after.rate === 20 && after.s - before.s > 100)
  await press('e')
  await page.evaluate(() => lounge.walk.releaseMouse())
  await stop('Scout bay')
  await page.waitForSelector('#ladder:has-text("Launch the Lark")')
  await press('e')
  await page.waitForSelector('body.flying #sortie')
  await advance(11)
  for (const [label, s, t] of [
    ['Wrap SW', 151551.75, -8192.25],
    ['Wrap NE', 151552.25, -8191.75],
    ['Sapling', 6267.24, -2542.28],
    ['Orchard', 302206, -2511],
    ['Steep ridge', 150528, 4096],
    ['High chart coordinates', 300032, -12288],
    ['Return after teleport', 151551.75, -8192.25],
  ]) {
    await page.evaluate(
      ({ s, t }) => {
        const {
          flight: f,
          passage: { trip },
        } = lounge
        if (f.phase !== 'flying' || trip.raid || f !== trip.sortie)
          throw Error('Expected free flight')
        const a = trip.ship
        a.s = 151552
        a.t = 2688
        a.altitude = trip.heightAt(a.s, a.t) + 600
        f.position
          .set(a.s - s, trip.heightAt(s, t) + 120 - a.altitude, a.t - t)
          .applyQuaternion(f.carrier.toChart.clone().invert())
      },
      { s, t },
    )
    await advance(0)
    const fix = await measure(label)
    assert.ok(Math.hypot(fix.s - s, fix.t - t) < 0.001)
    if (label === 'Sapling') assert.ok(Math.abs(fix.anchors.recovered - 591.0553) < 0.15)
    else if (label !== 'Orchard') assert.ok(fix.relief > 5)
    if (label === 'Wrap NE') assert.ok((await measure('Remote carrier', true)).relief > 5)
  }
})
