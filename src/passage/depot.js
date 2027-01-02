import * as T from 'three'
import { apronFittings } from './apron-pools.js'
import { gate, gateEnd } from './roadbed.js'
import { sunlit } from './highlands.js'
import { railLight, railBrass } from './rail-light.js'
import { loadingBay, spire, vestibule, watchDeck } from './facades.js'

const steel = 0x3e5557,
  cream = 0xffebbe,
  pitch = 0x24353d,
  ochre = 0xe9aa4d,
  enamel = 0x8c4033,
  zinc = 0x839495,
  walnut = 0x7d452a

export const windowBlue = 0x396270

// Customs yards. Local +x points toward the approach. Mirror the service
// tracks and warehouses between ports, leaving the two stages unobstructed.
export function goodsTrain({ box, rod }, side, root, fleet, barrows, lorries) {
  const track = side * 71
  // The wheel centres are tied to the rail tops, including in the smaller
  // service vans. Leave the passing road clear of the loading platforms.
  for (const z of [-0.86, 0.86]) {
    box(55, -0.34, track + z, 635, 0.34, 0.19, steel)
    box(55, -0.162, track + z, 635, 0.043, 0.224, zinc)
  }
  for (let i = 0; i < 221; i++) box(i * 1.24 - 46, -0.43, track, 0.33, 0.23, 2.95, walnut)
  const vans = [],
    tanks = []
  for (let i = 0; i < 9; i++) {
    const tank = i === 2 || i === 3
    const sx = tank ? 1.004 : 0.745
    const group = tank ? tanks : vans
    group.push([40 + i * 15, -0.14 - 0.225 * 0.94, track, 0, i % 2, [sx, 0.94, 0.85]])
    if (i > 0) box(40 + i * 15 - 7.5, 0.874, track, 1.228, 0.211, 0.317, pitch)
  }
  for (const x of [24, 177]) {
    for (const sign of [-1, 1]) {
      const z = track + sign * 0.856
      rod([x, 0.744, z], [x + (x < 40 ? -1 : 1) * 1.64, -0.25, z], 0.086, pitch)
      rod([x, -0.15, z], [x, 0.79, z], 0.11, pitch)
    }
    box(x, 0.818, track, 0.339, 0.251, 2.954, enamel)
    for (let i = -2; i <= 2; i++) box(x, 0.818, track + i * 0.573, 0.354, 0.259, 0.26, cream)
  }
  fleet.park(root, 'Van', vans)
  fleet.park(root, 'Tanker', tanks)
  fleet.park(root, 'Lorry', lorries)
  fleet.park(root, 'Trolley', barrows)
}

export function warehouse(kit, x, h, z, side, alpine) {
  const { box, rod } = kit
  const paint = alpine ? enamel : steel
  const front = (d) => z + side * d
  kit.wall.stone(x, 0.12, z, 40.5, 0.99, 17.4, 0xb3a38a)
  box(x, 0.06, front(10.3), 39, 1.08, 3.43, 0x887b64)
  box(x, 0.53, front(12), 39.1, 0.16, 0.14, cream)
  for (const sign of [-1, 1]) {
    const u = x + sign * 20.067
    for (let i = -2; i <= 2; i++)
      box(u + sign * 0.16, h * 0.66, z + i * 1.88, 0.13, h * 0.36, 0.16, cream)
    for (const level of [0.49, 0.83]) box(u + sign * 0.16, h * level, z, 0.16, 0.28, 10.9, cream)
    kit.wall.slide(u, h * 0.21, z, 0.28, h * 0.4, 4.85, paint)
    box(u + sign * 0.17, h * 0.21, z, 0.08, h * 0.4, 0.116, ochre)
    for (const v of [-1, 1]) box(u + sign * 0.1, h * 0.49, z + v * 8.15, 0.29, h, 0.37, steel)
  }
  // Canopy posts, loading doors and louvres.
  const roof = Math.min(5.96, h * 0.49)
  box(x, roof, front(10.73), 39.7, 0.24, 4.81, steel)
  box(x, roof, front(13.13), 39.82, 0.31, 0.16, paint)
  for (let i = -3; i <= 3; i++) {
    const u = x + i * 6.34
    rod([u - 2.95, 0.36, front(11.45)], [u - 2.95, roof, front(11.45)], 0.11, pitch)
    rod([u - 2.95, h * 0.82, front(8.53)], [u - 2.95, roof, front(12.95)], 0.08, steel)
  }
  loadingBay(kit, x, h, z, side, paint, roof)
  if (Math.abs(x) < 180) {
    for (let i = 0; i < 3; i++) kit.trolley(x + (i - 1) * 8.5, front(14.86), i)
  }
}

