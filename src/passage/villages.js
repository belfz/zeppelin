import * as T from 'three'
import { mapDisplay } from '../exposure.js'
import { buildingGeometry, buildingMaterial } from './buildings.js'
import { capital, civicSquares } from './basin.js'
import { buildable, parishes, randomStream } from './parishes.js'
import { railway, towpath } from './relief.js'
import { bankShift, besideCustomsRoad } from './roadbed.js'
import { fruitTrees } from './hedgerows.js'
import { fieldEdge } from './field-edges.js'
import { stand } from './woodlots.js'
import { canopy, nearMatrix, transition, handover } from './canopy.js'
import { alpineAir, crown, needles, woodland } from './highlands.js'
import { outposts } from './drop/outposts.js'
import { crossings } from './crossings.js'
import { localGround } from './local-window.js'
import { anchorLookup, groundAnchors } from './ground-anchors.js'
import { maxDisplacement } from './local-relief.js'
import { newYear } from './fireworks.js'

const paint = /* glsl */ `
  uniform float diffuse, solar, sunset, day, lunar;
  uniform vec3 lamp;
  varying vec4 vTint;
  varying vec3 vLocal;
  varying float range;
  varying vec2 type;
  uniform sampler2D grain;
  varying vec4 vHaze;
  varying vec2 vPrint;
  flat varying float fine;
  uniform float focalLength;
  #ifdef BOUGH
    uniform highp sampler2D nearTrees;
  #endif
  uniform sampler2D groves;
`

function foliage(uniforms, nearTrees = false) {
  return new T.ShaderMaterial({
    uniforms: { ...uniforms, focalLength: { value: 0 } },
    side: T.DoubleSide,
    // Preserve partial coverage along the tips of individual branches.
    // These are still opaque depth-writing draws, even on single-sample GPUs.
    alphaToCoverage: nearTrees,
    defines: nearTrees ? { FIR: 1, BOUGH: 1 } : { FIR: 1 },
    vertexShader: /* glsl */ `
      ${paint}
      ${alpineAir}
      ${anchorLookup}
      uniform vec3 here;
      attribute vec3 spray;
      void main() {
        #ifdef BOUGH
          ${nearMatrix}
        #else
          int siteIndex = firstSite + gl_InstanceID;
        #endif
        mat3 basis = mat3(instanceMatrix);
        // Sample at the root, never the individual eave or branch.
        vec3 base = modelMatrix[3].xyz*mat3(modelMatrix) + instanceMatrix[3].xyz;
        vec3 point = here+base*vec3(-1.,1.,-1.);
        float lift=anchorY(siteIndex)-instanceMatrix[3].y;
        vec3 tint = instanceColor.rgb;
        vLocal=position;
        ${transition}
        ${woodland}
        vTint.rgb = tint * (vec3(.048,.074,.125) + lunar*.27 + diffuse*vec3(.44,.49,.61)
          + beam*solar*mix(vec3(1.,.51,.24),vec3(1.,.96,.81),day));
        vec4 placed=instanceMatrix*vec4(vLocal,1.);
        placed.y+=lift;
        point.y+=lift;
        vec4 mv=modelViewMatrix*placed;
        range = length(mv.xyz);
        vec3 direction = (mv.xyz*mat3(modelViewMatrix))*vec3(-1.,1.,-1.);
        float facing = max(0.,dot(direction,lamp)/max(.01,range));
        float mist = textureLod(grain,point.xz/(512.*1340.),0.).a;
        vHaze=vec4(horizonColour(facing*facing*facing),valleyHaze(range,point.y+80.,mist));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${paint}
      void main() {
        float coverage = 1.;
        vec3 colour = vTint.rgb;
        ${needles}
        ${handover}
        colour = mix(colour,vHaze.rgb,vHaze.a);
        gl_FragColor = sRGBTransferEOTF(vec4(clamp(colour,0.,1.),coverage));
        ${mapDisplay}
        #include <colorspace_fragment>
      }
    `,
  })
}

