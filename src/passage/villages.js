import * as T from 'three'
import { mapDisplay } from '../exposure.js'
import { landmarks } from './landmarks.js'

// One small kit of pitched roofs, bell towers and firs. Group by valley
// section so only nearby hamlets cost draw calls. Windows wake at twilight.
function house(tower = false) {
  const pos = [],
    roof = []
  function face(a, b, c, d, material = 0) {
    for (const p of d ? [a, b, c, a, c, d] : [a, b, c]) {
      pos.push(...p)
      roof.push(material)
    }
  }
  const level = tower ? 0.72 : 0.6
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
  if (!tower) {
    face(eaves[0], eaves[1], left)
    face(eaves[2], eaves[3], right)
    face(eaves[1], eaves[2], right, left, 1)
    face(eaves[3], eaves[0], left, right, 1)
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
`

function material(uniforms, trees) {
  return new T.ShaderMaterial({
    uniforms,
    defines: trees ? { FIR: 1 } : {},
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
        #ifndef FIR
          float clay = fract(dot(instanceMatrix[3].xz,vec2(.417,.761)));
          tint = mix(mix(vec3(.81,.645,.47),vec3(.96,.91,.816),clay),tint,roof);
          vTint.a = (1.-roof) * smoothstep(.1,.45,position.y);
        #else
          tint *= .74 + .35*position.y;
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
          vec2 uv = vec2((vLocal.x+vLocal.z)*6.,vLocal.y*3.);
          vec2 cell = abs(fract(uv)-.5);
          float glow = step(.06,vTint.a) * step(max(cell.x,cell.y),.235);
          colour = mix(colour,mix(vec3(1.,.65,.27),vec3(.14,.15,.19),diffuse),glow*(1.-smoothstep(1000.,3800.,range)));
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

// Two irregular, overlapping skirts preserve a spruce silhouette when
// seen against the sky from the low final approach. A dozen triangles.
function spruce() {
  const positions = []
  for (const [level, radius, tip] of [
    [-0.19, 0.52, 0.71],
    [0.28, 0.4, 1],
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
        vec2 rg = texture2D(relief,(st-atlas.xy)*atlas.zw).rg;
        p.y = dot(rg,vec2(65280.,255.))+.72;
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
  const kit = [house(), house(true), spruce()]
  const walls = material(uniforms, false)
  const leaves = material(uniforms, true)
  const shadow = new T.PlaneGeometry()
  const brick = [0x904635, 0xab6850, 0x6a4841, 0x734939, 0x47474a, 0x73605a]
  const pine = [0x15382a, 0x263e27, 0x365735, 0x1d3d2c]
  const temp = new T.Object3D()
  const sectors = []
  for (let km = 0; km <= 300; km += 12) {
    const group = new T.Group()
    group.position.x = -km * 1000
    const list = [[], [], []]
    function plant(kind, s, t, w, h, d, angle, hex) {
      if (waterline(s, t) < 34 || Math.hypot(s, t) < 390 || Math.hypot(s - 300000, t) < 390) return
      if (Math.abs(t) < 124 && Math.min(Math.abs(s), Math.abs(s - 300000)) < 900) return
      const y = elevation(s, t)
      if (y > 1930 || Math.abs(y - elevation(s + 12, t + 12)) > 6) return
      temp.position.set(km * 1000 - s, y, -t)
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
      if (big) {
        plant(1, s, t, 13, 51, 13, yaw, 0x445159)
        plant(0, s + 19 * c, t - 19 * k, 26, 21, 16, yaw, 0x7d382b)
      }
      for (let i = -n; i <= n; i++)
        for (let j = -n; j <= n; j++) {
          if (Math.abs(i) + Math.abs(j) < 2 || rand() < 0.36) continue
          const u = i * 36 + rand() * 7,
            v = j * 31 + rand() * 6
          const x = s + c * u + k * v,
            z = t + c * v - k * u
          plant(
            0,
            x,
            z,
            13 + rand() * 12,
            10 + rand() * 8,
            9 + rand() * 7,
            yaw,
            brick[Math.floor(rand() * brick.length)],
          )
          if (rand() < 0.52) plant(2, x + 10, z + 10, 9, 21, 9, yaw, pine[1])
        }
    }
    for (const [s] of landmarks)
      if (Math.round(s / 12000) === km / 12) {
        let t = s === 300000 ? 615 : -720
        while (waterline(s, t) < 350 && Math.abs(t) < 4200) t += Math.sign(t) * 80
        village(s, t, true)
      }
    for (let i = 0; i < 7; i++) {
      const s = km * 1000 + (rand() - 0.5) * 11900
      let t = rand() * 6400 - 3200
      if (waterline(s, t) < 210) t += 410
      village(s, t, i === 1)
    }
    for (let i = 0; i < 46; i++) {
      const s = km * 1000 + (rand() - 0.5) * 12000,
        t = rand() * 8400 - 4200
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
      const mesh = new T.InstancedMesh(kit[i], i === 2 ? leaves : walls, instances.length)
      instances.forEach(({ matrix, hex }, j) => {
        mesh.setMatrixAt(j, matrix)
        mesh.setColorAt(j, new T.Color(hex).convertLinearToSRGB())
      })
      mesh.computeBoundingSphere()
      group.add(mesh)
    })
    const trees = list.flat()
    const mat = shade({ ...uniforms, cellStart: { value: km * 1000 } })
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
      const range = Math.hypot(ship.s + sector.position.x, ship.t)
      sector.visible = range < 19500
      sector.userData.shade.visible = range < 14000
    }
  }
}