function clockFace(root, x, y, z, side) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const c = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffcb71,
    emissiveIntensity: 0.42,
    roughness: 0.5,
  })
  const face = new T.Mesh(new T.CircleGeometry(3.43, 40), mat)
  face.position.set(x, y, z)
  face.rotation.y = side > 0 ? 0 : Math.PI
  face.name = 'Valdora · station clock'
  root.add(face)
  c.scale(1.5, 1.5)
  c.translate(128, 128)
  const bar = (angle, width, start, end) => {
    c.save()
    c.rotate(angle)
    c.fillRect(-width / 2, -end, width, end - start)
    c.restore()
  }
  const enamel = c.createRadialGradient(0, -29, 36, 0, 0, 125)
  enamel.addColorStop(0, '#fff6d8')
  enamel.addColorStop(0.88, '#ebdcb6')
  enamel.addColorStop(1, '#b49a72')
  let previous
  return (utc) => {
    const minutes = Math.floor(utc / 60000) % 720
    if (previous === minutes) return
    previous = minutes
    c.fillStyle = enamel
    c.fillRect(-128, -128, 256, 256)
    c.strokeStyle = c.fillStyle = '#222b30'
    c.lineWidth = 7
    c.beginPath()
    c.arc(0, 0, 122, 0, Math.PI * 2)
    c.stroke()
    for (let i = 0; i < 60; i++) bar((i * Math.PI) / 30, i % 5 ? 2.7 : 8, i % 5 ? 104 : 88, 115)
    c.lineWidth = 1.5
    c.strokeStyle = '#b88d4c'
    c.beginPath()
    c.arc(0, 0, 82, 0, Math.PI * 2)
    c.stroke()
    bar((minutes * Math.PI) / 360, 13, -17, 69)
    bar((minutes * Math.PI) / 30, 8, -11, 97)
    c.fillStyle = '#8c2c20'
    c.beginPath()
    c.arc(0, 0, 10, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#ffcf79'
    c.beginPath()
    c.arc(0, 0, 4, 0, Math.PI * 2)
    c.fill()
    map.needsUpdate = true
  }
}

