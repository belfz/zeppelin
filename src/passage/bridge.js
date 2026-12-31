import * as T from 'three'
import { railwayAir } from './highlands.js'

// Transverse profiles shared between both Alpine lines. Everything is
// specified in bridge coordinates, with the top of the deck at y = 0.
// The deck clears the main channel by 46 m. The outer piers of the
// first crossing sit as much as four metres higher on its rising bed.
const limestone = 0xb39c84,
  ashlar = 0x93806a,
  sandstone = 0xc6ab88,
  coping = 0xccbca1
const girder = 0x8c3424,
  plate = 0xbb452d,
  iron = 0x434342,
  tread = 0x62625b,
  dark = 0x2d3030
const gate = 75
const archWall = { radius: 0.428, spring: -29, depth: 8 }

// Footprint at water height, in metres. The two diamond cutwaters take
// the current on their upstream shoulders. Reuse this outline in lake.js.
export const footing = { stone: 4.578, steel: 6.112, width: 9.23, nose: 4.87 }

// Use the same pier spacing and arch profile on the water and on land.
// For a ray across the depth of the wall the opening of a round arch
// is convex. Both endpoints must fit inside the same opening to see sky.
export const bridgeShade = /* glsl */ `
  uniform vec2 railCut;
  // Positive when both ends of a segment lie on one side of zero.
  // The negative case measures how far the ray has crossed the centre.
  float bandEdge(float a, float b) {
    return max(min(a,b), -max(a,b));
  }
  float railwayShade(vec2 site, float rise, float pixelM) {
    float k=bridge.z;
    float scale=sqrt(1.+k*k);
    mat2 local=mat2(k,1.,1.,-k)/scale;
    vec2 foot=local*site;
    float lengthM=(span.x+span.y-2.*span.z)*scale;
    foot.x-=span.z*scale;
    if(rise<.0 || foot.x<.0 || foot.x>lengthM) return 1.;
    // Limit shadow length at grazing incidence as the direct light fades.
    vec2 atSun=(local*lamp.xz)/max(.093,lamp.y);
    vec2 top=foot+atSun*rise;
    float soft=.22+.006*rise/max(.26,lamp.y)+min(pixelM,4.);
    float across=bandEdge(foot.y,top.y+atSun.y*5.46);
    if(across>10.+soft)return 1.;
    float pitch=span.w*scale;
    float pier=abs(foot.x-pitch*round(foot.x/pitch));
    float face=max(pier-${footing.width * 0.5},abs(foot.y)-(k>0.?${footing.stone}:${footing.steel}));
    float shade=1.-.33*(1.-smoothstep(-.4,2.4,face));
    float sun=solar*vShadow;
    if(sun<.001)return mix(1.,shade,smoothstep(.0,1.2,rise));
    float deck=bandEdge(top.y,top.y-atSun.y*min(3.4,rise))-5.1;
    float inv=(atSun.y<.0?-1.:1.)/max(abs(atSun.y),1e-5);
    float halfZ=k>0.?${(archWall.depth / 2).toFixed(2)}:5.24;
    float bearing=k>0. ? 0. : 11.83;
    float reach=max(.0,rise-bearing);
    // The projected ray meets the two faces at these heights,
    // bounded by the supporting ground below and the deck above.
    vec2 ends=clamp((vec2(-halfZ,halfZ)-foot.y)*inv,.0,reach);
    vec2 x=foot.x+atSun.x*ends;
    float side=bandEdge(foot.y,foot.y+atSun.y*reach)-halfZ;
    float edge;
    if(k>0.){
      x-=(floor((x.x+x.y)*.5/pitch)+.5)*pitch;
      vec2 y=max(ends+(${(-archWall.spring).toFixed(2)}-rise),vec2(.0));
      vec2 radial=x*x+y*y;
      edge=sqrt(max(radial.x,radial.y))-pitch*${archWall.radius};
    }else{
      x-=pitch*round((x.x+x.y)*.5/pitch);
      edge=4.26-bandEdge(x.x,x.y);
    }
    float mask=1.-smoothstep(-soft,soft,min(deck,max(side,-edge)));
    // Beyond the deck, the wheels are hidden in the deck shadow.
    // The coach roofs can still project clear of it at a low Sun.
    float cab=${gate.toFixed(2)}-railCut.x;
    if(abs(atSun.y)>.54 && abs(top.x-cab+110.)<116.+abs(atSun.x)*5.5){
      float head=min(cab+2.25,lengthM-${gate.toFixed(2)});
      float tail=max(cab-221.94,${gate.toFixed(2)});
      vec2 roof=clamp((vec2(-1.96,1.96)-top.y)*inv,.0,5.46);
      vec2 along=top.x+atSun.x*roof;
      float roofEnd=max(min(along.x,along.y)-head,tail-max(along.x,along.y));
      float roofSide=bandEdge(top.y,top.y+atSun.y*5.46)-1.96;
      mask=max(mask,smoothstep(.0,2.,head-tail)*(1.-smoothstep(-soft,soft,max(roofSide,roofEnd))));
    }
    if(k<.0 && rise>10.){
      // Project each of the two lower chords and the zig-zag braces.
      vec2 z=vec2(-4.18,4.18);
      vec2 at=clamp((z-foot.y)*inv,rise-10.,rise-3.39);
      vec2 chord=abs((top.y-10.*atSun.y)-z);
      vec2 phase=(foot.x+atSun.x*at)*(4./pitch);
      vec2 web=10.-6.61*abs(fract(phase)*2.-1.);
      vec2 gap=abs(rise-at-web)*abs(atSun.y);
      gap=max(gap,abs(foot.y+at*atSun.y-z));
      float rib=min(min(gap.x,gap.y),min(chord.x,chord.y));
      mask=max(mask,.85*stroke(rib,.6,soft));
    }
    float within=smoothstep(.0,10.,min(top.x,lengthM-top.x));
    return mix(1.,shade*(1.-.52*sun*mask*within),smoothstep(.0,1.2,rise));
  }
`

