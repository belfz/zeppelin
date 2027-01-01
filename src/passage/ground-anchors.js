import * as T from 'three'
import { groundPosts } from './ground-patches.js'
import { localGround } from './local-window.js'
import { groundStep } from './relief.js'
import { shelfShape } from './shelf-window.js'

const rootHeight = /* glsl */ `
  ${groundPosts}
  ${shelfShape}
  float postY(vec2 st){
    float h=chartHeight(st,highFocus.xz)+groundLift(st);
    vec2 d=abs(st-highFocus.xz);
    float edge=max(d.x,d.y);
    if(bankActive && edge<bankEnd) h+=shorePost(st,edge);
    return h;
  }
  float wedge(vec2 a,vec2 b){return a.x*b.y-a.y*b.x;}
  bool containsRoot(vec2 p,vec2 a,vec2 b,vec2 c,out vec3 weights){
    vec2 ab=b-a, ac=c-a;
    float area=wedge(ab,ac);
    if(area<=0.)return false;
    vec2 uv=vec2(wedge(p-a,ac),wedge(ab,p-a))/area;
    weights=vec3(1.-uv.x-uv.y,uv);
    return min(weights.x,min(uv.x,uv.y))>=-0.00001;
  }
  float rootY(vec2 st){
    // Outer edges are snapped to an even address at the next level.
    vec2 focus=highFocus.xz;
    float span=${groundStep}.;
    for(int r=0;r<8;r++){
      vec2 centre=floor(focus/(2.*span))*(2.*span);
      vec2 delta=st-centre;
      if(max(delta.x,delta.y)<64.*span && min(delta.x,delta.y)>=-64.*span)break;
      span*=2.;
    }
    // Only odd posts move, and always towards the lower even neighbour.
    // Usually the first cell contains the point. In the seam check up to
    // three adjacent cells within its parent, skipping collapsed faces.
    vec2 cell=floor(st/span);
    vec2 high=floor(cell*.5)*2.+1.;
    for(int i=0;i<4;i++){
      vec2 p=cell+vec2(i&1,i>>1);
      if(any(greaterThan(p,high)))continue;
      vec2 a=groundPost(p,span,focus);
      vec2 b=groundPost(p+vec2(1.,0.),span,focus);
      vec2 c=groundPost(p+vec2(0.,1.),span,focus);
      vec3 weights;
      if(!containsRoot(st,a,b,c,weights)){
        a=groundPost(p+1.,span,focus);
        if(!containsRoot(st,a,c,b,weights))continue;
        weights.yz=weights.zy;
      }
      return dot(weights,vec3(postY(a),postY(b),postY(c)));
    }
    return postY(st);
  }
`

const width = 512
export const anchorLookup = /* glsl */ `
  uniform int firstSite;
  uniform highp sampler2D anchors;
  float anchorY(int id) {
    vec3 rgb=texelFetch(anchors,ivec2(id%${width},id/${width}),0).rgb;
    return dot(rgb,vec3(1.,256.,65536.))*(255./4096.);
  }
`

function selectBatch(renderer, scene, camera, geometry, material) {
  if (!material.uniforms?.firstSite) return
  material.uniforms.firstSite.value = this.userData.firstSite
  material.uniformsNeedUpdate = true
}

// One exact root per site in active districts. The point pass shares the
// existing local height maps and relief. RGB8 stores 0..4096 m with <1 mm
// error without requiring renderable float textures or a CPU readback.
export function groundAnchors(renderer, uniforms, sectors) {
  if (!renderer) return () => {}
  const count = sectors.reduce((n, sector) => n + sector.userData.shade.count, 0)
  const height = Math.max(1, Math.ceil(count / width))
  const target = new T.WebGLRenderTarget(width, height, {
    depthBuffer: false,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  target.texture.name = 'Alpine root heights'
  uniforms.anchors.value = target.texture
  const positions = new Float32Array(count * 2)
  const indices = new T.BufferAttribute(new Uint32Array(count), 1).setUsage(T.DynamicDrawUsage)
  const visible = new Uint8Array(sectors.length)
  let start = 0
  for (const sector of sectors) {
    const ground = sector.userData.shade
    const src = ground.instanceMatrix.array
    ground.material.uniforms.firstSite = { value: start }
    for (const mesh of sector.children)
      if (mesh.userData.firstSite !== undefined) {
        mesh.userData.firstSite += start
        mesh.onBeforeRender = selectBatch
      }
    for (let i = 0; i < ground.count; i++) {
      positions[start * 2] = -sector.position.x - src[i * 16 + 12]
      positions[start * 2 + 1] = -src[i * 16 + 14]
      start++
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(positions, 2))
  // gl_VertexID supplies a fixed viewport address. Skip 3D bounds.
  geo.boundingSphere = new T.Sphere()
  geo.setIndex(indices)
  geo.setDrawRange(0, 0)
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      uniform sampler2D relief;
      uniform vec4 atlas;
      ${localGround}
      ${rootHeight}
      varying vec3 code;
      void main(){
        float n=floor(rootY(position.xy)*4096.+.5);
        code=mod(floor(n/vec3(1.,256.,65536.)),256.)/255.;
        vec2 pixel=vec2(gl_VertexID%${width},gl_VertexID/${width});
        gl_Position=vec4((pixel+.5)*2./vec2(${width}.,${height}.)-1.,0.,1.);
        gl_PointSize=1.;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 code;
      void main(){gl_FragColor=vec4(code,1.);}
    `,
  })
  const camera = new T.Camera()
  const scene = new T.Scene()
  const points = new T.Points(geo, material)
  points.frustumCulled = false
  scene.add(points)
  let lastInfo = null
  const here = new T.Vector3(),
    carrier = new T.Vector3()
  return () => {
    const focus = uniforms.highFocus.value,
      other = uniforms.carrierFocus.value
    // The renderer replaces info on context restoration. Redraw even if
    // the ship was moored. Pitch, yaw, altitude and camera orbit alone
    // have no bearing on the lattice.
    if (
      lastInfo === renderer.info &&
      here.x === focus.x &&
      here.z === focus.z &&
      carrier.z === other.z &&
      (!other.z || carrier.equals(other))
    )
      return
    let changed = false
    for (let i = 0; i < sectors.length; i++) {
      const active = +sectors[i].visible
      if (visible[i] !== active) changed = true
      visible[i] = active
    }
    if (changed) {
      let used = 0
      for (const sector of sectors)
        if (sector.visible) {
          const ground = sector.userData.shade
          const base = ground.material.uniforms.firstSite.value
          for (let i = 0; i < ground.count; i++) indices.array[used++] = base + i
        }
      geo.setDrawRange(0, used)
      if (used) {
        indices.clearUpdateRanges()
        indices.addUpdateRange(0, used)
        indices.needsUpdate = true
      }
    }
    if (geo.drawRange.count) {
      const previous = renderer.getRenderTarget()
      const face = renderer.getActiveCubeFace()
      const level = renderer.getActiveMipmapLevel()
      try {
        renderer.setRenderTarget(target)
        renderer.render(scene, camera)
      } finally {
        renderer.setRenderTarget(previous, face, level)
      }
    }
    here.copy(focus)
    carrier.copy(other)
    lastInfo = renderer.info
  }
}