// A stepped lakeside watch room at Seeburg and a clock tower at Valdora.
// The face follows the voyage clock even on a saved overnight crossing.
export function customs(root, kit, side, paint, port) {
  const { box, rod, lamp } = kit
  const x = 0,
    z = -81 * side
  const north = port === 'falkenau'
  const wall = north ? 0xeae3d5 : side > 0 ? 0xe4d8b8 : 0xe9ba7b
  const cap = side > 0 ? 19 : 31
  kit.wall.render(x, 2.75, z, 28, 6.45, 17, wall)
  for (const s of [-1, 1]) {
    kit.glass(x, 3.69, z + s * 8.554, 27, 0.99, s > 0 ? 0 : Math.PI, 4, 0.33, 7)
    for (let i = -6; i <= 6; i++) box(x + i * 2, 3.69, z + s * 8.79, 0.16, 1.24, 0.17, cream)
    kit.glass(x + s * 14.15, 3.7, z, 15, 1.15, Math.PI * 0.5 * s, 4, 0.85, 4)
  }
  box(x, 6.09, z, 29.3, 0.51, 18.3, paint)
  kit.wall.render(x, cap * 0.5, z, 10.5, cap, 10.5, wall)
  box(x, 9.65, z + 6 * side, 13, 1.09, 2.78, cream)
  vestibule(kit, side, paint, port)
  for (const sign of [-1, 1]) {
    box(x + sign * 9.85, 0.13, z + 10.92 * side, 6, 0.88, 3.84, steel)
    kit.trolley(x + sign * 9.85, z + 14.54 * side, 0)
    for (const edge of [-1, 1]) {
      box(x + sign * 5.22, cap * 0.5, z + edge * 5.22, 0.43, cap, 0.43, paint)
      box(x + sign * 5.22, cap - 1, z + edge * 5.22, 0.51, 2, 0.51, cream)
    }
  }
  if (side < 0) {
    for (const h of [11.51, 20.36, 28.87, 31.12]) box(x, h, z, 11.67, 0.63, 11.67, cream)
    const roof = new T.Mesh(
      new T.ConeGeometry(9.38, 7.3, 4),
      new T.MeshStandardMaterial({ color: paint, roughness: 0.7, flatShading: true }),
    )
    roof.position.set(x, 35.04, z)
    roof.rotation.y = Math.PI / 4
    root.add(roof)
    box(x, 31.43, z, 13.43, 0.34, 13.43, paint)
    for (const i of [-1, 1])
      for (const j of [-1, 1]) rod([x + 6.6 * i, 31.52, z + 6.6 * j], [x, 38.74, z], 0.081, steel)
    rod([x, 37, z], [x, 40, z], 0.164, steel)
    lamp(x, 40, z, 0.24, ochre)
    spire(kit, z, side, paint)
    return clockFace(root, x, 24.6, z + 5.33 * side, side)
  }
  for (const h of [12, 14, 18.9]) box(x, h, z, 14.14, 0.47, 14.14, paint)
  box(x, 16.5, z, 12.4, 4.45, 12.4, steel)
  watchDeck(kit, z, paint, north)
  for (const s of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      box(x + i * 2, 16.54, z + s * 6.28, 0.19, 4.56, 0.19, cream)
      box(x + s * 6.28, 16.54, z + i * 2, 0.19, 4.56, 0.19, cream)
    }
    for (const h of [15.32, 17.71]) {
      box(x, h, z + s * 6.28, 12.6, 0.13, 0.19, steel)
      box(x + s * 6.28, h, z, 0.19, 0.13, 12.6, steel)
    }
  }
  rod([x, 18.86, z], [x, 23, z], 0.68, steel)
  rod([x, 21.1, z], [x, 21.4, z], 2.08, ochre)
  // Two opposed lenses, each with a dark hood and an amber reflector.
  const head = new T.Group()
  head.name = (north ? 'Falkenau' : 'Seeburg') + ' · rotating beacon'
  head.position.set(x, 23, z)
  const hood = new T.Mesh(
    new T.CylinderGeometry(0.9, 0.9, 3.85, 16),
    new T.MeshStandardMaterial({ color: pitch }),
  )
  hood.rotation.z = Math.PI / 2
  head.add(hood)
  for (const sign of [-1, 1]) {
    const lens = new T.Mesh(
      new T.CircleGeometry(0.82, 18),
      new T.MeshBasicMaterial({ color: sign > 0 ? 0xffefb4 : 0x5ef3cd }),
    )
    lens.position.x = sign * 1.94
    lens.rotation.y = (sign * Math.PI) / 2
    head.add(lens)
  }
  root.add(head)
  return (_, seconds) => {
    head.rotation.y = seconds * 1.23
  }
}

