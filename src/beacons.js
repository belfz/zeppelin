import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Two per saloon and five along alternating sides of the hold frames.
// The origin is at the rotating reflector, in local ship coordinates.
const mounts = [-1, 1].flatMap((side) => [-54, -39].map((x) => [x, -13.37, side * 9]))
for (let i = 0; i < 5; i++) mounts.push([-17 + i * 10, -10.48, i % 2 ? 3 : -3])
// The wheelhouse repeater sits between the forward starboard headlining
// battens. Its short socket leaves 1.99 m clear beneath the bottom cap.
const bridge = mounts.length
const roof = -18.51
mounts.push([40.36 - 125, roof - 0.099, -0.805])

export function beacons(ship) {
  function drum(radius, y, h, color) {
    const g = new T.CylinderGeometry(radius, radius, h, 24).translate(0, y, 0)
    const rgb = new T.Color(color)
    const colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    return g
  }
  const housing = mergeGeometries([
    drum(0.16, 0.18, 0.17, 0x263244),
    drum(0.18, 0.107, 0.04, 0xcba365),
    drum(0.14, 0, 0.2, 0x94161c),
    ...[-1, 0, 1].map((i) => drum(0.146, i * 0.045, 0.013, 0xc52927)),
    drum(0.15, -0.11, 0.03, 0x32353a),
  ])
  const finish = new T.MeshStandardMaterial({ vertexColors: true })
  const base = new T.InstancedMesh(housing, finish, mounts.length)
  // Short ceiling sockets in the saloons, pendant stems under the hold girders.
  const pendant = mergeGeometries([
    drum(0.048, 0.5, 1, 0x303743),
    drum(0.077, 0.056, 0.11, 0xb48852),
    drum(0.139, 0.96, 0.10, 0x303743),
  ])
  const stems = new T.InstancedMesh(pendant, finish, mounts.length)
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
  const beacon = { value: mounts.map((v) => new T.Vector3(...v)) }
  const beamAxis = { value: mounts.map(() => new T.Vector3()) }
  const size = (i) => (i === bridge ? 0.3 : 1)
  beacon.value.forEach((p, i) => {
    const s = size(i)
    base.setMatrixAt(i, new T.Matrix4().makeScale(s, s, s).setPosition(p))
    const ceiling = i === bridge ? roof : p.x < -29 ? -13 : -9.3575
    const socket = p.y + 0.26 * s
    stems.setMatrixAt(i, new T.Matrix4().makeScale(s, ceiling - socket, s).setPosition(p.x, socket, p.z))
  })
  ship.add(base, stems, rotors)
  rotors.frustumCulled = false
  rotors.visible = false
  // Aim the reflector slightly down. Compute its axis once per lamp, using
  // the same rotation as the bright face of the glass.
  const tilt = T.MathUtils.degToRad(24)
  const localAxis = new T.Vector3(Math.cos(tilt), -Math.sin(tilt), 0)
  const alarm = { value: false }
  function update(time) {
    alarm.value = rotors.visible = time !== null
    if (!alarm.value) return
    beacon.value.forEach((p, i) => {
      temp.position.copy(p)
      temp.scale.setScalar(size(i))
      temp.rotation.y = -(time * 6.3 + i * 1.6)
      beamAxis.value[i].copy(localAxis).applyQuaternion(temp.quaternion)
      temp.updateMatrix()
      rotors.setMatrixAt(i, temp.matrix)
    })
    rotors.instanceMatrix.needsUpdate = true
  }
  return { update, uniforms: { beacon, beamAxis, alarm } }
}

// One bounded loop only during a raid. Apply the beam to the same materials
// as the normal fixture grid without adding scene lights or shadow passes.
export const beaconUniforms = `
uniform bool alarm;
uniform vec3 beacon[${mounts.length}];
uniform vec3 beamAxis[${mounts.length}];
`
export const redSweep = `
if(alarm){
  #ifdef HELM
    // The ladder continues through the roof to the service walkway.
    bool lit=shipPosition.y<${roof}+.005 && shipPosition.y>-20.65 && abs(shipPosition.z)<1.96;
    const int first=${bridge}, last=${bridge + 1};
    const float power=4.5;
    const vec2 fade=vec2(6.25,25.);
  #else
    bool saloon=shipPosition.x < -29.;
    bool lit=(saloon && abs(shipPosition.z)>5.8 && shipPosition.y>-16.25) || !saloon;
    const int first=0, last=${bridge};
    float power=saloon?16.:46.;
    const vec2 fade=vec2(64.,144.);
  #endif
  if(lit){
    for(int i=first;i<last;i++){
      vec3 delta=shipPosition-beacon[i];
      float d2=dot(delta,delta);
      if(d2>fade.y)continue;
      // A horizontal bearing is undefined directly above and below the lens.
      // Use the full light ray for both the soft cone and surface incidence.
      vec3 ray=delta*inversesqrt(max(d2,.0001));
      float cone=smoothstep(.62,.985,dot(beamAxis[i],ray));
      vec3 red=vec3(1.,.026,.009)*(1.-smoothstep(fade.x,fade.y,d2))/(1.+d2);
      directLight.direction=mat3(viewMatrix)*mat3(shipWorld)*(-ray);
      #ifdef HELM
        // No red bounce on the outside of the double-sided roof and skin.
        red*=.52*smoothstep(0.,.16,dot(directLight.direction,geometryNormal));
      #endif
      directLight.color=red*power*(.13+1.35*cone);
      RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
      reflectedLight.indirectDiffuse+=material.diffuseColor*red*(.70+cone*2.7);
    }
  }
}
`
