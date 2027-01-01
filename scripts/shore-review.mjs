// Run from the repository root. For a matched comparison, run the same
// script with --reference against the previous source and survey.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { review } from './review.mjs'
import { observerAt } from '../src/passage/route.js'

const reference = process.argv.includes('--reference')
const folder = reference ? 'before' : 'after'
// East, south, height ASL, course, orbit left and down, range, target.
const views = [
  ['seeburg', 2000, 0, 2050, 270, 37, 12, 538, [-70, 83, -82]],
  ['valdora', 292000, -900, 2050, 90, 39, 12, 538, [64, 86, 80]],
  ['seeburg-high', 6300, 0, 3600, 270, 40, 19, 560, [-70, 52, -42]],
  ['valdora-high', 294300, 0, 3600, 90, 48, 17, 560, [-70, 52, -42]],
]
if (!reference)
  views.push(
    ['headland', -1450, 2380, 2050, 270, 37, 13, 505, [-58, 73, -61]],
    ['inlet', 289800, 0, 2050, 90, 38, 12, 510, [68, 62, 67]],
    ['west-low', -6800, 8900, 552, 270, 3, 21, 364, [70, 5, 85]],
    ['east-low', 299720, -9630, 930, 90, 53, 17, 430, [-55, -8, -98]],
    ['twin', 63100, 0, 2050, 90, 17, 14, 470, [-10, 52, -52]],
    ['verde', 215500, 0, 2050, 90, -13, 12, 425, [0, 65, 50]],
    ['brunnsee', 93400, 55700, 3150, 90, 31, 15, 505, [-45, 50, -45]],
    ['kronsee', 150900, -97700, 3380, 90, -19, 15, 525, [-45, 50, 45]],
  )

