import * as T from 'three'
import { mapDisplay } from '../exposure.js'
import { landmarks } from './landmarks.js'
import { capital, districts } from './basin.js'
import { ports } from './route.js'
import { railway, towpath } from './relief.js'
import { bankShift, besideCustomsRoad } from './roadbed.js'
import { fruitTrees } from './hedgerows.js'
import { fieldEdge } from './field-edges.js'
import { stand } from './woodlots.js'
import { canopy, nearMatrix, transition, handover } from './canopy.js'
import { alpineAir, crown, needles, woodland } from './highlands.js'
import { outposts } from './drop/outposts.js'
import { crossings } from './wayside.js'
import { lanes } from './lanes.js'
import { localGround } from './local-window.js'
import { anchorLookup, groundAnchors } from './ground-anchors.js'
import { maxDisplacement } from './local-relief.js'
import { newYear } from './fireworks.js'

// One small kit of pitched roofs, bell towers and firs. Group by valley
// section so only nearby hamlets cost draw calls. Windows wake at twilight.
function house(tower = false, urban = false) {
  const pos = [],
    roof = []
  function face(a, b, c, d, material = 0) {
    for (const p of d ? [a, b, c, a, c, d] : [a, b, c]) {
      pos.push(...p)
      roof.push(material)
    }
  }
  const level = urban ? 0.8 : tower ? 0.72 : 0.6
  const square = (h, r) => [
    [-r, h, -r],
    [-r, h, r],
    [r, h, r],
    [r, h, -r],
  ]
  const base = square(-0.9, 0.5)
  const wall = square(level, 0.5)
  const eaves = square(level, 0.56)
  const peak = [0, 1.08, 0],
    left = [-0.56, 1, 0],
    right = [0.56, 1, 0]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    face(base[i], base[j], wall[j], wall[i])
    if (tower) face(eaves[i], eaves[j], peak, null, 1)
  }
  if (urban) {
    // Hipped roofs and chimney pots above the street blocks.
    const a = [-0.31, 1, 0],
      b = [0.31, 1, 0]
    face(eaves[0], eaves[1], a, null, 1)
    face(eaves[1], eaves[2], b, a, 1)
    face(eaves[2], eaves[3], b, null, 1)
    face(eaves[3], eaves[0], a, b, 1)
    const stack = (y) => square(y, 0.044).map(([x, h, z]) => [x - 0.26, h, z + 0.19])
    const foot = stack(0.82),
      cap = stack(1.05)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(foot[i], foot[j], cap[j], cap[i], 0.6)
    }
    face(...cap, 1)
  } else if (!tower) {
    face(eaves[0], eaves[1], left)
    face(eaves[2], eaves[3], right)
    face(eaves[1], eaves[2], right, left, 1)
    face(eaves[3], eaves[0], left, right, 1)
    // A flue pierces the downslope, with a square clay cap.
    const stack = (y) => square(y, 0.046).map(([x, h, z]) => [x - 0.26, h, z + 0.19])
    const foot = stack(0.79),
      cap = stack(1.09)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(foot[i], foot[j], cap[j], cap[i], 0.6)
    }
    face(...cap, 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('roof', new T.Float32BufferAttribute(roof, 1))
  g.computeVertexNormals()
  return g
}

const paint = /* glsl */ `
  uniform float diffuse, solar, sunset, day, lunar;
  uniform vec3 lamp;
  varying vec4 vTint;
  varying vec3 vLocal;
  varying float range;
  varying vec2 type;
  uniform sampler2D grain;
  varying vec4 vHaze;
  #ifdef FIR
    varying vec2 vPrint;
    flat varying float fine;
    uniform float focalLength;
    #ifdef BOUGH
      uniform highp sampler2D nearTrees;
    #endif
    uniform sampler2D groves;
  #endif
`

