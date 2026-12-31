import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { bridgeShade } from '../src/passage/bridge.js'

// Compare the shipping shader with a 10 cm ray march through the model's
// cross section. The reference intentionally uses its own dimensions so
// a change to the arch mesh or materials needs an independent check.
export async function projectionTest(page, folder) {
  const log = await page.evaluate((source) => {
    const { T, renderer } = lounge
    const uniforms = {
      lamp: { value: new T.Vector3() },
      span: { value: new T.Vector4() },
      bridge: { value: new T.Vector4() },
      railCut: { value: new T.Vector2() },
    }
    const width = 108,
      height = 256
    const mat = new T.ShaderMaterial({
      uniforms,
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:
        `
       uniform vec3 lamp;
       uniform vec4 bridge,span;
       const float vShadow=1.,solar=1.;
       float stroke(float d,float halfWidth,float pixel){
         return smoothstep(-pixel,pixel,d+halfWidth)-smoothstep(-pixel,pixel,d-halfWidth);
       }
       ` +
        source +
        `
       void main(){
         float k=bridge.z;
         vec2 p=gl_FragCoord.xy+vec2(486.,-128.);
         vec2 local=mat2(k,1.,1.,-k)*p*inversesqrt(1.+k*k);
         float result=railwayShade(local,46.,.1);
         gl_FragColor=vec4(result,0.,0.,1.);
       }`,
    })
    const geometry = new T.PlaneGeometry(2, 2),
      plane = new T.Mesh(geometry, mat)
    const target = new T.WebGLRenderTarget(width, height, { depthBuffer: false }),
      prior = renderer.getRenderTarget()
    plane.frustumCulled = false
    const scene = new T.Scene(),
      camera = new T.Camera()
    scene.add(plane)
    const results = []
    try {
      renderer.setRenderTarget(target)
      for (const k of [0.8, -0.8]) {
        const steel = k < 0,
          pitch = steel ? 108 : 54,
          scale = Math.hypot(1, k)
        uniforms.span.value.set(0, 1160 / scale, 0, pitch / scale)
        uniforms.bridge.value.set(0, 0, k, 550)
        for (const [a, b] of [
          [0.42, 0],
          [0.6, 0.24],
          [0.2, 0.9],
          [-0.64, 1.35],
          [1.27, -1.23],
          [-0.35, -1.98],
          [0, 2.13],
        ]) {
          uniforms.lamp.value.set((k * a + b) / scale, 1, (a - k * b) / scale).normalize()
          const draw = (engine) => {
            const out = new Uint8Array(4 * width * height)
            uniforms.railCut.value.set(75 - engine, 1160 - 75 - engine)
            renderer.render(scene, camera)
            renderer.readRenderTargetPixels(target, 0, 0, width, height, out)
            return out
          }
          // Compare a hidden train and two positions 20 metres apart at
          // one pixel per metre. Compare the roof only where it projects
          // well clear of the stationary deck.
          const pixels = draw(-120),
            train = draw(540),
            moved = draw(560)
          let bad = 0,
            total = 0,
            dark = 0,
            light = 0,
            roof = 0,
            slip = 0,
            added = 0
          const misses = []
          const march = []
          for (let i = 0; i <= 460; i++) {
            const y = i * 0.1
            const base = 46 - y
            march.push({
              dx: y * a,
              dz: y * b,
              cap: base <= 3.4,
              stone: base >= 11.83,
              top: Math.max(0, 29 - base) ** 2,
            })
          }
          for (let j = 0; j < height; j++)
            for (let i = 0; i < width; i++) {
              const off = (j * width + i) * 4
              const x = i + 0.5 + 486,
                z = j + 0.5 - 128
              if (train[off] < pixels[off] - 30) {
                roof++
                if (i + 20 < width && Math.abs(z + b * 46) > 7.8) {
                  if (Math.abs(moved[off + 4 * 20] - train[off]) > 1) slip++
                  added++
                }
              }
              // Stay clear of contact shade. On steel, compare only the solid
              // piers and deck, since the girder webs cast partial shadows.
              if (Math.abs(z) < 10 || (steel && Math.abs(z + 40 * b) < 6 + 6 * Math.abs(b)))
                continue
              const shade = pixels[off]
              // 189 is halfway between unlit and lit. Ignore penumbra.
              if (Math.abs(shade - 189) < 30) continue
              let hit = false
              for (const h of march) {
                const t = Math.abs(z + h.dz)
                if (h.cap && t < 5.1) {
                  hit = true
                  break
                }
                const u = (x + h.dx) % pitch
                if (steel) {
                  if (h.stone && t < 5.24 && Math.min(u, pitch - u) < 4.26) {
                    hit = true
                    break
                  }
                } else if (t < 4 && (u - pitch * 0.5) ** 2 + h.top > (pitch * 0.428) ** 2) {
                  hit = true
                  break
                }
              }
              if (hit) dark++
              else light++
              if (shade < 189 !== hit) {
                if (misses.length < 3) misses.push([x, z, shade, hit])
                bad++
              }
              total++
            }
          results.push({ k, a, b, total, dark, light, bad, roof, added, slip, misses })
        }
      }
    } finally {
      renderer.setRenderTarget(prior)
      target.dispose()
      mat.dispose()
      geometry.dispose()
    }
    return results
  }, bridgeShade)
  const summary = Object.fromEntries(
    ['total', 'dark', 'light', 'bad', 'roof', 'added', 'slip'].map((k) => [
      k,
      log.reduce((a, b) => a + b[k], 0),
    ]),
  )
  writeFileSync(
    folder + '/projections.json',
    JSON.stringify({ summary, samples: log }, null, 2) + '\n',
  )
  assert.ok(summary.total > 330000 && summary.dark > 18000 && summary.light > 300000)
  assert.ok(summary.added > 1000, 'Could not see the roof beside the deck')
  assert.equal(summary.bad, 0, 'Bridge shadow missed solid span or covered sky')
  assert.equal(summary.slip, 0, 'Projected train did not move with the cab')
  console.log(
    `Matched ${summary.total} light probes and tracked ${summary.added} pixels of train shadow`,
  )
}
