import * as T from 'three'
import { mapDisplay } from '../exposure.js'
import { landmarks } from './landmarks.js'
import { capital, districts } from './basin.js'
import { ports } from './route.js'
import { railway, towpath } from './relief.js'
import { lanes } from './lanes.js'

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
`

function material(uniforms, trees, urban = false) {
  return new T.ShaderMaterial({
    uniforms,
    defines: trees ? { FIR: 1 } : urban ? { URBAN: 1 } : {},
    vertexShader: /* glsl */ `
      ${paint}
      #ifndef FIR
        attribute float roof;
      #endif
      void main() {
        mat3 basis = mat3(instanceMatrix);
        vec3 n = normalize(basis * (normal / vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
        float beam = max(0.,dot(n,lamp*vec3(-1.,1.,-1.)));
        vec3 tint = instanceColor.rgb;
        type = vec2(0.);
        #ifndef FIR
          float clay = fract(dot(instanceMatrix[3].xz,vec2(.417,.761)));
          #ifdef URBAN
            type = vec2(clay,0.);
          #else
            type = vec2(clay,step(37.,length(instanceMatrix[1].xyz)));
          #endif
          tint = mix(mix(vec3(.81,.645,.47),vec3(.96,.91,.816),clay),tint,roof);
          vTint.a = roof;
        #else
          tint *= .67 + .49*position.y;
          type.x = fract(instanceMatrix[3].z*.61);
          vTint.a = 0.;
        #endif
        vTint.rgb = tint * (vec3(.048,.074,.125) + lunar*.27 + diffuse*vec3(.44,.49,.61)
          + beam*solar*mix(vec3(1.,.51,.24),vec3(1.,.96,.81),day));
        vLocal = position;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position,1.);
        range = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${paint}
      void main() {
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
          vec2 crown = vec2(vLocal.x+vLocal.z*.77,vLocal.y);
          vec3 bough = texture2D(grain,(crown*vec2(13.,31.)+type.x*300.)/512.).rgb;
          float radius = length(vLocal.xz);
          float taper = max(.13, .52*(1.-vLocal.y));
          float needles = dot(bough,vec3(.41,.37,.22));
          float close = 1.-smoothstep(380.,1750.,range);
          if(radius>taper*(.45+needles*1.22)+(1.-close)*.9) discard;
          colour *= 1.+(needles-.52)*1.12*close;
          colour += vec3(.023,.043,.018)*smoothstep(.55,.95,needles)*close*solar;
        #endif
        vec3 mist = mix(vec3(.038,.063,.109),vec3(.63,.746,.86),diffuse)
          + vec3(.16,.18,.23)*lunar + vec3(.13,.04,.015)*sunset;
        colour = mix(colour,mist,1.-exp(-range*.000054));
        gl_FragColor = sRGBTransferEOTF(vec4(clamp(colour,0.,1.),1.));
        ${mapDisplay}
        #include <colorspace_fragment>
      }
    `,
  })
}

// Irregular, overlapping boughs keep a spruce silhouette on low final.
function spruce() {
  const positions = []
  for (const [level, radius, tip] of [
    [-0.17, 0.52, 0.56],
    [0.18, 0.42, 0.77],
    [0.45, 0.32, 1],
  ]) {
    function point(i) {
      const az = ((i % 6) * Math.PI) / 3 + tip
      return [Math.sin(az) * radius, level + (i % 2) * 0.12, Math.cos(az) * radius]
    }
    for (let i = 0; i < 6; i++) positions.push(...point(i), ...point(i + 1), 0, tip, 0)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  return geo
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
      uniform vec3 lamp; uniform float cellStart;
      uniform vec4 atlas;
      uniform sampler2D relief;
      varying vec2 uv0;
      varying float range;
      void main(){
        vec3 p = instanceMatrix[3].xyz;
        // modelMatrix already contains the ship attitude and heading.
        // Reconstruct geographic coordinates in the sector before them.
        float size = length(instanceMatrix[0].xyz);
        float height = length(instanceMatrix[1].xyz);
        vec2 shift = lamp.xz * height / max(.45,lamp.y);
        vec2 axis = normalize(lamp.xz + .00001);
        vec2 v = position.xy * vec2(size*1.72+length(shift),size*1.64);
        p.xz += shift*.42 + mat2(axis,vec2(-axis.y,axis.x))*v;
        vec2 st = vec2(cellStart,0.) - p.xz;
        p.y = texture2D(relief,(st-atlas.xy)*atlas.zw).r+.72;
        vec4 mv = modelViewMatrix * vec4(p,1.);
        range = length(mv.xyz);
        uv0 = position.xy*2.;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float solar;
      varying vec2 uv0;
      varying float range;
      void main(){
        float alpha = (1.-smoothstep(.19,1.,dot(uv0,uv0))) * (.26+.33*solar);
        gl_FragColor = vec4(.03,.052,.082,alpha*(1.-smoothstep(3100.,7600.,range)));
      }
    `,
    side: T.BackSide,
  })
}