// Shared, softly edged contact under the trees and rooftops. Sample the
// relief at each corner so a shadow climbs the same slope as its village.
function shade(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: /* glsl */ `
      ${localGround}
      uniform vec3 lamp; uniform float cellStart;
      uniform vec4 atlas;
      uniform sampler2D relief;
      ${anchorLookup}
      varying vec2 uv0;
      varying float stand;
      varying float range;
      flat varying vec4 eaves;
      void main(){
        vec3 p = instanceMatrix[3].xyz;
        vec2 root=vec2(cellStart,0.)-p.xz;
        float correction=anchorY(firstSite+gl_InstanceID)-p.y-groundLift(root);
        // modelMatrix already contains the ship attitude and heading.
        // Reconstruct geographic coordinates in the sector before them.
        float size = length(instanceMatrix[0].xyz);
        float height = length(instanceMatrix[1].xyz);
        stand=instanceColor.r;
        vec2 shift = lamp.xz * height / max(.45,lamp.y);
        uv0 = position.xy*2.;
        eaves=vec4(0.);
        if (stand>.5){
          vec2 axis=normalize(lamp.xz+.00001);
          vec2 v=position.xy*(size*vec2(1.23,1.26)+vec2(length(shift),0.));
          p.xz+=shift*.52+mat2(axis,vec2(-axis.y,axis.x))*v;
        } else {
          // Work in the house frame. The support polygon is a rectangle
          // swept from the receiving ground to the projected cornice.
          vec2 axis=instanceMatrix[0].xz/size;
          mat2 local=mat2(axis,vec2(-axis.y,axis.x));
          vec2 halfRoof=vec2(size,length(instanceMatrix[2].xz))*.485;
          vec2 sweep=(shift*local)*.412*smoothstep(.01,.22,lamp.y);
          uv0*=halfRoof+abs(sweep)+4.;
          eaves=vec4(halfRoof,sweep);
          p.xz+=local*(uv0+sweep);
        }
        vec2 st = vec2(cellStart,0.) - p.xz;
        float gap=mix(.11,.72,smoothstep(220.,920.,distance(st,highFocus.xz)));
        p.y = texture2D(relief,(st-atlas.xy)*atlas.zw).r+groundLift(st)+gap+correction;
        vec4 mv = modelViewMatrix * vec4(p,1.);
        range = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float solar;
      uniform sampler2D groves;
      varying vec2 uv0;
      varying float stand;
      varying float range;
      flat varying vec4 eaves;
      void main(){
        float alpha = (1.-smoothstep(.19,1.,dot(uv0,uv0))) * (.26+.33*solar);
        if(stand>.5){
          vec2 uv=vec2(uv0.y,-uv0.x)*.5+.5;
          float canopies=texture2D(groves,vec2((uv.x+1.)*.25,(uv.y*2.+1.)*.25)).a;
          // Layered shadows leave soft skylight between the trunks.
          alpha*=mix(.22+canopies*.42,.72,smoothstep(490.,5600.,range));
        } else {
          vec2 halfRoof=eaves.xy, sweep=eaves.zw;
          vec2 side=normalize(vec2(-sweep.y,sweep.x)+.0001);
          vec2 along=abs(uv0)-abs(sweep)-halfRoof;
          float crosswise=abs(dot(uv0,side))-dot(halfRoof,abs(side));
          float edge=max(max(along.x,along.y),crosswise);
          float penumbra=min(3.9,.53+.027*length(sweep)+.56*fwidth(edge));
          float shade=1.-smoothstep(-penumbra,penumbra,edge);
          vec2 base=abs(uv0+sweep)-halfRoof;
          float contact=1.-smoothstep(-.5,3.8,max(base.x,base.y));
          alpha=.26*contact+(.53-.15*contact)*solar*shade;
        }
        vec3 hue=mix(vec3(.03,.052,.082),vec3(.048,.084,.043),stand);
        float fade=mix(smoothstep(3100.,7600.,range),smoothstep(6400.,10700.,range),stand);
        gl_FragColor=vec4(hue,alpha*(1.-fade));
      }
    `,
    side: T.BackSide,
  })
}