// Use local metres even in the middle of the far end of the district.
// The voussoirs follow the arch ring, the spandrels have horizontal beds.
export function stoneAndIron(shared, drive, lo, span, count, arch) {
  const mat = new T.MeshStandardMaterial({ roughness: 0.89 })
  mat.name = 'Bridge stone and ironwork'
  mat.customProgramCacheKey = () => 'Bridge stone'
  mat.onBeforeCompile = (shader) => {
    railwayAir(shader, shared)
    shader.uniforms.course = { value: new T.Vector3(lo, span, arch ? span * archWall.radius : 0) }
    shader.uniforms.portals = { value: new T.Vector2(lo + gate, lo + count * span - gate) }
    shader.uniforms.fleck = shared.grain
    shader.uniforms.entrance = drive.tunnel
    shader.uniforms.sunAtBridge = shared.lamp
    shader.uniforms.bridge = shared.bridge
    shader.uniforms.landmarks = shared.landmarks
    shader.uniforms.atlas = shared.atlas
    shader.uniforms.relief = shared.relief
    const code = /* glsl */ `
      varying vec3 vTrack;
      varying vec3 vAxis;
    `
    shader.vertexShader =
      code +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        /* glsl */ `
      vTrack=(instanceMatrix*vec4(transformed,1.)).xyz;
      vAxis=normalize(mat3(instanceMatrix)*objectNormal);
      #include <project_vertex>
    `,
      )
    shader.fragmentShader =
      code +
      /* glsl */ `
      uniform vec3 course;
      uniform vec2 portals,entrance,landmarks;
      uniform vec3 sunAtBridge;
      uniform sampler2D fleck,relief;
      uniform vec4 bridge,atlas;
      vec2 joint(vec2 q){
        vec2 d=max(fwidth(q),vec2(.0001));
        vec2 edge = min(fract(q),1.-fract(q));
        return (1.-smoothstep(vec2(.006),.032+d*.67,edge))*(1.-smoothstep(.21,.57,d));
      }
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
        #include <color_fragment>
        if(landmarks.x < .999 && landmarks.x <=
          fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;
        vec3 p=vTrack;
        vec3 facing=abs(vAxis);
        vec2 uv=facing.x>facing.z? p.zy : p.xy;
        if(facing.y>.7)uv=p.xz;
        vec2 sampleAt=vec2(p.x+.76*p.z,p.y+.49*p.z);
        vec3 sandstone=texture2D(fleck,sampleAt*.035).rgb;
        vec3 seep=texture2D(fleck,sampleAt*vec2(.0028,.00043)).rgb;
        vec3 streak=texture2D(fleck,sampleAt*vec2(.013,.0007)).rgb;
        vec3 colour=diffuseColor.rgb;
        bool isStone=colour.r>.204 && colour.g>.115;
        bool isPaint=colour.r>.179 && colour.g<.084;
        float soot=(.45*seep.r+.55*streak.g);
        float wet=0.;
        if(isStone){
          vec2 b=uv/vec2(1.47,.72);
          vec2 mortar=joint(b+vec2(floor(b.y)*.5,0.));
          float edge=max(mortar.x,mortar.y);
          float seam=.21*sandstone.g+.15*(streak.r-.5);
          float variation=texture2D(fleck,(floor(b+vec2(floor(b.y)*.5,0.))+.5)/512.).a;
          colour*=.89+seam+.239*(variation-.5);
          colour*=1.-edge*.47;
          if(course.z>0. && p.y> -29.8 && p.y< -3.2 && facing.z>.6 && abs(p.z)<4.03){
            vec2 arc=vec2(mod(p.x-course.x,course.y)-.5*course.y,p.y+29.);
            float width=length(arc)-course.z;
            float radius=1.-smoothstep(1.862,2.01,width);
            float jointing=atan(max(.0,arc.y),arc.x)*32./3.14159265;
            float groove=joint(vec2(jointing,0.)).x;
            vec3 cutStone=diffuseColor.rgb*(1.12+.39*sandstone.x-.67*groove);
            cutStone*=.96+.12*sin(2.4*floor(jointing));
            colour=mix(colour,cutStone,radius);
            colour*=1.-.49*(1.-smoothstep(.07,.18,abs(width-1.942)));
          }
          // Streaks below the tunnel coping and a damp transition to
          // the hillside at the feet of the wing walls.
          float end = min(p.x-portals.x,portals.y-p.x);
          if(end<15. && abs(p.z)>5.24){
            vec2 ground=bridge.xy+vec2(p.x*bridge.z-p.z,p.x+p.z*bridge.z)*inversesqrt(1.+bridge.z*bridge.z);
            float rise=textureLod(relief,(ground-atlas.xy)*atlas.zw,0.).r-bridge.w;
            float moss=1.-smoothstep(-.1,2.2,p.y-rise+.81*(sandstone.b-.5));
            colour*=mix(vec3(1.),vec3(.39,.556,.327),moss);
            colour*=1.-.336*(1.-smoothstep(.0,3.8,abs(p.y-9.582)))*(.4+streak.b);
          }
          // Water has darkened the first courses and left a thin mineral line.
          if(p.y< -36.){
            float k=bridge.z;
            vec2 st=bridge.xy+vec2(p.x*k-p.z,p.x+p.z*k)*inversesqrt(1.+k*k);
            vec2 bed=textureLod(relief,(st-atlas.xy)*atlas.zw,0.).rg;
            float edgeWater=1.-smoothstep(0.,14.,bed.g);
            float high=p.y+bridge.w-bed.r+.81*(seep.y-.45)+.23*(sandstone.b-.5);
            wet=edgeWater*(1.-smoothstep(.19,2.49,high));
            colour*=mix(vec3(1.),vec3(.293,.369,.275),wet);
            colour*=1.+.245*edgeWater*(1.-smoothstep(.021,.161,abs(high-.86)));
          }
          colour*=.753+.306*soot+.12*seep.b;
          colour*=1.-.44*(1.-smoothstep(.0,2.9,abs(p.y+3.263)));
          if(facing.y<.46&&abs(p.z)<3.86)colour*=.67;

        }
        if(isPaint){
          float rust=smoothstep(.58,.87,.62*streak.g+.38*sandstone.r);
          colour=mix(colour,vec3(.193,.074,.021),rust);
          colour*=.736+.377*soot;
        }
        // Finer switchback ballast and continuous sleeper spacing.
        if(abs(p.z)<3.714&&p.y>-.11&&p.y<.13&&facing.y>.81){
          float stride=fwidth(p.x);
          float ties=1.-smoothstep(.115,.219,abs(mod(p.x,.69)-.345));
          ties=mix(ties,.484,smoothstep(.094,.42,stride));
          vec3 ballast=vec3(.116,.103,.089)*(.38+1.24*sandstone.r);
          colour=mix(ballast,vec3(.163,.088,.05)*(.45+.813*streak.b),ties*(1.-smoothstep(1.67,1.93,abs(p.z))));
        }
        // Follow the train with an occlusion stripe at the rail head
        // and a softer band on the shaded edge of the walk.
        if(p.y>-.11 && p.y<.55){
          float dx=p.x-(portals.x-entrance.x);
          float under=smoothstep(-224.,-221.,dx)*(1.-smoothstep(1.,3.,dx));
          float contact=(1.-smoothstep(1.37,2.67,abs(p.z)))*under;
          float k=bridge.z;
          vec2 sun=vec2(dot(sunAtBridge.xz,vec2(k,1.)),dot(sunAtBridge.xz,vec2(-1.,k)));
          vec2 foot=vec2(dx,p.z)+sun*(2.61*inversesqrt(1.+k*k)/max(.21,sunAtBridge.y));
          float shadowPatch=smoothstep(-226.,-219.,foot.x)*(1.-smoothstep(1.,5.,foot.x));
          shadowPatch*=(1.-smoothstep(1.12,3.8,abs(foot.y)))*smoothstep(.0,.22,sunAtBridge.y);
          colour*=1.-max(contact*.61,shadowPatch*.45);
        }
        // The rails and lining lose light together as the engine enters
        // the tunnel. Keep the coping, crown and side walls in daylight.
        float open=min(p.x-portals.x,portals.y-p.x);
        if(open<1. && abs(p.z)<3.555 && p.y>-.11 && p.y<7.71)
          colour*=mix(.014,1.,smoothstep(-9.,1.,open));
        diffuseColor.rgb=colour;
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          /* glsl */ `
        #include <roughnessmap_fragment>
        roughnessFactor=isStone? .897-.51*wet : isPaint?.521:.674;
      `,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          /* glsl */ `
        #include <metalnessmap_fragment>
        metalnessFactor=isStone?0.:isPaint?.336:.48;
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          /* glsl */ `
        outgoingLight=railwayLight(outgoingLight,bridge.w+vTrack.y);
        #include <opaque_fragment>
      `,
        )
  }
  return mat
}