function material(uniforms, trees, urban = false, nearTrees = false) {
  return new T.ShaderMaterial({
    uniforms: trees ? { ...uniforms, focalLength: { value: 0 } } : uniforms,
    side: trees ? T.DoubleSide : T.FrontSide,
    // Preserve partial coverage along the tips of individual branches.
    // These are still opaque depth-writing draws, even on single-sample GPUs.
    alphaToCoverage: nearTrees,
    defines: nearTrees ? { FIR: 1, BOUGH: 1 } : trees ? { FIR: 1 } : urban ? { URBAN: 1 } : {},
    vertexShader: /* glsl */ `
      ${paint}
      ${alpineAir}
      ${anchorLookup}
      uniform vec3 here;
      #ifdef FIR
        attribute vec3 spray;
      #else
        attribute float roof;
      #endif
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
        type = vec2(0.);
        #ifndef FIR
        vec3 n = normalize(basis * (normal / vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
        float beam = max(0.,dot(n,lamp*vec3(-1.,1.,-1.)));
          float clay = fract(dot(instanceMatrix[3].xz,vec2(.417,.761)));
          #ifdef URBAN
            type = vec2(clay,0.);
          #else
            type = vec2(clay,step(37.,length(instanceMatrix[1].xyz)));
          #endif
          tint = mix(mix(vec3(.81,.645,.47),vec3(.96,.91,.816),clay),tint,roof);
          vTint.a = roof;
        #else
          ${transition}
          ${woodland}
        #endif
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
        #ifndef FIR
          #ifdef URBAN
            float near=1.-smoothstep(1200.,5000.,range);
            vec2 uv=vec2((vLocal.x+vLocal.z)*8.,vLocal.y*6.25);
          #else
            float near = 1.-smoothstep(800.,3300.,range);
            vec2 uv = vec2((vLocal.x+vLocal.z)*6.,vLocal.y*3.35);
          #endif
          vec2 section = abs(fract(uv)-.5);
          if(vTint.a > .1){
            // Clay tiles and stretchers on the roof. Fade the courses
            // before a pixel footprint spans multiple rows.
            vec2 tile = abs(fract(vec2(vLocal.x*36.,vLocal.y*24.))-.5);
            float courses = (1.-smoothstep(280.,730.,range))*smoothstep(.32,.5,max(tile.x,tile.y));
            colour *= .76 + .24*smoothstep(.57,.98,vLocal.y) - .13*courses;
          } else {
            float wall = vLocal.y;
            #ifdef URBAN
              float eave=.8;
              colour *= 1.-.18*step(.91,fract(uv.y))*near;
              colour *= mix(vec3(1.),vec3(.69,.78,.76),step(.72,type.x));
            #else
              float eave = mix(.6,.72,type.y);
            #endif
            float sunshade = .55+.45*smoothstep(.0,.13,eave-wall);
            float wood = (1.-type.y)*step(.59,type.x)*step(.33,wall);
            colour *= mix(vec3(1.),vec3(.59,.39,.29),wood);
            colour *= mix(1.,sunshade*(.69+.31*smoothstep(-.02,.09,wall)),near);
            float light = step(.36,fract(type.x*57.+dot(floor(uv),vec2(.71,.37))));
            float window = step(max(section.x*1.29,section.y),.238) * step(.035,wall) * step(wall,eave-.02);
            float trim = step(max(section.x,.97*section.y),.249);
            colour *= 1.-.7*trim*near*(1.-type.y);
            vec3 glass = mix(vec3(.075,.105,.17),vec3(.22,.287,.32),diffuse);
            glass += vec3(1.,.618,.238)*light*(1.-smoothstep(.0,.55,diffuse));
            colour = mix(colour,glass,window*near*(1.-type.y));
            #ifdef URBAN
              colour+=vec3(.29,.145,.041)*(1.-day)*smoothstep(1100.,5000.,range)*light;
            #endif
            if(type.y>.5){
              float u = fract(vLocal.x+vLocal.z+.001)-.5;
              float dial = length(vec2(u,(wall-.59)*3.94));
              colour *= 1.-.85*step(abs(u),.101)*step(.35,wall)*step(wall,.46);
              colour = mix(colour,vec3(.11,.085,.057),step(dial,.269));
              colour = mix(colour,vec3(.96,.82,.59),step(dial,.207));
            }
          }
        #else
          ${needles}
          ${handover}
        #endif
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
        vec2 axis = normalize(lamp.xz + .00001);
        vec2 footprint=mix(vec2(1.72,1.64),vec2(1.23,1.26),stand);
        vec2 v = position.xy * (size*footprint+vec2(length(shift),0.));
        p.xz += shift*mix(.42,.52,stand) + mat2(axis,vec2(-axis.y,axis.x))*v;
        vec2 st = vec2(cellStart,0.) - p.xz;
        float gap=mix(.11,.72,smoothstep(220.,920.,distance(st,highFocus.xz)));
        p.y = texture2D(relief,(st-atlas.xy)*atlas.zw).r+groundLift(st)+gap+correction;
        vec4 mv = modelViewMatrix * vec4(p,1.);
        range = length(mv.xyz);
        uv0 = position.xy*2.;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float solar;
      uniform sampler2D groves;
      varying vec2 uv0;
      varying float stand;
      varying float range;
      void main(){
        float alpha = (1.-smoothstep(.19,1.,dot(uv0,uv0))) * (.26+.33*solar);
        if(stand>.5){
          vec2 uv=vec2(uv0.y,-uv0.x)*.5+.5;
          float canopies=texture2D(groves,vec2((uv.x+1.)*.25,(uv.y*2.+1.)*.25)).a;
          // Layered shadows leave soft skylight between the trunks.
          alpha*=mix(.22+canopies*.42,.72,smoothstep(490.,5600.,range));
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
    add(x, y, z, w, h, d, angle, hex) {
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
      const cos = Math.cos(angle), sin = Math.sin(angle)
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
      colours[count * 3] = (hex >> 16) / 255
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

export function villages(root, relief, maps, sites, renderer) {
  const uniforms = { ...maps, anchors: { value: null }, firstSite: { value: 0 } }
  let seed = 77598
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const { elevation, waterline } = relief
  const blocks = new T.Group()
  blocks.name = 'Valley settlements'
  root.add(blocks)
  const kit = [house(), house(true), crown(), house(false, true)]
  const walls = material(uniforms, false)
  const leaves = material(uniforms, true)
  const town = material(uniforms, false, true)
  const shadow = new T.PlaneGeometry()
  const streetGrid = new T.PlaneGeometry(1, 1, 24, 24)
  const brick = [0x904635, 0xab6850, 0x6a4841, 0x734939, 0x47474a, 0x73605a]
  const thickets = []
  const temp = new T.Object3D()
  const list = kit.map(batch)
  const sectors = []
  const squares = []
  const roofs = []
  const clearings = Object.values(outposts).map(({ site }) => site)
  for (const { s: origin, t: across, capital: central } of districts()) {
    const group = new T.Group()
    group.position.x = -origin
    group.userData.across = across
    const plots = []
    const reserves = clearings.filter((site) => Math.abs(site.s - origin) < 7200)
    const rails = crossings.filter(([s]) => Math.abs(s - origin) < 7800)
    function plant(kind, s, t, w, h, d, angle, hex) {
      // Leave space for the crown or eaves on either side of both lines.
      const bank = waterline(s, t)
      if (bank < 34 || s * s + t * t < 390 ** 2 || (s - 300000) ** 2 + t * t < 390 ** 2) return
      if (bank < towpath + 64) {
        const margin = Math.hypot(w, d)
        const rail = bank - railway
        if (rail > -margin - 6 && rail < margin + 6 + bankShift(s, t)) return
        if (Math.abs(bank - towpath) < margin + 15) return
      }
      // Bound the actual eaves or the crown rather than a whole lot.
      const radius = kind === 2 ? .66 * w : .56 * Math.sqrt(w*w+d*d)
      if (besideCustomsRoad(s, t, radius)) return
      if (Math.abs(s - ports.falkenau.s) < 190 && Math.abs(t - ports.falkenau.t) < 3400) return
      if (Math.abs(t) < 124 && Math.min(Math.abs(s), Math.abs(s - 300000)) < 900) return
      if (kind === 2) {
        for (const site of reserves) {
          if ((s - site.s) ** 2 + (t - site.t) ** 2 < (site.radius + 24) ** 2) return
        }
        for (const [x, z, k, , left, right] of rails) {
          const q = t - z
          if (q > left - 60 && q < right + 60 && Math.abs(s - x - k * q) < 46 + w) return
        }
      }
      const y = elevation(s, t)
      if (y > 1930 || Math.abs(y - elevation(s + 12, t + 12)) > 6) return
      // Reserve the painted cart tracks after planting to avoid consuming
      // any extra random draws in the surrounding village layout.
      if (kind === 2) {
        if (bank > 50 && y < 1750 && fieldEdge(uniforms.grain.value.image.data, s, t, 0.66 * w) < 0)
          return
      } else sites.house(s, t, w, d, angle)
      list[kind].add(origin - s, y, -t, w, h, d, angle, hex)
      // Falkenau is built block by block rather than around one belfry.
      if (kind === 3 && list[kind].length % 31 === 0) squares.push({ s, t, city: true })
    }
    function village(s, t, big) {
      const yaw = rand() * 2 - 1
      const c = Math.cos(yaw),
        k = Math.sin(yaw)
      const n = big ? 7 : 3
      const count = list[0].length
      if (big) {
        plant(1, s, t, 13, 51, 13, yaw, 0x445159)
        plant(0, s + 19 * c, t - 19 * k, 26, 21, 16, yaw, 0x7d382b)
      }
      for (let i = -n; i <= n; i++)
        for (let j = -n; j <= n; j++) {
          if (Math.abs(i) + Math.abs(j) < 2 || rand() < 0.36) continue
          const row = i * 36 + rand() * 7,
            v = j * 31 + rand() * 6 + Math.sin(row * 0.024) * 6.5,
            u = row + Math.sin(v * 0.019) * 9
          const x = s + c * u + k * v,
            z = t + c * v - k * u
          plant(
            0,
            x,
            z,
            13 + rand() * 12,
            10 + rand() * 8,
            9 + rand() * 7,
            yaw - 0.15 * Math.cos(row * 0.024),
            brick[Math.floor(rand() * brick.length)],
          )
          if (rand() < 0.52)
            plant(2, x + 2.5 * c + 12 * k, z + 12 * c - 2.5 * k, 6, 13, 6, yaw, 0x3e5a36)
        }
      if (list[0].length > count + 1) {
        sites.village(s, t, n, yaw)
        squares.push({ s, t, big })
        temp.position.set(origin - s, elevation(s, t), -t)
        temp.rotation.y = yaw
        temp.scale.set(72 * (n + 5), n, 62 * (n + 5))
        temp.updateMatrix()
        plots.push(temp.matrix.clone())
      }
    }
    if (central) capital(uniforms, plant, rand, sites)
    if (!across)
      for (const [s] of landmarks)
        if (Math.round(s / 12000) === origin / 12000) {
          let t = s === 300000 ? 615 : -720
          while (waterline(s, t) < 350 && Math.abs(t) < 4200) t += Math.sign(t) * 80
          village(s, t, true)
        }
    if (!central)
      for (let i = 0; i < (across ? 4 : 7); i++) {
        const s = origin + (rand() - 0.5) * 11900
        let t = across + rand() * 6400 - 3200
        if (waterline(s, t) < 210) t += 410
        village(s, t, i === 1)
      }
    for (let i = 0; i < (central ? 95 : across ? 17 : 46); i++) {
      const s = origin + (rand() - 0.5) * 12000,
        t = across + rand() * 8400 - 4200
      if (central && Math.abs(s - origin) < 2040 && Math.abs(t - across) < 1680) continue
      stand(s, t, relief, rand, plant)
    }
    if (!central) fruitTrees(origin, across, uniforms.grain.value.image.data, plots, relief, plant)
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
    for (const i of [0, 1, 3, 2]) {
      const instances = list[i]
      if (!instances.length) continue
      const mesh = new T.InstancedMesh(
        kit[i],
        i === 2 ? leaves : i === 3 ? town : walls,
        instances.length,
      )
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
    if (plots.length) {
      const roads = lanes(uniforms, streetGrid, origin, plots)
      group.add(roads)
      group.userData.roads = roads
    }
    ground.renderOrder = -5
    group.add(ground)
    group.userData.shade = ground
    blocks.add(group)
    sectors.push(group)
  }
  const crowns = canopy(blocks, thickets, sites, leaves, () => material(uniforms, true, false, true))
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
      if (sector.userData.roads) sector.userData.roads.visible = range < 11200
    }
    anchors()
  }
}
