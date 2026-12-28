import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Two per saloon and five along alternating sides of the hold frames.
// The origin is at the rotating reflector, in local ship coordinates.
const mounts = [-1, 1].flatMap((side) => [-54, -39].map((x) => [x, -13.37, side * 9]))
for (let i = 0; i < 5; i++) mounts.push([-17 + i * 10, -10.48, i % 2 ? 3 : -3])

export function beacons(ship) {
  const part = []
  function drum(radius, y, h, color) {
    const g = new T.CylinderGeometry(radius, radius, h, 24).translate(0, y, 0)
    const rgb = new T.Color(color)
    const colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    part.push(g)
  }
  drum(0.16, 0.18, 0.17, 0x263244)
  drum(0.18, 0.107, 0.04, 0xcba365)
  drum(0.14, 0, 0.2, 0x94161c)
  for (let i = -1; i <= 1; i++) drum(0.146, i * 0.045, 0.013, 0xc52927)
  drum(0.15, -0.11, 0.03, 0x32353a)
  const base = new T.InstancedMesh(
    mergeGeometries(part),
    new T.MeshStandardMaterial({ vertexColors: true }),
    mounts.length,
  )
  // A red glass sleeve and the much brighter moving lens share a draw.
  // Change the visible arc, rather than flashing the whole lamp on and off.
  const sleeve = new T.CylinderGeometry(0.149, 0.149, 0.174, 48, 1, true)
  const lens = new T.SphereGeometry(1, 20, 12).scale(0.048, 0.076, 0.064).translate(0.131, 0, 0)
  const red = new T.Color(1.7, 0.008, 0.003)
  const hot = new T.Color(4, 0.18, 0.025)
  for (const geometry of [sleeve, lens]) {
    const position = geometry.attributes.position
    const values = new Float32Array(position.count * 3)
    const color = new T.Color()
    for (let i = 0; i < position.count; i++) {
      const beam = geometry === lens ? 1 : Math.max(0, position.getX(i) / 0.149) ** 8
      color
        .copy(red)
        .lerp(hot, beam)
        .toArray(values, i * 3)
    }
    geometry.setAttribute('color', new T.BufferAttribute(values, 3))
  }
  const rotors = new T.InstancedMesh(
    mergeGeometries([sleeve, lens]),
    new T.MeshBasicMaterial({ vertexColors: true }),
    mounts.length,
  )
  const temp = new T.Object3D()
  mounts.forEach((v, i) => base.setMatrixAt(i, new T.Matrix4().makeTranslation(...v)))
  ship.add(base, rotors)
  rotors.frustumCulled = false
  rotors.visible = false
  const uniform = { value: mounts.map((v) => new T.Vector4(...v, 0)) }
  const alarm = { value: false }
  function update(time) {
    alarm.value = rotors.visible = time !== null
    if (!alarm.value) return
    uniform.value.forEach((m, i) => {
      m.w = time * 4.4 + i * 1.6
      temp.position.copy(m)
      temp.rotation.y = -m.w
      temp.updateMatrix()
      rotors.setMatrixAt(i, temp.matrix)
    })
    rotors.instanceMatrix.needsUpdate = true
  }
  return { update, uniforms: { beacon: uniform, alarm } }
}

// One bounded loop only during a raid. Apply the beam to the same materials
// as the normal fixture grid without adding scene lights or shadow passes.
export const beaconUniforms = `
uniform bool alarm;
uniform vec4 beacon[${mounts.length}];
`
export const redSweep = `
if(alarm){
  bool saloon=shipPosition.x < -29.;
  if((saloon && abs(shipPosition.z)>5.8 && shipPosition.y>-16.25) || !saloon){
    for(int i=0;i<${mounts.length};i++){
      vec4 lamp=beacon[i];
      vec3 delta=shipPosition-lamp.xyz;
      float d2=dot(delta,delta);
      if(d2>144.)continue;
      vec2 axis=vec2(cos(lamp.w),sin(lamp.w));
      float cone=smoothstep(.70,.99,dot(axis,normalize(delta.xz+vec2(.0001))));
      vec3 red=vec3(1.,.026,.009)*(1.-smoothstep(64.,144.,d2))/(1.+d2);
      directLight.direction=mat3(viewMatrix)*mat3(shipWorld)*normalize(-delta);
      directLight.color=red*(saloon?16.:46.)*(.17+cone);
      RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
      reflectedLight.indirectDiffuse+=material.diffuseColor*red*(.84+cone*2.7);
    }
  }
}
`