// Uneven runoff on stucco, corrugations on the hangar skin and
// contrasting sill wear. Sample at fixed yard coordinates in all views.
export function weathering(material, { grain, diffuse, mast }) {
  material.onBeforeCompile = (shader) => {
    sunlit(shader)
    shader.uniforms.soot = grain
    shader.uniforms.skylight = diffuse
    shader.uniforms.jamb = { value: new T.Color(windowBlue) }
    shader.uniforms.burnished = { value: new T.Color(railBrass) }
    const surfaces = 'varying vec3 yardPost; varying float roofSheet, pane, polished;\n'
    shader.vertexShader =
      surfaces +
      'uniform vec3 jamb, burnished;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        yardPost=(instanceMatrix*vec4(transformed,1.)).xyz;
        pane=1.-step(.002,distance(instanceColor,jamb));
        polished=1.-step(.002,distance(instanceColor,burnished));
        roofSheet = step(180.,length(instanceMatrix[0].xyz))*step(7.,yardPost.y);
        #include <project_vertex>`,
      )
    shader.fragmentShader =
      surfaces +
      'uniform float skylight; uniform sampler2D soot;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        vec2 st=vec2(yardPost.x+yardPost.z*.41,yardPost.y+yardPost.z*.63);
        vec3 run=texture2D(soot,st*vec2(.0025,.00047)).rgb;
        float fleck=texture2D(soot,st*.015).r-.5;
        float dirt=1.-smoothstep(-.4,.74+run.g,yardPost.y);
        float seam=sin(23.4*yardPost.x)*(1.-smoothstep(.07,.22,fwidth(yardPost.x)));
        diffuseColor.rgb *= 1.+(run.r-.5)*.24+fleck*.21-.26*dirt+.17*roofSheet*seam;
      `,
      )
    // The varnished and bare surfaces sample the same sky cube as the hull.
    // Split the finishes at the vertex instead of adding a draw per metal.
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor, .156+.051*fleck+.036*run.g, polished);
      `,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `
        #include <metalnessmap_fragment>
        metalnessFactor=mix(metalnessFactor,.915,polished);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.582,.182)*(1.+fleck*.12),polished);
      `,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
        if(polished > .5){ ${railLight} }
        if(pane > .5){
          vec2 coords = vec2((yardPost.x+yardPost.z)*.49,yardPost.y*.84);
          vec2 rim=abs(fract(coords)-.5);
          float sash = 1.-smoothstep(.41,.498,max(rim.x,rim.y));
          float glowing = step(.26,fract(dot(floor(coords),vec2(.385,.57))));
          float dusk = 1.-smoothstep(.01,.58,skylight);
          float curtains = (.42+.58*glowing)*(.84+.21*run.b)*(.64+.36*sash);
          outgoingLight += vec3(.95,.595,.24) * (dusk*curtains);
          outgoingLight += vec3(.14,.226,.255)*skylight*sash*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
        }
        ${mast ? apronFittings : ''}
        #include <opaque_fragment>`,
    )
  }
  material.customProgramCacheKey = () => mast ? 'airfield paint' : 'railway paint'
}

