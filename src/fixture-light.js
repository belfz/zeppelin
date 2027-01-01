import * as T from 'three'
import { cabinSurface } from './cabin-spill.js'
import { holdFixture, holdBounce } from './hold-light.js'
import { serviceFixture, serviceBounce } from './service-light.js'
import { saloonFixture, saloonBounce } from './saloon-light.js'
import { bridgeFixture, bridgeBounce } from './bridge-light.js'

// Rasterise the deck plan once. A tile contains up to four one-based indices,
// independent of the camera and electrical state. Index zero is unoccupied.
// The lower control car overlaps the service keel and uses a separate layer.
const scale = 8
const width = 144 * scale
const height = 36 * scale
const left = 35 - 125

export function fixtureGrid({ fixtures, rooms }) {
  const slots = new Uint16Array(width * height * 2 * 4)
  const distances = new Float32Array(slots.length).fill(Infinity)
  const zone = (x, z) => rooms.findIndex(([a, b, c, d]) => x + 125 >= a && x + 125 < b && z >= c && z < d)
  // The cabin bulkheads stop short of both ends of A Deck. The overhead
  // globes at either end reach across the open carpet and top stair.
  const crossAisle = x => (x >= 64 && x < 68) || (x >= 90 && x < 94)
  fixtures.forEach(({ position: [x, y, z], reach }, i) => {
    const lower = y < -17 || (x + 125 >= 64 && x + 125 <= 94 && y < -16.24)
    const room = zone(x, z)
    const open = y > -13.5 && crossAisle(x + 125)
    const col = Math.floor((x - left) * scale)
    const row = Math.floor((z + 18) * scale)
    const radius = Math.ceil(reach * scale)
    for (let u = Math.max(0, col - radius); u <= Math.min(width - 1, col + radius); u++) {
      for (let v = Math.max(0, row - radius); v <= Math.min(height - 1, row + radius); v++) {
        const px = left + (u + 0.5) / scale
        const pz = (v + 0.5) / scale - 18
        const d2 = (px - x) ** 2 + (pz - z) ** 2
        // The enclosed B Deck kitchen shares an elevation with the landing.
        // Cut the light field at the partition rather than bleeding up to A Deck.
        if (lower && x + 125 >= 64 && (z < -1.6) !== (pz < -1.6)) continue
        if (d2 > reach * reach) continue
        if (!lower && zone(px, pz) !== room && !(open && crossAisle(px + 125))) continue
        const offset = ((v + (lower ? height : 0)) * width + u) * 4
        let k = offset + 3
        if (d2 >= distances[k]) continue
        while (k > offset && d2 < distances[k - 1]) {
          distances[k] = distances[k - 1]
          slots[k] = slots[k - 1]
          k--
        }
        distances[k] = d2
        slots[k] = i + 1
      }
    }
  })
  return new T.DataTexture(slots, width, 2 * height, T.RGBAIntegerFormat, T.UnsignedShortType)
}

export function fixtureLight(plan, circuits) {
  const cells = fixtureGrid(plan)
  cells.needsUpdate = true
  const values = new Float32Array(16 * (plan.fixtures.length + 1))
  const table = new T.DataTexture(values, 4, plan.fixtures.length + 1, T.RGBAFormat, T.FloatType)
  const workLamps = []
  const pendants = []
  let scoutLamp
  for (const [index, f] of plan.fixtures.entries()) {
    const start = 16 * (index + 1)
    if (f.id === 'emergency-143-0') scoutLamp = start + 14
    const workSlot = f.circuit === 'cargo' ? workLamps.push(f) : 0
    if (workSlot && f.id.startsWith('emergency-') && f.position[0] >= -12 && f.position[0] <= 13) {
      // Keep the shared deck description and XY light grid fixed when
      // the yard retracts these six drops.
      const lamp = { ...f, position: [...f.position] }
      workLamps[workSlot - 1] = lamp
      pendants.push({ start, lamp, f })
    }
    values.set(
      [
        ...f.position,
        f.reach,
        ...f.direction,
        Math.cos((f.beam * Math.PI) / 360),
        ...new T.Color('#' + f.color).toArray(),
        0,
        f.output,
        workSlot,
      ],
      start,
    )
  }

  function refresh(review) {
    for (const [index, f] of plan.fixtures.entries()) {
      const passenger = f.position[0] >= 64 - 125 && f.position[0] <= 94 - 125 && f.position[1] < -12
      values[16 * (index + 1) + 11] = circuits.powered && passenger && review !== null ? review : 0.75 * circuits.power(f.id)
    }
    table.needsUpdate = true
  }
  refresh(null)
  function liftPendants(rise) {
    for (const { start, lamp, f } of pendants) {
      values[start + 1] = lamp.position[1] = f.position[1] + rise
      values[start + 3] = f.reach + rise
    }
    table.needsUpdate = true
  }
  function setScoutLight(fitted) {
    // The well lamp is 2.15 m above the other centre pendants to clear the
    // hoist. Let it reach the empty deck without widening its pool or grid.
    values[scoutLamp] = fitted ? 0 : 2.15
    table.needsUpdate = true
  }
  return {
    refresh, workLamps, liftPendants, setScoutLight,
    uniforms: { lampCells: { value: cells }, lampTable: { value: table } },
  }
}