// Hold the camera over a 192 m square on each shore while moving the
// terrain rings beneath it. Use the actual landscape, shader and texture.
function coastRings() {
  const { T, ship, renderer } = lounge
  const scene = new T.Scene()
  const map = ship.parent.getObjectByName('Alpine districts')
  const original = map.children.find((o) => o.material?.uniforms?.packet)
  const surface = new T.Mesh(original.geometry, original.material)
  surface.frustumCulled = false
  scene.add(surface)
  const here = surface.material.uniforms.here.value
  const camera = new T.OrthographicCamera(-96, 96, 96, -96, 0.1, 2000)
  camera.up.set(0, 0, 1)
  const old = renderer.getRenderTarget()
  const centre = here.clone()
  const clear = renderer.getClearColor(new T.Color())
  const alpha = renderer.getClearAlpha()
  const target = new T.WebGLRenderTarget(192, 192)
  const data = new Uint8Array(192 * 192 * 4)
  // Inspect the real coverage term on the rendered grid. Only the final
  // output of the material is replaced, keeping projective interpolation,
  // the sampler and texture coordinates from the shipping water shader.
  const shader = original.material
  const diagnostic = new T.ShaderMaterial({
    uniforms: shader.uniforms,
    vertexShader: shader.vertexShader,
    fragmentShader: shader.fragmentShader.replace(
      '#include <colorspace_fragment>',
      shader.uniforms.bankActive
        ? 'gl_FragColor=vec4(dry,cliff,vBankLift*.25,1.);'
        : 'gl_FragColor=vec4(dry,cliff,0.,1.);',
    ),
  })
  const { terrain } = lounge.passage.trip
  // The isolated mesh travels without the live aircraft. Give each
  // diagnostic patch the matching chart posts, then restore the ship.
  const texture = shader.uniforms.highGround?.value
  const buffer = texture?.image.data.slice()
  const bank = shader.uniforms.bankMap?.value
  const bankBuffer = bank?.image.data.slice()
  const active = shader.uniforms.bankActive
  const enabled = active?.value
  function prepareChart(s, t) {
    if (!texture) return
    const { data, width } = texture.image
    const left = Math.floor(s / 16) - width / 2
    const top = Math.floor(t / 16) - width / 2
    const mask = width - 1
    for (let j = top; j < top + width; j++)
      for (let i = left; i < left + width; i++)
        data[(j & mask) * width + (i & mask)] = T.DataUtils.toHalfFloat(terrain.offset(i, j))
    texture.needsUpdate = true
    if (bank) {
      // The centre can move 340 m away from the aperture. Fill every
      // address of the inspected patch, then check only that aperture.
      active.value = false
      const n = bank.image.width
      const x = Math.floor(s / 3) - n / 2,
        z = Math.floor(t / 3) - n / 2
      for (let j = z; j < z + n; j++)
        for (let i = x; i < x + n; i++)
          bank.image.data[(j & (n - 1)) * n + (i & (n - 1))] = terrain.bank(3 * i, 3 * j)
      bank.needsUpdate = true
    }
  }
  function shoreline(s, t) {
    surface.material = diagnostic
    renderer.clear()
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(target, 0, 0, 192, 192, data)
    surface.material = shader
    let wrong = 0,
      wetRise = 0,
      raised = 0,
      maxLift = 0,
      wet = 0,
      steepness = 0
    for (let row = 0; row < 192; row++)
      for (let col = 0; col < 192; col++) {
        const i = (row * 192 + col) * 4
        const d = terrain.waterline(s + col - 95.5, t - row + 95.5)
        // Allow sub-texel filtering error on either side of the zero.
        if (Math.abs(d) > 0.34 && d > 0 !== data[i] >= 128) wrong++
        const lift = data[i + 2]
        if (lift > 0) raised++
        maxLift = Math.max(maxLift, lift)
        if (d < 0) {
          if (lift) wetRise++
          wet++
          steepness += data[i + 1] / 255
        }
      }
    return {
      wrong,
      wet,
      wetRise,
      raised,
      maxLift: +((4 * maxLift) / 255).toFixed(2),
      steepness: +(steepness / wet).toFixed(3),
    }
  }

  const stats = []
  try {
    renderer.setClearColor(0xff00ff, 1)
    renderer.setRenderTarget(target)
    for (const [s, t, h] of [
      [2950, 2499, 392],
      [-6900, 8730, 392],
      [302400, -3529, 800],
      [299800, -9411, 800],
      [299375, -10875, 800],
      [-350, 10225, 392],
    ]) {
      let reference,
        gaps = 0,
        worst = 0,
        changed = 0,
        worstPass = 0,
        passes = 0
      function draw(x, z) {
        here.set(s + x, h + 150, t + z)
        camera.position.set(x, 500, z)
        camera.lookAt(x, 0, z)
        renderer.clear()
        renderer.render(scene, camera)
        renderer.readRenderTargetPixels(target, 0, 0, 192, 192, data)
        if (!reference) reference = data.slice()
        const start = changed
        passes++
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] === 255 && !data[i + 1] && data[i + 2] === 255) gaps++
          const diff = Math.max(
            Math.abs(data[i] - reference[i]),
            Math.abs(data[i + 1] - reference[i + 1]),
            Math.abs(data[i + 2] - reference[i + 2]),
          )
          worst = Math.max(worst, diff)
          if (diff > 10) changed++
        }
        worstPass = Math.max(worstPass, changed - start)
      }
      // Keep the airship's moving sunlight shadow outside the patch.
      prepareChart(s, t)
      draw(410, 360)
      const coverage = shoreline(s, t)
      for (let step = 3; step < 768; step *= 2) {
        draw(63 * step, 0)
        draw(65 * step, 0)
        draw(-64 * step, 64 * step)
      }
      // Keep the original colour-stability test above, then exercise the
      // intentional displacement separately using the real rise varying.
      const shelf = []
      if (bank) {
        active.value = true
        for (const [x, z] of [
          [0, 0],
          [64, -64],
          [123, 48],
          [189, 0],
          [195, 0],
          [-192, 192],
          [286, -48],
          [337, 0],
          [460, 0],
          [0, 0],
        ]) {
          here.set(s + x, h + 150, t + z)
          camera.position.set(x, 500, z)
          camera.lookAt(x, 0, z)
          shelf.push(shoreline(s, t))
        }
      }
      stats.push({ s, ...coverage, gaps, worst, changed, worstPass, passes, shelf })
    }
  } finally {
    if (texture) {
      texture.image.data.set(buffer)
      texture.needsUpdate = true
    }
    if (bank) {
      bank.image.data.set(bankBuffer)
      bank.needsUpdate = true
      active.value = enabled
    }
    here.copy(centre)
    renderer.setRenderTarget(old)
    renderer.setClearColor(clear, alpha)
    diagnostic.dispose()
    target.dispose()
  }
  return stats
}