function arch(width, r, spring, top, depth) {
  const shape = new T.Shape()
  shape.moveTo(-width / 2, -74)
  shape.lineTo(-r, -74)
  shape.absarc(0, spring, r, Math.PI, 0, true)
  shape.lineTo(r, -74)
  shape.lineTo(width / 2, -74)
  shape.lineTo(width / 2, top)
  shape.lineTo(-width / 2, top)
  shape.closePath()
  return new T.ExtrudeGeometry(shape, { depth, curveSegments: 12, bevelEnabled: false })
}

function portal(kit, gateShape, x, sign, material) {
  const { place, box, rod } = kit
  // Extend the dark lining into the hillside beyond the last point
  // visible through the portal, without cutting the terrain.
  place(gateShape, x, 0, 0, 1, 1, 1, limestone, sign * Math.PI * 0.5, material)
  // No terrain cut is needed. The survey reaches rail height 16–29 m
  // inside the portal. Fade machinery into the dark before that point.
  box(x + sign * 11.83, 3.682, 0, 0.316, 8.118, 7.403, 0x0d1014)
  box(x, 10.66, 0, 3.346, 0.618, 17.42, coping)
  box(x, 10.07, 0, 2.38, 0.42, 16.844, ashlar)
  for (const z of [-1, 1]) {
    box(x, 2.3, z * 6.993, 3.198, 15.87, 1.47, ashlar)
    box(x, 8.823, z * 6.944, 3.801, 0.581, 1.974, coping)
    box(x, 4.298, z * 4.183, 1.18, 7.771, 0.797, sandstone)
    box(x, 4.296, z * 4.432, 1.615, 0.68, 1.465, coping)
    // The downhill corner of a splayed return can stand 13 m above
    // the valley floor. Bury its footing on both slopes of every line.
    box(x - sign * 6.73, -9.167, z * 7.851, 14.4, 25.668, 1.219, ashlar, -sign * z * 0.16)
    box(x - sign * 13.42, -9.03, z * 6.823, 1.23, 25.864, 1.54, limestone)
    box(x - sign * 13.42, 4.07, z * 6.823, 1.68, 0.351, 2.003, coping)
    box(x + sign * 42.6, 9.883, z * 7.926, 84.9, 0.51, 0.873, sandstone)
    for (let j = 0; j < 5; j++) {
      const along = x + sign * (4.39 + 15.46 * j)
      box(along, -6.354, z * 8.116, 1.94, 31.596, 1.033, ashlar)
      box(along, 9.247, z * 8.216, 2.273, 0.518, 1.293, coping)
    }
    box(x - sign * 6.73, 3.741, z * 7.851, 14.7, 0.45, 1.364, sandstone, -sign * z * 0.16)
  }
  const rotation = new T.Quaternion(),
    axis = new T.Vector3(1, 0, 0)
  for (let i = 0; i < 17; i++) {
    const a = (Math.PI * (i + 0.5)) / 17
    rotation.setFromAxisAngle(axis, Math.PI * 0.5 - a)
    box(
      x,
      4.2 + 4.018 * Math.sin(a),
      4.018 * Math.cos(a),
      1.479,
      i === 8 ? 1.52 : 1.034,
      0.718,
      coping,
      rotation,
    )
  }
  for (const z of [-1, 1]) rod([x, 4.162, 3.682 * z], [x, 1.13, 3.682 * z], 0.1, iron)
}