export function villages(root, relief, uniforms) {
  let seed = 77598
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const { elevation, waterline } = relief
  const blocks = new T.Group()
  blocks.name = 'Valley settlements'
  root.add(blocks)
  const kit = [house(), house(true), spruce(), house(false, true)]
  const walls = material(uniforms, false)
  const leaves = material(uniforms, true)
  const town = material(uniforms, false, true)
  const shadow = new T.PlaneGeometry()
  const streetGrid = new T.PlaneGeometry(1, 1, 24, 24)
  const brick = [0x904635, 0xab6850, 0x6a4841, 0x734939, 0x47474a, 0x73605a]
  const pine = [0x15382a, 0x263e27, 0x365735, 0x1d3d2c]
  const temp = new T.Object3D()
  const sectors = []
  for (const { s: origin, t: across, capital: central } of districts()) {
    const group = new T.Group()
    group.position.x = -origin
    group.userData.across = across
    const list = [[], [], [], []]
    const plots = []
    function plant(kind, s, t, w, h, d, angle, hex) {
      // Leave space for the crown or eaves on either side of both lines.
      const bank = waterline(s, t)
      if (bank < 34 || Math.hypot(s, t) < 390 || Math.hypot(s - 300000, t) < 390) return
      if (bank < towpath + 64) {
        const margin = Math.hypot(w, d)
        if (Math.abs(bank - railway) < margin + 6 || Math.abs(bank - towpath) < margin + 15) return
      }
      if (Math.abs(s - ports.falkenau.s) < 190 && Math.abs(t - ports.falkenau.t) < 3400) return
      if (Math.abs(t) < 124 && Math.min(Math.abs(s), Math.abs(s - 300000)) < 900) return
      const y = elevation(s, t)
      if (y > 1930 || Math.abs(y - elevation(s + 12, t + 12)) > 6) return
      temp.position.set(origin - s, y, -t)
      temp.rotation.y = angle
      temp.scale.set(w, h, d)
      temp.updateMatrix()
      list[kind].push({ matrix: temp.matrix.clone(), hex })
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
          if (rand() < 0.52) plant(2, x + 10, z + 10, 9, 21, 9, yaw, pine[1])
        }
      if (list[0].length > count + 1) {
        temp.position.set(origin - s, elevation(s, t), -t)
        temp.rotation.y = yaw
        temp.scale.set(72 * (n + 5), n, 62 * (n + 5))
        temp.updateMatrix()
        plots.push(temp.matrix.clone())
      }
    }
    if (central) capital(uniforms, plant, rand)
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
      for (let j = 0; j < 68; j++) {
        const h = 16 + rand() * 17,
          w = h * 0.52
        plant(
          2,
          s + (rand() - 0.5) * 460,
          t + (rand() - 0.5) * 245,
          w,
          h,
          w,
          rand() * 3,
          pine[Math.floor(rand() * pine.length)],
        )
      }
    }
    list.forEach((instances, i) => {
      if (!instances.length) return
      const mesh = new T.InstancedMesh(
        kit[i],
        i === 2 ? leaves : i === 3 ? town : walls,
        instances.length,
      )
      instances.forEach(({ matrix, hex }, j) => {
        mesh.setMatrixAt(j, matrix)
        mesh.setColorAt(j, new T.Color(hex).convertLinearToSRGB())
      })
      mesh.computeBoundingSphere()
      group.add(mesh)
    })
    if (plots.length) {
      const roads = lanes(uniforms, streetGrid, origin, plots)
      group.add(roads)
      group.userData.roads = roads
    }
    const trees = list.flat()
    const mat = shade({ ...uniforms, cellStart: { value: origin } })
    const ground = new T.InstancedMesh(shadow, mat, trees.length)
    trees.forEach(({ matrix }, i) => ground.setMatrixAt(i, matrix))
    ground.computeBoundingSphere()
    ground.renderOrder = -5
    group.add(ground)
    group.userData.shade = ground
    blocks.add(group)
    sectors.push(group)
  }
  return (ship) => {
    blocks.position.set(ship.s, -ship.altitude, ship.t)
    for (const sector of sectors) {
      const range = Math.hypot(ship.s + sector.position.x, ship.t - sector.userData.across)
      sector.visible = range < 19500
      sector.userData.shade.visible = range < 14000
      if (sector.userData.roads) sector.userData.roads.visible = range < 11200
    }
  }
}