// Enclose pitched roofs, eaves and tree crowns in chart coordinates.
// Each patch is bilinear. Its extrema are at the rectangle corners or
// where a rectangle edge crosses a post row or column.
function footprints({ grid, railway, towpath, crossings, posts, masts }) {
  const { T, ship, passage } = lounge
  const blocks = ship.parent.getObjectByName('Valley settlements')
  const { waterline } = passage.trip.terrain
  const box = new T.Box3()
  const transform = new T.Matrix4()
  // The roof shader changes the ridge direction and extends the eaves
  // beyond the indexed templates. Enclose every variant at either angle.
  const eaves = new T.Box3(new T.Vector3(-0.56, -0.9, -0.56), new T.Vector3(0.56, 1.12, 0.56))
  const lots = {
    buildings: 0,
    firs: 0,
    closest: Infinity,
    rails: 0,
    paths: 0,
    crowns: [0, 0, 0, 0],
    dropZones: 0,
    fields: 0,
    viaducts: 0,
  }
  function samples(lo, hi, origin) {
    const points = [lo, hi]
    const first = origin + Math.ceil((lo - origin) / grid.step) * grid.step
    for (let x = first; x < hi; x += grid.step) points.push(x)
    return points
  }
  for (const sector of blocks.children) {
    for (const mesh of sector.children) {
      if (mesh === sector.userData.shade || mesh === sector.userData.roads) continue
      mesh.geometry.computeBoundingBox()
      const envelope = mesh.geometry.attributes.piece ? eaves : mesh.geometry.boundingBox
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, transform)
        box.copy(envelope).applyMatrix4(transform)
        const { min, max } = box
        const east = samples(-sector.position.x - max.x, -sector.position.x - min.x, grid.s)
        const south = samples(-max.z, -min.z, grid.t)
        let close = Infinity,
          far = -Infinity
        for (const s of east)
          for (const t of south) {
            const d = waterline(s, t)
            close = Math.min(close, d)
            far = Math.max(far, d)
          }
        lots.closest = Math.min(lots.closest, close)
        if (close < railway + 6 && far > railway - 6) lots.rails++
        if (close < towpath + 14 && far > towpath - 14) lots.paths++
        if (mesh.material.defines.FIR) {
          lots.firs++
          const s = -sector.position.x - transform.elements[12]
          const t = -transform.elements[14]
          const ratio =
            Math.hypot(transform.elements[0], transform.elements[2]) / transform.elements[5]
          lots.crowns[Number(ratio >= 0.425) + Number(ratio >= 0.546) + Number(ratio >= 0.692)]++
          const width = Math.max(max.x - min.x, max.z - min.z) / 2
          for (const [x, z, k, , left, right] of crossings) {
            if (
              t - z >= left - width &&
              t - z <= right + width &&
              Math.abs(s - x - k * (t - z)) < width * 2 + 9
            )
              lots.viaducts++
          }
          for (const p of posts)
            if (Math.hypot(s - p.s, t - p.t) < p.radius + width) lots.dropZones++
          for (const m of masts) {
            const x = (s - m.s) * m.axis.s + (t - m.t) * m.axis.t
            const z = (t - m.t) * m.axis.s - (s - m.s) * m.axis.t
            if (x > -303 - width && x < 56 + width && Math.abs(z) < 126 + width) lots.fields++
          }
        } else lots.buildings++
      }
    }
  }
  return lots
}