function foundation({ box }, x, steel) {
  const half = steel ? footing.steel : footing.stone
  box(x, -49.01, 0, footing.width, 17.08, half * 2, ashlar)
  box(x, -40.33, 0, 9.612, 0.657, half * 2 + 0.071, coping)
  box(x, -41.214, 0, 9.57, 0.862, half * 2 + 0.09, limestone)
  for (const z of [-1, 1]) {
    box(x, -49.21, half * z, footing.nose, 17.552, footing.nose, ashlar, Math.PI * 0.25)
    box(x, -40.31, half * z, 5.08, 0.46, 5.08, sandstone, Math.PI * 0.25)
  }
}

function truss(kit, x, span, n) {
  const { box } = kit
  if (n % 2 === 0) {
    foundation(kit, x, true)
    box(x, -44.12, 0, 8.52, 61.738, 10.48, ashlar)
    box(x, -13.896, 0, 9.418, 1.58, 11.774, sandstone)
    box(x, -12.631, 0, 11.261, 1.374, 13.893, limestone)
    box(x, -11.927, 0, 11.797, 0.344, 14.267, coping)
    for (const z of [-1, 1]) {
      // Stone seat, cast shoe, rollers and upper bearing plate.
      box(x, -11.614, z * 4.18, 3.988, 0.306, 2.52, iron)
      box(x, -10.851, z * 4.18, 3.844, 0.218, 2.54, girder)
      for (let j = -1; j < 2; j++)
        kit.rod(
          [x + 1.062 * j, -11.19, z * 4.18 - 1.24],
          [x + 1.062 * j, -11.19, z * 4.18 + 1.24],
          0.263,
          tread,
        )
    }
  }
  // Twin built-up chords. Wide gusset plates cover the diagonal ends.
  for (const side of [-1, 1]) {
    const z = 4.18 * side
    box(x + span * 0.5, -10, z, span, 1.52, 0.52, girder)
    box(x + span * 0.5, -3.39, z, span, 0.938, 0.75, girder)
    for (const y of [-10.744, -9.27, -3.752, -2.899])
      box(x + span * 0.5, y, z, span, 0.216, 1.42, plate)
    const q = new T.Quaternion(),
      axis = new T.Vector3(0, 0, 1)
    for (let i = 0; i < 4; i++) {
      const left = x + i * span * 0.25
      const dir = i % 2 ? 1 : -1
      const y = dir === 1 ? -10 : -3.392
      q.setFromAxisAngle(axis, Math.atan2(6.6 * dir, span * 0.25))
      box(left + span * 0.125, -6.69, z, Math.hypot(span * 0.25, 6.6), 0.916, 0.743, girder, q)
      box(
        left + span * 0.125,
        -6.69,
        z + side * 0.372,
        Math.hypot(span * 0.25, 6.6),
        0.16,
        0.116,
        plate,
        q,
      )
      box(left, y + (dir === 1 ? 0.37 : -0.26), z + side * 0.426, 2.89, 1.645, 0.163, plate)
      box(left, -6.696, z, 0.267, 6.55, 0.499, girder)
      for (let b = -1; b < 2; b++)
        box(left + b * 0.878, y, z + side * 0.533, 0.137, 0.137, 0.062, tread)
      if (side > 0 && dir === 1) box(left, -9.88, 0, 0.876, 1.16, 7.88, iron)
    }
  }
}

