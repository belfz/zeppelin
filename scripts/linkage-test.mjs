import { runningGear } from '../src/passage/running-gear.js'

// Exercise the shipping vertex transform on the GPU, including the phase
// offset on the far side of the engine. These points are the joint centres
// in the Blender line-up. Read positions back in metres, before projection.
export async function linkageTest(page) {
  const result = await page.evaluate((source) => {
    const { T, renderer } = lounge
    const samples = []
    for (const sign of [-1, 1]) {
      samples.push(
        [-7.486, 1.155, sign, 1, -7.9], // pin on the second driver
        [-7.486, 1.155, sign, 2, 0], // parallel coupling rod
        [-7.486, 1.155, sign, 3, 0], // large end of the connecting rod
        [-2.992, 1.155, sign, 3, 0], // its small end
        [-2.992, 1.155, sign, 4, 0], // centre of the sliding block
        [-1.146, 1.155, sign, 4, 0], // piston tip
      )
    }
    samples.push([0.66, 0.885, 1, 5, 0], [-4, -0.94, 1, 6, 0])
    const width = samples.length
    const geo = new T.BufferGeometry()
    geo.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        samples.flatMap((s) => s.slice(0, 3)),
        3,
      ),
    )
    geo.setAttribute(
      '_stroke',
      new T.Float32BufferAttribute(
        samples.map((s) => s[3]),
        1,
      ),
    )
    geo.setAttribute(
      '_pin',
      new T.Float32BufferAttribute(
        samples.map((s) => s[4]),
        1,
      ),
    )
    const mat = new T.ShaderMaterial({
      uniforms: { advance: { value: 0 }, paddle: { value: 0 } },
      vertexShader:
        source +
        `
       varying vec3 joint;
       void main(){
         vec3 p=position,n=vec3(0.,1.,0.);
         moveLinkage(p,n);
         joint=p;
         gl_Position=vec4((float(gl_VertexID)+.5)*2./${width}.-1.,0.,0.,1.);
         gl_PointSize=1.;
       }`,
      fragmentShader: 'varying vec3 joint; void main(){gl_FragColor=vec4(joint,1.);}',
    })
    const points = new T.Points(geo, mat)
    points.frustumCulled = false
    const scene = new T.Scene()
    scene.add(points)
    const camera = new T.Camera()
    const previous = renderer.getRenderTarget()
    const target = new T.WebGLRenderTarget(width, 1, { type: T.FloatType, depthBuffer: false })
    const data = new Float32Array(4 * width)
    let max = 0
    function compare(a, b) {
      const delta = Math.abs(a - b)
      if (!(delta < 0.001)) throw Error('Running gear out of tolerance: ' + a + ' vs ' + b)
      max = Math.max(max, delta)
    }
    try {
      renderer.setRenderTarget(target)
      for (let i = 0; i < 48; i++) {
        const turn = (i * Math.PI) / 24
        const advance = 1781 + turn * 0.93
        mat.uniforms.advance.value = advance
        mat.uniforms.paddle.value = -turn
        renderer.render(scene, camera)
        renderer.readRenderTargetPixels(target, 0, 0, width, 1, data)
        const joint = (i) => new T.Vector3().fromArray(data, i * 4)
        for (const offset of [0, 6]) {
          const crank = joint(offset),
            crosshead = joint(offset + 4)
          compare(crank.distanceTo(joint(offset + 1)), 0)
          compare(crank.distanceTo(joint(offset + 2)), 0)
          compare(crosshead.distanceTo(joint(offset + 3)), 0)
          compare(crosshead.y, 1.155)
          compare(crank.distanceTo(crosshead), 4.494)
          if (joint(offset + 5).x < -2.006) throw Error('Piston left the cylinder')
          const angle = -advance / 0.93 + (offset ? 0 : Math.PI / 2)
          compare(crank.x, -7.9 + 0.414 * Math.cos(angle))
          compare(crank.y, 1.155 + 0.414 * Math.sin(angle))
        }
        compare(joint(12).y, 0.885 - 0.66 * Math.sin(advance / 0.66))
        compare(joint(13).x, -4 - 3.65 * Math.sin(turn))
        compare(joint(13).y, 2.71 - 3.65 * Math.cos(turn))
      }
    } finally {
      renderer.setRenderTarget(previous)
      target.dispose()
      mat.dispose()
      geo.dispose()
    }
    return { poses: 48, maxErrorMm: +(max * 1000).toFixed(4) }
  }, runningGear)
  console.log('GPU rod, crankpin, crosshead, piston, trailing wheel and paddle check', result)
}
