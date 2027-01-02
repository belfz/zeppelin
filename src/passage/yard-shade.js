import * as T from 'three'

// The fields share a single 8-bit imprint. Project the actual rail cars,
// roof ribs and mast trusses onto the flat yard along the active solar or lunar ray.
// It survives changes to the ship frame and can sit still for many seconds.
const size = new T.Vector2(704, 384)
const tile = new T.Vector2(64, 0)
export const yardSample = /* glsl */ `
  uniform sampler2D fieldMask;
  uniform vec4 fieldSite;
  vec2 yardFrame(vec2 p){
    vec2 d = fieldSite.xy-p;
    return vec2(dot(d,fieldSite.zw),dot(d,vec2(-fieldSite.w,fieldSite.z)));
  }
  float groundShadow(vec2 yardPos){
    vec2 uvYard = (yardPos-vec2(${tile.x}.,0.)) / vec2(${size.x}.,${size.y}.) + .5;
    float edgeYard=max(abs(uvYard.x-.5),abs(uvYard.y-.5));
    float fadeYard = 1.-smoothstep(.465,.5,edgeYard);
    return texture2D(fieldMask,uvYard).r * fadeYard;
  }
`

export function yardShade(renderer, uniforms, fields) {
  const scale = Math.min(1, renderer.capabilities.maxTextureSize / 2048)
  const target = new T.WebGLRenderTarget(2048 * scale, 1024 * scale, {
    format: T.RedFormat,
    depthBuffer: false,
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
  })
  target.texture.name = 'Mast yard shadows'
  uniforms.fieldMask.value = target.texture
  const scene = new T.Scene()
  scene.background = new T.Color(0)
  const camera = new T.Camera()
  const slope = new T.Vector2()
  const stamp = new T.ShaderMaterial({
    uniforms: {
      shear: { value: slope },
      box: { value: size },
      origin: { value: tile },
    },
    depthWrite: false,
    depthTest: false,
    side: T.DoubleSide,
    vertexShader: `
      uniform vec2 shear, box, origin;
      varying float y;
      void main(){
        vec3 p = (modelMatrix * instanceMatrix * vec4(position,1.)).xyz;
        y = p.y;
        vec2 st = p.xz + shear * (p.y+.27);
        gl_Position = vec4((st-origin)*2./box,0.,1.);
      }
    `,
    fragmentShader: `
      varying float y;
      void main(){
        if(y<.028)discard;
        gl_FragColor = vec4(1.);
      }
    `,
  })
  for (const field of fields) {
    const base = new T.Group()
    const tower = new T.Group()
    const gear = new T.Group()
    scene.add(base)
    base.add(tower, gear)
    for (const [source, group] of [
      [field.root, base],
      [field.frame, tower],
      [field.rampGroup, gear],
    ]) {
      for (const node of source.children) {
        // Stamp the solid body. Pins, rails and rods are below the
        // resolution of a shadow texel at the service sheds.
        if (!node.isInstancedMesh || node.material.isMeshBasicMaterial || node.userData.fitting)
          continue
        const proxy = new T.InstancedMesh(node.geometry, stamp, node.count)
        proxy.instanceMatrix = node.instanceMatrix
        proxy.frustumCulled = false
        group.add(proxy)
      }
    }
    field.shadow = { base, tower, gear }
  }
  let previous
  const next = new T.Vector2()
  return (field, { solar, lunar }) => {
    const lamp = solar > 0 || !lunar ? uniforms.lamp.value : uniforms.moonbeam.value
    if (!field) {
      uniforms.fieldSite.value.set(0, 0, 0, 0)
      return
    }
    const {
      m,
      frame,
      shadow: { tower, gear },
    } = field
    const { s, t } = m.axis
    uniforms.fieldSite.value.set(m.s, m.t, s, t)
    next.set(lamp.x * s + lamp.z * t, lamp.z * s - lamp.x * t).divideScalar(Math.max(0.15, lamp.y))
    if (
      field === previous &&
      gear.visible === field.rampGroup.visible &&
      Math.abs(tower.position.y - frame.position.y) < 0.075 &&
      next.distanceToSquared(slope) < 0.000003
    )
      return
    gear.visible = field.rampGroup.visible
    slope.copy(next)
    tower.position.y = frame.position.y
    for (const yard of fields) yard.shadow.base.visible = yard === field
    previous = field
    const saved = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(saved)
  }
}