// Roads converge on the customs gate, fading into cultivated ground.
export const customsPrint = /* glsl */ `
  float gateFlare(float m){return smoothstep(${gate.clear}.,${gate.raised}.,m);}
  vec2 gateRoad(vec2 yard){
    float m=fieldSite.z>0.?yard.y:-yard.y;
    float offset=yard.x-mix(${gate.x},43.7+32.*sin(m*.02),gateFlare(m));
    float stop=fieldSite.z>0.?${gateEnd(1)}.:fieldSite.z<0.?${gateEnd(-1)}.:${gateEnd(0)}.;
    return vec2(offset,smoothstep(${gate.start}.,76.,m)*(1.-smoothstep(min(279.,stop-55.),stop,m)));
  }
`
export const serviceYard = /* glsl */ `
  ${customsPrint}
  float area(vec2 d,vec2 extent,float blur){
    vec2 gap=abs(d)-extent;
    return 1.-smoothstep(-.4,blur,max(gap.x,gap.y));
  }
  vec3 serviceRoads(vec3 soil,vec2 p,vec4 turf,vec4 nearGrain,float spanM,vec2 dx,vec2 dy){
    // Mirror the railway at Valdora to match the customs yard.
    vec2 q=vec2(p.x,fieldSite.z>0. ? -p.y : p.y);
    float fan = area(q-vec2(123.,0.),vec2(183.,61.5),4.);
    float hedgerow=area(vec2(q.x-122.,abs(q.y)-60.),vec2(176.,1.4),1.5);
    vec3 sod = vec3(.258,.338,.123)*(.57+.86*nearGrain.g);
    if(hedgerow>0. && spanM<145.){
      // Wind-flattened fine blades and broken earth at the kerb.
      vec4 blades=texture2D(grain,mat2(.88,-.47,.47,.88)*q/vec2(36.,12.));
      vec4 grit=texture2D(grain,(q+blades.rb*.013)/17.);
      float dry = smoothstep(.44,.9,nearGrain.r*.6 + blades.a*.4);
      vec3 soilPatch = mix(sod,vec3(.42,.326,.183),dry*.78);
      float gust = .37*(blades.y-.5)+.57*(grit.r-.5)+.283*(grit.a-.5);
      sod = mix(sod,soilPatch*(1.+gust),1.-smoothstep(68.,145.,spanM));
    }
    soil=mix(soil,sod,hedgerow);
    fan*=1.-.81*hedgerow;
    float station = area(q-vec2(119.,-81.),vec2(155.,19.),3.8);
    float link = area(q-vec2(-55.,-78.),vec2(91.,7.),6.);
    float quayside = area(q-vec2(-69.,-103.),vec2(81.,25.),3.5);
    float shed = area(q-vec2(-50.,135.),vec2(166.,41.),3.);
    float reach = area(q-vec2(123.,89.),vec2(133.,8.),10.);
    float terminus = max(station,max(quayside,max(link,max(reach,shed))));
    float concrete = max(terminus,fan);
    float light = turf.r*.24+nearGrain.b*.11+.8;
    vec3 surface = mix(soil,vec3(.415,.382,.318)*light,concrete*(.93-.16*turf.b));
    vec2 curb = abs(fract((q-.26)/vec2(8.,6.))-.5);
    surface *= 1.-.19*smoothstep(.45,.5,max(curb.x,curb.y))*concrete*(1.-smoothstep(250.,750.,spanM));
    float path=area(q-vec2(12.,-69.),vec2(284.,3.8),6.);
    path=max(path, area(q-vec2(159.,96.),vec2(4.,38.),4.));
    // The customs road is red earth rutted by the lorries. Its crown
    // starts beyond the last platform and tails off among the fields.
    vec2 gate=gateRoad(p);
    // Keep both wheel marks in the gap. The gravel edges and wider
    // shoulders resume beyond the backs of the first two sheds.
    float flare=gateFlare(-q.y);
    vec2 edges=mix(vec2(1.76,2.29),vec2(2.84,4.2),flare);
    float grit=.27+.73*flare;
    float footprint=max(length(dx),length(dy));
    float soft=clamp(.51*footprint,.049,4.);
    float chips=0.;
    if(gate.y>0. && abs(gate.x)<72. && footprint<1.) {
      vec4 grass=textureGrad(grain,(mod(here.xz,32.)+vChartOffset)/32.,dx/32.,dy/32.)-.5;
      float verge=(1.-smoothstep(11.,72.,abs(gate.x)))*(1.-smoothstep(.3,1.,footprint));
      if(abs(gate.x)<13.)chips=chippings(dx,dy,nearGrain.xy)*verge*(1.-smoothstep(4.,13.,abs(gate.x)));
      surface*=1.+gate.y*verge*(1.-concrete)*(grass.r*.47+grass.g*.48+chips*.27);
    }
    float access=abs(gate.x+grit*(.44*(turf.g-.5)+.12*chips));
    float road=(1.-smoothstep(edges.x-soft,edges.y+soft,access+grit*(.57*(nearGrain.r-.5)+.81*chips)))*gate.y;
    surface=mix(surface,vec3(.54,.473,.371)*light,path);
    if(road>0.){
      float rut=1.-smoothstep(.14-soft,.31+soft,abs(access-1.11));
      float side=smoothstep(2.4-soft,3.8+soft,access);
      float dry=.63*turf.a+.37*nearGrain.z;
      float drain=(1.-smoothstep(.12-soft,.43+soft,abs(access-3.27)))*smoothstep(.29,.72,dry);
      vec3 earth=mix(vec3(.449,.319,.201),vec3(.676,.541,.383),dry);
      float wear=(.267*rut+.31*drain)*(1.-smoothstep(.21,1.14,soft));
      earth*=light*(1.+.22*(nearGrain.b-.5)-wear-.14*side)*(1.+chips*(.62-.32*rut));
      surface=mix(surface,earth,road);
    }
    float ballast=area(q-vec2(55.,71.),vec2(320.,3.9),3.7);
    surface=mix(surface,vec3(.315,.30,.286)*(.52+.92*nearGrain.r),ballast);
    if(spanM<720.&&concrete>.0){
      float hall=area(q+vec2(0.,81.),vec2(14.1,8.7),2.52);
      float vault=area(q-vec2(-96.,135.),vec2(112.,34.),3.14);
      vec2 dock=vec2(mod(q.x-42.+23.5,47.)-23.5,q.y+89.);
      float warehouses=area(dock-vec2(0.,1.63),vec2(20.3,10.43),2.52)
            *step(19.,q.x)*step(q.x,300.);
      // Soft contact at rest, including moonlit aprons. The existing
      // projected yard mask casts the longer, directional shadow.
      vec2 quay=vec2(mod(q.x+122.+25.5,51.)-25.5,q.y+101.14);
      vec2 cargo=q.x<3.?quay:vec2(dock.x,q.y+74.14);
      float truck=area(cargo,vec2(2.94,.847),1.173);
      float handcart=area(abs(cargo)-vec2(8.5,0.),vec2(1.603,.72),.87);
      float van=area(q-vec2(100.,71.),vec2(66.79,1.52),1.575);
      vec2 entrance=vec2(abs(q.x),q.y)-vec2(9.85,-66.46);
      float cart=area(entrance,vec2(1.63,.762),.89);
      float shadows=max(van,cart);
      bool delivery=(q.x>-144.&&q.x<0.)||(q.x>23.&&q.x<161.);
      if(delivery) shadows=max(shadows,max(truck,handcart));
      float sheds=max(hall,max(warehouses,vault));
      surface*=1.-max(.58*sheds,.64*shadows)*(1.-smoothstep(380.,720.,spanM));
      // Only a tyre-sized patch, right beneath the solid rubber. Match
      // trolley() in port-art, including the mirrored angle at Valdora.
      if(spanM<76. && (cart>0. || (delivery && max(truck,handcart)>0.))){
        vec2 tyre;
        if(truck>0. && delivery){
          float angle=.015+.086*fract((q.x-cargo.x)*.617);
          float ca=cos(angle), sa=sin(angle);
          vec2 axle=mat2(-ca,sa,sa,ca)*cargo;
          tyre=abs(axle-vec2(.0845,0.))-vec2(2.1005,.969);
          // Paired rear wheels on the goods lorries.
          if(axle.x<0.)tyre.y=max(0.,max(tyre.y,-.274-tyre.y));
        }else{
          vec2 centre=cart>0.?entrance:abs(cargo)-vec2(8.5,0.);
          tyre=abs(centre)-vec2(1.327,.913);
        }
        float weight=1.-smoothstep(.078,.292,length(tyre*vec2(.67,1.)));
        surface*=1.-.49*weight*(1.-smoothstep(28.,76.,spanM));
      }
    }
    return surface;
  }
`
