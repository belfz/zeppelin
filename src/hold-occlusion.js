import * as T from 'three'

// These roots move between cargo edits. A static join made when a load
// clears the cradle would freeze them at that point until the next edit.
const shutters = new Set(['S04 cover 1', 'S04 cover 2', 'freight linen panel'])
const tackle = new Set(['S04 safety rail', 'S04 trolley', 'S04 block', 'S04 falls', 'S04 sling'])

export function movingHoldPart({ userData, name }) {
  const { accessPart, scoutPart } = userData
  return (
    shutters.has(accessPart) ||
    tackle.has(accessPart) ||
    (!!scoutPart && !scoutPart.startsWith('frame')) ||
    name === 'Cargo_crane_runways' ||
    name === 'S04_trip'
  )
}

// Preserve the real hatch shapes in the sky depth pass. The seven leaves
// are independent of joined geometry, so moving a case while a shutter is
// open cannot leave a permanent aperture. Keep the sky sealed in transit
// and update the broad projection only at the two ends of a stroke.
export function holdOcclusion(ship, blockers, opaque) {
  const access = {},
    scout = {},
    panels = []
  for (const root of ship.children) {
    const { accessPart, scoutPart } = root.userData
    if (accessPart) access[accessPart] = root
    if (scoutPart) scout[scoutPart] = root
    if (!shutters.has(accessPart) && !/^(shell|deck)-?1$/.test(scoutPart)) continue
    root.updateWorldMatrix(true, true)
    const inverse = root.matrixWorld.clone().invert()
    const proxy = new T.Group()
    proxy.matrixAutoUpdate = false
    root.traverse((part) => {
      if (!part.isMesh || part.material.transparent) return
      const mesh = new T.Mesh(part.geometry, opaque)
      mesh.matrixAutoUpdate = false
      mesh.matrix.multiplyMatrices(inverse, part.matrixWorld)
      proxy.add(mesh)
    })
    blockers.add(proxy)
    panels.push({ root, proxy, closed: root.matrix.clone(), scout: !!scoutPart, state: -1 })
  }

  const cover = access['S04 cover 1']
  const rail = access['S04 safety rail']
  const carriage = access['S04 trolley']
  const { deck1, airframe } = scout
  const doors = new T.Vector4(),
    trolley = new T.Vector4()
  const fraction = (v) => T.MathUtils.clamp(v, 0, 1)
  let revision = 0
  function update() {
    // All positions stay ship-local, even during banking and camera orbits.
    // The hoist is aligned over the deck until the aircraft is released.
    const aboard =
      airframe?.parent === ship &&
      Math.abs(airframe.position.x - 17.25) < 0.15 &&
      Math.abs(airframe.position.z) < 0.15 &&
      airframe.position.y > -18
    doors.set(
      cover ? (cover.parent === ship ? fraction(-cover.position.x / 1.13) : 1) : 0,
      deck1 ? fraction((deck1.position.x - 20) / 4.13) : 0,
      aboard ? airframe.position.y : -100,
      rail?.parent === ship ? fraction(1 + (rail.position.y + 16) / 1.12) : 0,
    )
    if (carriage?.parent === ship) trolley.copy(carriage.position)
    else trolley.set(0, -100, 0, 0)
    trolley.w = deck1 ? deck1.position.y + 0.13 : -16

    let dirty = false
    for (const panel of panels) {
      const { root, proxy } = panel
      const fullyOpen = (panel.scout ? doors.y : doors.x) > 0.9999
      const state = root.parent !== ship ? 0 : fullyOpen ? 2 : 1
      if (panel.state === state) continue
      panel.state = state
      proxy.visible = state !== 0
      if (state === 2) proxy.matrix.compose(root.position, root.quaternion, root.scale)
      else proxy.matrix.copy(panel.closed)
      proxy.matrixWorldNeedsUpdate = true
      dirty = true
    }
    if (dirty) revision++
    return dirty
  }

  update()
  return {
    update,
    get revision() {
      return revision
    },
    uniforms: { holdDoors: { value: doors }, holdTrolley: { value: trolley } },
  }
}