export const fixtureUniforms = /* glsl */ `
  uniform highp usampler2D lampCells;
  uniform highp sampler2D lampTable;
  #ifdef DIFFUSER
    varying float fixtureIndex;
  #endif
`

// The grid only shortlists fixtures. Distance, direction, light cone and PBR
// highlights are evaluated per fragment. A dark fixture retains its slot.
export const electric = /* glsl */ `
  {
    mat3 shipView = mat3(viewMatrix)*mat3(shipWorld);
    vec3 surface = shipPosition + .04 * (transpose(shipView)*geometryNormal);
    ${cabinSurface}
    ivec2 tile = ivec2(floor((surface.xz - vec2(${left}.,-18.))*${scale}.));
    if (surface.y < -17. || (surface.x >= -61. && surface.x <= -31. && surface.y < -16.15)) tile.y += ${height};
    uvec4 list = texelFetch(lampCells,clamp(tile,ivec2(0),textureSize(lampCells,0)-1),0);
    vec3 bounce = vec3(0.);
    for (int i=0; i<4; ++i) {
      int id = int(list[i]);
      if (id == 0) break;
      vec4 bulb = texelFetch(lampTable,ivec2(0,id),0);
      vec4 axis = texelFetch(lampTable,ivec2(1,id),0);
      vec4 colour = texelFetch(lampTable,ivec2(2,id),0);
      if (colour.a == 0.) continue;
      vec3 powerSlot = texelFetch(lampTable,ivec2(3,id),0).xyz;
      float outputPower = powerSlot.x;
      vec3 delta = bulb.xyz-shipPosition;
      float d2 = max(dot(delta,delta),.0001);
      vec3 ray = delta*inversesqrt(d2);
      float cone = smoothstep(axis.w, min(1.,axis.w+.38), dot(-ray,axis.xyz));
      // Wide fluted shades scatter some light back over the wall plate.
      float wrap = max(0.,-axis.w);
      float radial = length(delta.xz)/bulb.w;
      float cutoff = (1.-smoothstep(.59,.98,radial))*(1.-smoothstep(1.0,1.55,abs(delta.y)/(bulb.w+powerSlot.z)));
      if (cutoff == 0.) continue;
      vec3 warm = colour.rgb*colour.a*cutoff;
      float pool = exp(-6.*radial*radial);
      #ifdef ENCLOSED
        if (powerSlot.y > .5) {
          float visible = workShadow(powerSlot.y,bulb.xyz-surface,surface);
          bounce += warm * .064 * exp(-2.8*radial*radial)*mix(1.,.44+.56*visible,holdNight);
          warm *= visible;
          pool = exp(-4.9*radial*radial);
        }
      #endif
      float intensity = outputPower/(d2 + min(.16*outputPower,2.4));
      ${bridgeFixture}
      ${saloonFixture}
      ${serviceFixture}
      ${holdFixture}
      directLight.direction = shipView*ray;
      directLight.color = warm * (intensity*cone*pool);
      RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
      bounce += warm * wrap * intensity * .29;
      bounce += warm * (.145*exp(-2.2*radial*radial) + .36*exp(-2.8*d2)) * min(1.,outputPower*.25);
    }
    #ifdef ENCLOSED
      // The crane lamp moves with the trolley. Reuse the analytical
      // shadow of its load without invalidating the static work atlas.
      if(craneLamp.w>0.) {
        vec3 delta = craneLamp.xyz-surface;
        float d2 = dot(delta,delta);
        if (d2 < 38. && delta.y > 0.) {
          vec3 ray = delta*inversesqrt(max(d2,.0001));
          float cone = smoothstep(.72,.975,ray.y);
          float shade = holdWorkShadow(surface,delta);
          if (loadSize.x>0.) shade *= loadVisibility(surface,delta);
          float power = craneLamp.w*cone*(1.-smoothstep(27.,38.,d2))/(3.+d2);
          directLight.direction=shipView*ray;
          directLight.color=vec3(1.,.79,.52)*power*shade;
          RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          bounce += vec3(.072,.048,.032)*power;
        }
      }
    #endif
    ${bridgeBounce}
    ${saloonBounce}
    ${serviceBounce}
    ${holdBounce}
    reflectedLight.indirectDiffuse += material.diffuseColor*bounce;
    #ifdef DIFFUSER
      float power = texelFetch(lampTable,ivec2(2,int(fixtureIndex+.5)),0).a;
      totalEmissiveRadiance *= power;
    #endif
  }
`
