// The sliding leaf runs inside the A Deck wall. Both banks slide aft.
// The jamb and lintel match the cabin partitions in scripts/airship.py.
export const halfJamb = 0.64
const rows = 6

export function cabinGap(door) {
  return Math.max(0, Math.min(2 * halfJamb, door.open * door.travel - door.width / 2 + halfJamb))
}

// Each aligned pair of doorways sees two nearby aisle lights and one
// ceiling lamp per room. Their live power and colour come from lampTable,
// just like the unoccluded fixtures. Only the two gaps change while walking.
export function cabinSpill({ doors, floor, electrical: { fixtures } }) {
  const leaves = [...doors].sort((a, b) => a.station - b.station || a.y - b.y)
  const pitch = leaves[2].station - leaves[0].station
  const layout = [leaves[0].station - 125 - pitch / 2, floor, 1 / pitch, Math.abs(leaves[0].y)]
  const aisle = fixtures.filter(
    (f) => f.circuit === 'aisle' && f.position[2] === 0 && f.position[1] > floor,
  )
  const lamps = new Float32Array(rows * 4)
  const gaps = new Float32Array(rows * 2)
  for (let i = 0; i < rows; ++i) {
    const x = leaves[i * 2].station - 125
    aisle.sort((a, b) => Math.abs(a.position[0] - x) - Math.abs(b.position[0] - x))
    for (let side = 0; side < 2; ++side) {
      const { number } = leaves[2 * i + side]
      const id = 'cabin-' + String(number).padStart(2, '0') + '-centre'
      lamps[4 * i + side] = fixtures.indexOf(aisle[side]) + 1
      lamps[4 * i + 2 + side] = fixtures.findIndex((f) => f.id === id) + 1
    }
  }
  const uniforms = {
    cabinLayout: { value: layout },
    cabinLamps: { value: lamps },
    cabinGaps: { value: gaps },
  }
  function update() {
    for (let i = 0; i < gaps.length; ++i) gaps[i] = cabinGap(leaves[i])
  }
  update()
  return { uniforms, update }
}

export const cabinUniforms = /* glsl */ `
  #define CABIN_SPILL
  uniform vec4 cabinLayout; // first partition, A Deck, inverse pitch, sliding track
  uniform vec4 cabinLamps[${rows}];
  uniform vec2 cabinGaps[${rows}];

  // Mirror the two banks into a single local section. Positive Z goes
  // into the room, X is relative to the centre of its doorway.
  int cabinSection(vec3 point, out vec3 local) {
    float row = (point.x-cabinLayout.x)*cabinLayout.z;
    local = vec3((fract(row)-.5)/cabinLayout.z, point.y-cabinLayout.y, abs(point.z));
    return int(floor(row));
  }

  // Project the ray through the full depth of the frame and the separate
  // moving leaf. The shade widens with distance from its casting edge.
  vec3 cabinTransfer(highp sampler2D lamps, int lamp, vec3 point, vec3 n, float gap) {
    vec4 colour = texelFetch(lamps,ivec2(2,lamp),0);
    if (colour.a == 0.) return vec3(0.);
    vec4 bulb = texelFetch(lamps,ivec2(0,lamp),0);
    vec3 delta = vec3(bulb.x-shipPosition.x, bulb.y-shipPosition.y, abs(bulb.z)-point.z);
    vec3 t = clamp((vec3(1.30,1.50,cabinLayout.w)-point.z)/delta.z,0.,1.);
    vec3 x = point.x+t*delta.x;
    float lintel = 2.1425-point.y-max(t.x,t.y)*delta.y;
    float jamb = ${halfJamb}-max(abs(x.x),abs(x.y));
    float leaf = (gap-${halfJamb})-x.z;
    float inset = min(min(jamb,lintel),leaf);
    float softness = .012+.18*t.z;
    float visible = smoothstep(-softness,softness,inset);
    float indirect = smoothstep(-.075-2.*softness,.075+2.*softness,inset);
    // The carpet just beyond the sill receives the brightest strip. Let
    // this small patch throw a faint warm return onto the nearby porcelain
    // and underside of the bunk. Its centre and area follow the real gap.
    vec3 patchRay = vec3(.5*gap-${halfJamb},.05,cabinLayout.w+.25) - point;
    float patchD2 = dot(patchRay,patchRay);
    float fill = .038*gap*(.38+.62*max(0.,dot(n,patchRay)*inversesqrt(.015+patchD2)))
      / (.82 + patchD2) * smoothstep(1.54,1.98,point.z);
    if (indirect == 0. && fill == 0.) return vec3(0.);
    float d2 = dot(delta,delta);
    float radial = length(delta.xz)/bulb.w;
    float cutoff = 1.-smoothstep(.59,.98,radial);
    vec3 ray = delta*inversesqrt(d2);
    float cone = smoothstep(.301,.681,ray.y);
    float outputPower = texelFetch(lamps,ivec2(3,lamp),0).x;
    float power = outputPower/(d2+min(.16*outputPower,2.4));
    float diffuse = max(dot(n,ray),0.) * .31831 * cone * power * exp(-6.*radial*radial) * cutoff;
    // The soft skirt is indirect light from the aperture. Keep it on
    // this side of the centreline so it cannot jump to the opposite berth.
    float reach = (1.-smoothstep(.74,1.48,radial))*smoothstep(0.,.65,point.z);
    float bounce = .145 * exp(-2.2*radial*radial) * reach;
    return colour.rgb * colour.a * (visible*diffuse + indirect*bounce + fill*vec3(1.,.53,.39));
  }
`

// Place the aisle-facing door skin and sill on the correct side of the
// light grid. The normal offset in fixture-light separates the two faces.
export const cabinSurface = /* glsl */ `
  #ifdef CABIN_SPILL
    if (abs(surface.z) >= 1.33 && abs(surface.z) < cabinLayout.w) {
      vec3 local;
      int row = cabinSection(surface,local);
      if (row >= 0 && row < ${rows} && abs(local.x)<${halfJamb} && local.y>=0. && local.y<2.1425)
        surface.z = sign(surface.z)*1.30;
    }
  #endif
`

export const cabinLighting = /* glsl */ `
  #ifdef CABIN_SPILL
  {
    vec3 local;
    int row = cabinSection(shipPosition,local);
    if (watchLight.x > 0. && row >= 0 && row < ${rows} && local.y >= -.01 && local.y < 2.2 && local.z < 5.7) {
      bool port = shipPosition.z>0.;
      float gap = port ? cabinGaps[row].x : cabinGaps[row].y;
      if (gap > 0.) {
        vec4 lamps = cabinLamps[row];
        vec3 n = transpose(mat3(viewMatrix)*mat3(shipWorld))*geometryNormal;
        n.z *= sign(shipPosition.z);
        vec3 transfer;
        if (local.z >= cabinLayout.w) {
          transfer = cabinTransfer(lampTable,int(lamps.x),local,n,gap)
                   + cabinTransfer(lampTable,int(lamps.y),local,n,gap);
        } else {
          transfer = cabinTransfer(lampTable,int(port ? lamps.z : lamps.w),local,n,gap);
        }
        float edge = (1.-smoothstep(5.2,5.7,local.z)) * (1.-smoothstep(1.86,2.2,local.y));
        reflectedLight.indirectDiffuse += material.diffuseColor * transfer
          * watchLight.x * smoothstep(0.,.16,gap) * contact.x * edge;
      }
    }
  }
  #endif
`