export const holdVisibility = /* glsl */ `
  // Freight opening, Scout opening, suspended Lark height and barrier height.
  uniform vec3 holdFeed; // last lit beam, next beam and actual supply
  uniform vec4 holdDoors;
  uniform vec4 holdTrolley; // XYZ at the moving tackle, W at the Scout deck plates

  // Project a blocker onto this receiver along the actual light segment.
  // Separation from the blocker controls the width of the soft edge.
  float holdPlate(vec3 p, vec3 ray, vec3 centre, vec2 radius) {
    float h = centre.y-p.y;
    if (h <= .045 || h >= ray.y) return 1.;
    vec2 gap = abs(p.xz-centre.xz + ray.xz*(h/ray.y))-radius;
    float blur = .019+.042*h;
    return smoothstep(-blur,blur,max(gap.x,gap.y));
  }
  // Follow the swept chord and rounded tips from scout.py. Project in
  // the wing's mean plane while it remains aligned with the trapeze.
  float holdFoil(vec3 p, vec3 ray, vec2 centre, float span, float chord, bool tail) {
    float h = centre.y-p.y;
    if (h <= .045 || h >= ray.y) return 1.;
    vec2 hit = p.xz + ray.xz*(h/ray.y);
    float r = min(1.,abs(hit.y)/span), r2 = r*r, r4 = r2*r2;
    float width = .5*chord*sqrt(1.-(tail ? r2*r : r4*r4*r2));
    float d = max(abs(hit.x-centre.x-chord*.093*r2)-width,abs(hit.y)-span);
    float blur = .019+.042*h;
    return smoothstep(-blur,blur,d);
  }
  float holdWorkShadow(vec3 p, vec3 ray) {
    if (ray.y <= .04 || p.x < -20. || p.x > 28.) return 1.;
    // The well apertures are cut out of the deck mesh. Keep both leaves
    // opaque as they descend and retract. Test from below the plates only.
    if (p.y < -16.) {
      bool freight = p.x < 9.;
      float top = freight ? -16.-.406*holdDoors.w : holdTrolley.w;
      float t = (top-p.y)/ray.y;
      if (t > .0 && t < 1.) {
        vec2 q = p.xz + t*ray.xz;
        vec2 gap = abs(q-(freight ? vec2(1.,-4.55) : vec2(18.,0.)));
        vec2 span = freight ? vec2(1.,.90) : vec2(4.,4.45);
        float opening = freight ? 1.13*holdDoors.x : 4.13*holdDoors.y;
        if (gap.y < span.y && gap.x < span.x && gap.x >= opening) return 0.;
      }
    }
    float shade = 1.;
    if (abs(p.x-holdTrolley.x) < 8.) {
      bool gantry = holdTrolley.y < -11.;
      shade = holdPlate(p,ray,holdTrolley.xyz,gantry ? vec2(.48,.35) : vec2(.20,.29));
      if (gantry)
        shade = min(shade,holdPlate(p,ray,vec3(holdTrolley.x,holdTrolley.y+.5,0.),vec2(.12,5.9)));
    }
    if (holdDoors.w > .0 && abs(p.x-1.) < 3. && abs(p.z+4.55) < 3.) {
      for (int i=0;i<3;i++) {
        float h = -16.94+holdDoors.w*1.12+float(i)*.45-p.y;
        if (h <= .025 || h >= ray.y) continue;
        vec2 ring = abs(p.xz-vec2(1.,-4.55)+ray.xz*(h/ray.y))-vec2(1.052,.952);
        shade = min(shade,.22+.78*smoothstep(.008,.066+.042*h,abs(max(ring.x,ring.y))));
      }
    }
    // Main planes, tailplane and fuselage, in the parked airframe's axes.
    // The kit detaches on unfitted ships. Release puts the aircraft far
    // below both the lamps and these receivers and clears the silhouette.
    if (holdDoors.z > -18. && abs(p.x-17.25) < 9.) {
      vec3 local = p-vec3(17.25,holdDoors.z,0.);
      shade = min(shade, holdFoil(local,ray,vec2(-.79,1.08),3.87,1.29,false));
      shade = min(shade, holdFoil(local,ray,vec2(-.31,-.27),3.39,1.12,false));
      shade = min(shade, holdFoil(local,ray,vec2(2.94,.17),1.48,1.14,true));
      shade = min(shade, holdPlate(local,ray,vec3(-.4,0.,0.),vec2(1.68,.49)));
      shade = min(shade, holdPlate(local,ray,vec3(1.97,.07,0.),vec2(.96,.24)));
    }
    return shade;
  }
`