// Keep a single reusable staging buffer per kit. Each plant goes directly
// into the next instance slot. Don't allocate a matrix and two colour
// conversions for every crown and then flatten the sector a second time.
function batch() {
  let data = new Float32Array(512 * 16)
  let colours = new Float32Array(512 * 3)
  let count = 0,
    extent = 0
  const bounds = new T.Box3()
  const position = new T.Vector3()
  return {
    get length() {
      return count
    },
    add(x, y, z, w, h, d, angle, hex, nave = false) {
      bounds.expandByPoint(position.set(x, y, z))
      extent = Math.max(extent, w, h, d)
      if (16 * count === data.length) {
        const large = new Float32Array(data.length * 2)
        large.set(data)
        data = large
        const palette = new Float32Array(colours.length * 2)
        palette.set(colours)
        colours = palette
      }
      // Every placement is translation × yaw × scale. Write its eight
      // variable entries and the constant 1. The zeroes survive reuse.
      const offset = count * 16
      const cos = Math.cos(angle),
        sin = Math.sin(angle)
      data[offset] = w * cos
      data[offset + 2] = -w * sin
      data[offset + 5] = h
      data[offset + 8] = d * sin
      data[offset + 10] = d * cos
      data[offset + 12] = x
      data[offset + 13] = y
      data[offset + 14] = z
      data[offset + 15] = 1
      // The village shader applies its display conversion after lighting.
      // A parish nave uses the chalet shell. Carry the variant above
      // the normal red range to avoid a new draw for a single roof.
      colours[count * 3] = (hex >> 16) / 255 + (nave ? 1 : 0)
      colours[count * 3 + 1] = ((hex >> 8) & 255) / 255
      colours[count * 3 + 2] = (hex & 255) / 255
      count++
    },
    write(mesh, ground, offset) {
      const matrices = data.subarray(0, count * 16)
      mesh.instanceMatrix.array.set(matrices)
      mesh.instanceColor = new T.InstancedBufferAttribute(colours.slice(0, 3 * count), 3)
      ground.instanceMatrix.array.set(matrices, offset * 16)
      // Keep an enclosing sphere for the entire lot, including the ground
      // projection at low Sun. Avoid reconstructing every transform twice.
      mesh.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
      mesh.boundingSphere.radius += extent * 1.72 + maxDisplacement
      const contact = mesh.boundingSphere.clone()
      contact.radius += extent * 2.7
      ground.boundingSphere.union(contact)
      count = extent = 0
      bounds.makeEmpty()
    },
  }
}