await review(
  'shores/' + folder,
  async (page, out) => {
    await page.evaluate(() => {
      const curtain = [...document.querySelectorAll('style')].find((s) =>
        s.textContent.includes('body > :not(canvas)'),
      )
      curtain.remove()
    })
    // Capture the paper at the moment it passes to the ink layer.
    await page.evaluate(() => {
      const ctx = CanvasRenderingContext2D.prototype
      const draw = ctx.drawImage
      ctx.drawImage = function (canvas, ...args) {
        if (canvas instanceof HTMLCanvasElement && canvas.width === 1080 && canvas.height === 756) {
          window.paper = canvas
          ctx.drawImage = draw
        }
        return draw.call(this, canvas, ...args)
      }
    })
    await page.keyboard.press('1')
    await page.click('#sail')
    await page.waitForSelector('#logbook .strip')
    const save = (name, data) =>
      writeFileSync(out + '/' + name + '.png', Buffer.from(data.split(',')[1], 'base64'))
    const strip = page.locator('#logbook .strip')
    save('chart', await strip.evaluate((c) => c.toDataURL()))
    await strip.screenshot({ path: out + '/normal.png' })
    await strip.evaluate((c) => c.getContext('2d').drawImage(window.paper, 0, 0))
    await strip.screenshot({ path: out + '/paper.png' })
    await page.click('[data-action=start]')
    await page.keyboard.press('1')
    await page.addStyleTag({ content: 'body > :not(canvas) {display:none!important}' })
    await page.evaluate(() => {
      const {
        passage: { trip },
        controls,
      } = lounge
      trip.pause(true)
      trip.steps = 60 * 200
      trip.elapsed = 2470
      trip.skySeed = 1936
      controls.enableDamping = false
    })
    save(
      'shelf',
      await page.evaluate(() =>
        lounge.ship.getObjectByName('Helm_navigation_chart').material.map.image.toDataURL(),
      ),
    )
    async function still([name, s, t, altitude, heading, left, down, range, target]) {
      const ship = { s, t, altitude, heading, pitch: 0, roll: 0 }
      const result = await page.evaluate(
        async (opts) => {
          const {
            passage: { trip },
            camera,
            controls,
          } = lounge
          const { ship, eye, left, down, range, target } = opts
          Object.assign(trip.ship, ship)
          trip.clock.utcMs = Date.UTC(1936, 5, 1, 9, 15)
          trip.clock.setObserver(eye)
          const az = (left * Math.PI) / 180,
            tilt = (down * Math.PI) / 180
          controls.target.fromArray(target)
          camera.position
            .set(Math.cos(az) * Math.cos(tilt), Math.sin(tilt), -Math.sin(az) * Math.cos(tilt))
            .multiplyScalar(range)
            .add(controls.target)
          controls.update()
          for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame)
          return {
            range: camera.position.distanceTo(controls.target),
            terrain: trip.terrain.elevation(ship.s, ship.t),
          }
        },
        { ship, eye: observerAt(ship), left, down, range, target },
      )
      console.log(
        name,
        Math.round(altitude - result.terrain),
        'm AGL',
        Math.round(result.range),
        'm orbit',
      )
      assert.ok(altitude > result.terrain + 25)
      await page.screenshot({ path: out + '/' + name + '.jpg', quality: 94 })
    }
    for (const pose of views) await still(pose)
    if (reference) return
    const { grid, railway, towpath } = await import('../src/passage/relief.js')
    const { crossings } = await import('../src/passage/wayside.js')
    const { outposts } = await import('../src/passage/drop/outposts.js')
    const { masts } = await import('../src/passage/mooring.js')
    const lots = await page.evaluate(footprints, {
      grid,
      railway,
      towpath,
      crossings,
      posts: Object.values(outposts).map((p) => p.site),
      masts: Object.values(masts),
    })
    console.log('Footprints', lots)
    assert.ok(lots.buildings && lots.firs && lots.closest > 0)
    assert.equal(lots.rails + lots.paths, 0)
    assert.equal(lots.viaducts + lots.fields + lots.dropZones, 0)
    assert.ok(lots.crowns.every((count) => count > 0))
    const rings = await page.evaluate(coastRings)
    console.log('Shore patches', rings)
    for (const patch of rings) {
      assert.equal(patch.wrong, 0)
      assert.ok(patch.wet > 1000 && patch.wet < 192 * 192 - 1000)
      if (patch.s === 2950 || patch.s === 302400) assert.ok(patch.steepness < 0.18)
      if (patch.s === 299375 || patch.s === -350) assert.ok(patch.steepness > 0.62)
      assert.equal(patch.gaps, 0)
      // Allow subpixel shading and interpolation differences on the coarsest ring.
      assert.ok(patch.worstPass < 0.001 * 192 * 192)
      if (!reference) {
        assert.equal(patch.shelf.length, 10)
        const first = patch.shelf[0]
        assert.ok(first.raised > 230 && first.maxLift > 0.3)
        assert.deepEqual(patch.shelf.at(-1), first)
        assert.equal(patch.shelf.at(-2).raised, 0)
        for (const view of patch.shelf) {
          assert.equal(view.wrong, 0)
          assert.equal(view.wetRise, 0)
        }
      }
    }
  },
  { viewport: { width: 1600, height: 1000 } },
)