export function crossingDeck(kit, material, lo, span, count, steel) {
  const { place, box, rod } = kit
  const length = span * count
  const mid = lo + length * 0.5
  const hi = lo + length
  box(mid, -1.7, 0, length, 3.4, 10, steel ? iron : ashlar)
  const tunnel = arch(16.22, 3.541, 4.16, 9.892, 125)
  portal(kit, tunnel, lo + gate, -1, material)
  portal(kit, tunnel, hi - gate, 1, material)
  const arc = steel ? null : arch(span, span * archWall.radius, archWall.spring, -1, archWall.depth)
  for (const sign of [-1, 1]) {
    const z = sign * 4.649
    box(mid, -0.371, z, length, 1.312, 0.73, steel ? girder : limestone)
    box(mid, 0.382, z, length, 0.207, 0.912, steel ? tread : coping)
    box(mid, 0.085, sign * 1.012, length, 0.178, 0.192, dark)
    box(mid, 0.193, sign * 1.012, length, 0.064, 0.224, tread)
    box(mid, -2.76, z * 1.059, length, 0.314, 0.56, steel ? girder : coping)
    box(mid, -3.33, z * 1.038, length, 0.197, 0.67, steel ? plate : ashlar)
    box(mid, 1.253, z, length - gate * 2, 0.124, 0.108, iron)
    box(mid, 0.839, z, length - gate * 2, 0.056, 0.075, iron)
    const step = (length - gate * 2) / Math.round((length - gate * 2) / 5.8)
    for (let x = lo + gate; x < hi - gate - 0.01; x += step)
      box(x, 0.856, z, 0.12, 0.906, 0.131, tread)
  }
  for (let n = 0; n < count; n++) {
    const x = lo + span * n
    if (steel) truss(kit, x, span, n)
    else {
      place(arc, x + span * 0.5, 0, -archWall.depth / 2, 1, 1, 1, limestone, 0, material)
      foundation(kit, x, false)
      box(x, -30.51, 0, 9.327, 2.616, 9.61, sandstone)
      box(x, -29.159, 0, 9.55, 0.405, 10.21, coping)
      for (const sign of [-1, 1]) {
        const z = sign * 4.11
        box(x, -16.327, z, 2.692, 25.39, 0.563, ashlar)
        box(x, -6.88, z, 3.04, 0.5, 0.89, coping)
        box(x, -31.806, z, 9.594, 0.419, 1.146, limestone)
        box(x, -1.61, 4.964 * sign, 3.07, 1.461, 0.419, sandstone)
        box(x + span * 0.5, -3.967, 4.22 * sign, 1.749, 1.48, 0.683, coping)
        // Copper drain against the downstream side of the buttress.
        if (sign === 1) rod([x + 0.821, -3.15, 4.621], [x + 0.821, -28.61, 4.621], 0.131, 0x44655a)
      }
    }
  }
  kit.finish()
  return { entrance: lo + gate, exit: hi - gate }
}