export function villages(root, terrain, maps, sites, renderer, plots) {
  const uniforms = { ...maps, anchors: { value: null }, firstSite: { value: 0 } }
  const relief = terrain.survey ?? terrain
  const { elevation, waterline } = relief
  const grain = maps.grain.value.image.data
  const blocks = new T.Group()
  blocks.name = 'Valley settlements'
  root.add(blocks)
  const kit = [
    buildingGeometry(0),
    buildingGeometry(1),
    crown(),
    buildingGeometry(3),
    buildingGeometry(4),
  ]
  const walls = buildingMaterial(uniforms)
  const leaves = foliage(uniforms)
  const shadow = new T.PlaneGeometry()
  const thickets = []
  const list = kit.map(batch)
  const sectors = []
  const squares = []
  const roofs = []
  const clearings = Object.values(outposts).map(({ site }) => site)
  for (const { s: origin, t: across, capital: central, plans, woods } of parishes(relief, sites)) {
    const group = new T.Group()
    group.position.x = -origin
    group.userData.across = across
    const reserves = clearings.filter((site) => Math.abs(site.s - origin) < 7200)
    const rails = crossings.filter(([s]) => Math.abs(s - origin) < 7800)
    function plant(kind, s, t, w, h, d, angle, hex) {
      if (kind !== 2) {
        if (
          !sites.available(s, t, w, d, angle) ||
          !buildable(terrain, grain, central, s, t, w, h, d, angle)
        )
          return false
        sites.house(s, t, w, d, angle)
        const nave = kind === 5
        list[nave ? 0 : kind].add(origin - s, elevation(s, t), -t, w, h, d, angle, hex, nave)
        return true
      }
      // Keep the full crown clear of the track and path.
      const bank = waterline(s, t)
      if (bank < 34 || s * s + t * t < 390 ** 2 || (s - 300000) ** 2 + t * t < 390 ** 2) return
      if (bank < towpath + 64) {
        const margin = Math.hypot(w, d)
        const rail = bank - railway
        if (rail > -margin - 6 && rail < margin + 6 + bankShift(s, t)) return
        if (Math.abs(bank - towpath) < margin + 15) return
      }
      const radius = 0.66 * w
      if (besideCustomsRoad(s, t, radius)) return false
      for (const site of reserves) {
        if ((s - site.s) ** 2 + (t - site.t) ** 2 < (site.radius + 24) ** 2) return false
      }
      for (const [x, z, k, , left, right] of rails) {
        const q = t - z
        if (q > left - 60 && q < right + 60 && Math.abs(s - x - k * q) < 46 + w) return false
      }
      const y = elevation(s, t)
      if (y > 1930 || Math.abs(y - elevation(s + 12, t + 12)) > 6) return false
      if (bank > 50 && y < 1750 && fieldEdge(grain, s, t, radius) < 0) return false
      list[kind].add(origin - s, y, -t, w, h, d, angle, hex)
      return true
    }
    if (central) {
      capital(uniforms, plant, randomStream(origin), sites)
      squares.push(...civicSquares)
    }
    for (const plan of plans) {
      const houses = plan.houses.filter((p) => plant(...p))
      if (!houses.length) continue
      plots?.village(plan, houses)
      if (houses.length < 2) continue
      for (const tree of plan.trees) plant(...tree)
      // Keep the customary launch by the belfry where it is still
      // clear. The new green provides an alternative on tighter streets.
      squares.push({ s: plan.s, t: plan.t, big: plan.big, green: plan.squares[0] })
    }
    const rand = randomStream(woods)
    for (let i = 0; i < (central ? 95 : across ? 17 : 46); i++) {
      const s = origin + (rand() - 0.5) * 12000,
        t = across + rand() * 8400 - 4200
      if (central && Math.abs(s - origin) < 2040 && Math.abs(t - across) < 1680) continue
      stand(s, t, relief, rand, plant)
    }
    if (!central) fruitTrees(origin, across, grain, relief, plant)
    const mat = shade({ ...uniforms, cellStart: { value: origin } })
    const ground = new T.InstancedMesh(
      shadow,
      mat,
      list.reduce((n, x) => n + x.length, 0),
    )
    ground.instanceColor = new T.InstancedBufferAttribute(new Uint8Array(ground.count * 3), 3, true)
    ground.boundingSphere = new T.Sphere()
    let start = 0
    // Put the crowns and their contact prints last for the cross-district pass.
    for (const i of [0, 1, 3, 4, 2]) {
      const instances = list[i]
      if (!instances.length) continue
      const mesh = new T.InstancedMesh(kit[i], i === 2 ? leaves : walls, instances.length)
      instances.write(mesh, ground, start)
      mesh.userData.firstSite = start
      if (i !== 2) roofs.push({ origin, data: mesh.instanceMatrix.array })
      if (i === 2) {
        thickets.push({ origin, mesh, ground, start })
        ground.instanceColor.array.fill(255, start * 3, (start + mesh.count) * 3)
      }
      start += mesh.count
      group.add(mesh)
    }
    ground.renderOrder = -5
    group.add(ground)
    group.userData.shade = ground
    blocks.add(group)
    sectors.push(group)
  }
  const crowns = canopy(blocks, thickets, sites, leaves, () => foliage(uniforms, true))
  const anchors = groundAnchors(renderer, uniforms, sectors)
  const celebrate = newYear(root, relief, squares, roofs, uniforms)
  return (ship, run) => {
    crowns(ship)
    celebrate(ship, run)
    blocks.position.set(ship.s, -ship.altitude, ship.t)
    for (const sector of sectors) {
      const range = Math.hypot(ship.s + sector.position.x, ship.t - sector.userData.across)
      sector.visible = range < 19500
      sector.userData.shade.visible = range < 18700
    }
    anchors()
  }
}
