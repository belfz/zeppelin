import { BufferGeometry, Float32BufferAttribute, ShaderMaterial } from 'three'
import { mapDisplay } from '../exposure.js'
import { anchorLookup } from './ground-anchors.js'
import { alpineAir } from './highlands.js'
import { housePaint } from './house-paint.js'

// Each part has its own local measurements. The roof can turn a quarter
// turn while the front door and balcony stay on the street (+Z).
const parts = {
  WALL: 0,
  RETURN: 1,
  DOOR: 2,
  DECK: 3,
  RAIL: 4,
  SOFFIT: 5,
  FASCIA: 6,
  PITCH: 7,
  HIP: 8,
  GABLE: 9,
  FLUE: 10,
  CAP: 11,
  DORMER: 12,
  CHEEK: 13,
  HOOD: 14,
  BELFRY: 15,
  CORNICE: 16,
  SPIRE: 17,
  VERGE: 18,
}

function square(y, r) {
  return [
    [-r, y, -r],
    [-r, y, r],
    [r, y, r],
    [r, y, -r],
  ]
}

export function buildingGeometry(kind) {
  const pos = [],
    piece = [],
    index = []
  const vertices = new Map()
  function face(part, a, b, c, d, both = false) {
    // Share vertices round a fold. The normal comes from the actual
    // deformed plane in metres, including the instance's three scales.
    function at(p) {
      const key = [part, ...p].join('/')
      if (!vertices.has(key)) {
        vertices.set(key, pos.length / 3)
        pos.push(...p)
        piece.push(part, kind)
      }
      return vertices.get(key)
    }
    const i = at(a),
      j = at(b),
      k = at(c)
    index.push(i, j, k)
    if (d) index.push(i, k, at(d))
    if (both) index.push(k, j, i, at(d), k, i)
  }
  function sides(part, base, top, skipFront = false) {
    for (let i = 0; i < base.length; i++) {
      if (skipFront && i === 1) continue
      const j = (i + 1) % base.length
      face(part, base[i], base[j], top[j], top[i])
    }
  }

  if (kind === 1) {
    // A projecting cornice, louvred belfry and square-to-octagonal
    // transition under a flared copper spire.
    const waist = square(0.39, 0.444)
    sides(parts.WALL, square(-0.9, 0.45), waist)
    sides(parts.CORNICE, waist, square(0.39, 0.491))
    sides(parts.CORNICE, square(0.39, 0.491), square(0.407, 0.491))
    sides(parts.CORNICE, square(0.407, 0.491), square(0.419, 0.42))
    sides(parts.BELFRY, square(0.419, 0.42), square(0.681, 0.42))
    sides(parts.SOFFIT, square(0.681, 0.42), square(0.681, 0.549))
    const brim = square(0.695, 0.549)
    sides(parts.FASCIA, square(0.681, 0.549), brim)
    function octagon(y, r) {
      return Array.from({ length: 8 }, (_, i) => {
        const a = ((i - 0.5) * Math.PI) / 4
        return [-r * Math.cos(a), y, r * Math.sin(a)]
      })
    }
    const neck = octagon(0.75, 0.371)
    const bulb = octagon(0.81, 0.39)
    const shoulder = octagon(0.866, 0.239)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(parts.SPIRE, brim[i], brim[j], neck[2 * i + 1], neck[2 * i])
      face(parts.SPIRE, brim[j], neck[2 * j], neck[2 * i + 1])
    }
    sides(parts.SPIRE, neck, bulb)
    sides(parts.SPIRE, bulb, shoulder)
    for (let i = 0; i < 8; i++) face(parts.SPIRE, shoulder[i], shoulder[(i + 1) % 8], [0, 1.09, 0])
  } else {
    const base = square(-0.9, 0.45)
    const wall = square(0.62, 0.45)
    sides(parts.WALL, base, wall, true)
    // The jambs run below grade too. On a slope the recessed entrance
    // still has a stone foundation on the downhill side.
    const opening = (y, z) => [
      [-0.09, y, z],
      [0.09, y, z],
    ]
    const [a, b] = opening(-0.9, 0.45)
    const [c, d] = opening(0.62, 0.45)
    const [e, f] = opening(0.24, 0.45)
    const [g, h] = opening(-0.9, 0.4)
    const [i, j] = opening(0.24, 0.4)
    face(parts.WALL, base[1], a, c, wall[1])
    face(parts.WALL, b, base[2], wall[2], d)
    face(parts.WALL, e, f, d, c)
    face(parts.RETURN, a, g, i, e)
    face(parts.RETURN, h, b, f, j)
    face(parts.RETURN, e, i, j, f)
    face(parts.DOOR, g, h, j, i)

    if (kind === 3) {
      // A weathered string course projects over the shops. The awnings
      // and the returns of the first-floor gallery tuck under its lip.
      const ledge = square(0.31, 0.467)
      sides(parts.CORNICE, square(0.29, 0.45), ledge)
      sides(parts.CORNICE, ledge, square(0.32, 0.45))
    }

    const deck = (y) => square(y, 0.38).map(([x, h, z]) => [x, h, z < 0 ? 0.45 : 0.55])
    const lower = deck(0.3),
      upper = deck(0.4)
    face(parts.DECK, ...lower, true)
    for (let k = 0; k < 3; k++)
      face(parts.RAIL, lower[k], lower[k + 1], upper[k + 1], upper[k], true)

    const edge = square(0.62, 0.54)
    const rim = square(0.64, 0.54)
    face(parts.SOFFIT, ...edge.slice().reverse())
    face(parts.FASCIA, edge[1], edge[2], rim[2], rim[1])
    face(parts.FASCIA, edge[3], edge[0], rim[0], rim[3])
    const left = [-0.54, 1, 0],
      right = [0.54, 1, 0]
    // The same end closes a hip or stands upright under the projecting
    // bargeboards. Only a gable needs a return under the two slopes.
    for (const [u, v, peak] of [
      [rim[0], rim[1], left],
      [rim[2], rim[3], right],
    ]) {
      const inset = ([x, y, z]) => [Math.sign(x) * 0.45, y, z]
      const under = ([x, y, z]) => [x, y - 0.02, z]
      face(parts.HIP, u, v, peak)
      face(parts.VERGE, under(u), under(peak), peak, u)
      face(parts.VERGE, under(peak), under(v), v, peak)
      face(parts.GABLE, under(v), under(peak), inset(under(peak)), inset(under(v)))
      face(parts.GABLE, under(peak), under(u), inset(under(u)), inset(under(peak)))
    }
    // At long range the tiles and the top of the recessed gable can
    // share a depth value. Cover the return before adding the dormers.
    face(parts.PITCH, rim[1], rim[2], right, left)
    face(parts.PITCH, rim[3], rim[0], left, right)
    if (kind !== 4) {
      const flue = (y, r) => square(y, r).map(([x, h, z]) => [x - 0.22, h, z - 0.12])
      sides(parts.FLUE, flue(0.64, 0.032), flue(1.07, 0.032))
      const neck = flue(1.07, 0.043),
        cap = flue(1.09, 0.043)
      sides(parts.CAP, neck, cap)
      face(parts.CAP, ...cap)
      for (const x of kind === 3 ? [-0.17, 0.17] : [0]) {
        const at = (sign, y, z = 0.368) => [x + sign * 0.083, y, z]
        const l = at(-1, 0.87),
          r = at(1, 0.87)
        const s = at(-1, 0.87, 0.025),
          t = at(1, 0.87, 0.025)
        const peak = at(0, 0.958),
          back = at(0, 0.958, 0.025)
        const a = at(-1, 0.7),
          b = at(1, 0.7)
        face(parts.DORMER, a, b, r, l)
        face(parts.DORMER, l, r, peak)
        face(parts.CHEEK, a, l, s)
        face(parts.CHEEK, b, t, r)
        face(parts.HOOD, s, l, peak, back)
        face(parts.HOOD, peak, r, t, back)
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('piece', new Float32BufferAttribute(piece, 2))
  geo.setIndex(index)
  return geo
}

const shared = /* glsl */ `
  uniform float diffuse, solar, sunset, day, lunar;
  uniform sampler2D grain;
  flat varying int kind, part;
  flat varying vec3 size, sun, tiles;
  flat varying vec4 additions;
  flat varying float seed, eaves, storey;
  varying vec3 local, pattern;
  varying vec4 vHaze;

  float choice(float k){return fract(k*seed);}
  float bays(float span){
    float width=kind==3?3.43+1.12*choice(22.69):3.98;
    return 1.+2.*max(1.,floor(.5*span/width));
  }
  float entrance(){return kind==4?.213:.9*(kind==3?.36:.29)/bays(.9*size.x);}
  float balcony(){return .26+.161*choice(17.91);}
  bool awning(){return kind==4 || (kind==3 && choice(9.77)<.61);}
  bool crosswise(){return choice(21.3)<(kind==3?.225:.39);}
`

export function buildingMaterial(uniforms) {
  return new ShaderMaterial({
    uniforms,
    defines: parts,
    vertexShader: /* glsl */ `
      ${shared}
      ${alpineAir}
      ${anchorLookup}
      uniform vec3 here, lamp;
      attribute vec2 piece;

      void main(){
        kind=int(piece.y);
        part=int(piece.x);
        mat3 basis=mat3(instanceMatrix);
        size=vec3(length(basis[0]),basis[1].y,length(basis[2]));
        sun=(lamp*vec3(-1.,1.,-1.)*basis)/size;
        tiles=instanceColor.rgb;
        // The parish nave shares the farmhouse batch. Red above one
        // marks its roof and leaves the original display colour intact.
        bool nave=kind==0 && tiles.r>1.;
        if(nave){kind=5;tiles.r-=1.;}
        // A site's address within its district is independent of the
        // moving origin, root height, draw order and camera magnification.
        seed=fract(dot(instanceMatrix[3].xz,vec2(.0417,.0761)));
        float level=nave?.62:(kind==3?.703+.146*choice(6.3):.562+.147*choice(6.3));
        eaves=level*size.y;
        storey=eaves/max(2.,floor(eaves/3.38+.5));
        vec3 p=position;
        pattern=position;
        additions=vec4(2.);
        if(kind==1){
          // Broad onion domes alternate with swept, tapering spires.
          if(part==SPIRE && seed<.53 && p.y>.78)p.xz*=.67;
        }else if(nave && part>=FLUE && part<=HOOD){
          // Reuse the stack's two rings for a battered stone plinth.
          if(part>=DORMER){gl_Position=vec4(0.,0.,2.,1.); return;}
          p.xz=sign(p.xz+vec2(.22,.12))*(p.y>1.08?.456:.474);
          p.y=p.y<1.?-.9:(p.y>1.08?.036:.024);
          part=CORNICE;
        }else if(nave && part<=RAIL){
          // The original opening fits a pair of tall oak doors. Bring
          // the gallery down to the ground to form their lower step.
          if(part>=DECK){
            p.x*=.34;
            p.y=part==DECK || p.y>.35?.017:-.9;
            part=CORNICE;
          }
        }else if(part==CORNICE){
          p.y=(storey+(p.y-.3)*15.+.22)/size.y;
        }else if(part<=DOOR){
          if(abs(p.x)<.2)p.x=sign(p.x)*entrance();
          if(p.y>0.)p.y=p.y>.4?level:(kind==4?.79*level:.81*storey/size.y);
        }else if(part<=RAIL){
          p.x*=balcony()/.38;
          bool canopy=awning();
          float h=kind==4?.92*eaves:storey;
          float top=step(.35,p.y);
          if(canopy){
            h-=(p.z-.45)*size.z*.29;
            if(part==RAIL)h-=(1.-top)*.24;
          }else if(part==RAIL){
            h+=mix(-.218,1.042,top);
          }
          p.y=h/size.y;
        }else{
          bool across=!nave && crosswise();
          vec2 span=across?size.zx:size.xz;
          float edge=kind==3?.494+.026*choice(5.3):.515+.041*choice(5.3);
          float rise=1.-level;
          float crown=level+.25/size.y;
          float end=choice(14.9);
          bool pitched=nave || end>(kind==3?.67:.24);
          float ridge=pitched?edge:edge*(.29+.44*choice(11.9));
          // Keep the entire footprint of each ornament on one pitch.
          // Trim its hidden faces at the tiles. The binocular camera can
          // resolve a dormer well beyond the precision of the depth buffer.
          float row=choice(32.4);
          bool pair=kind==3 && row>=.55;
          if(kind<4){
            float stack=min(ridge-.025,.091+.21*choice(24.6));
            additions.xy=vec2(choice(7.5)<.5?-stack:stack,-.076-.084*choice(36.3));
            if(pair)additions.zw=vec2(-.17,.17);
            else if(row>=(kind==3?.31:.64))additions.z=.3*(choice(9.12)-.5);
          }
          if(part<=GABLE || part==VERGE){
            if(part==GABLE && !pitched){ gl_Position=vec4(0.,0.,2.,1.); return; }
            bool gable=pitched && part==HIP;
            bool inset=abs(p.x)<.5 || gable || (pitched && part==SOFFIT);
            bool peak=p.y>.9 && (part!=VERGE || pitched);
            bool lower=p.y<.63 || (p.y>.9 && p.y<.99) || gable;
            p.z*=edge/.54;
            p.x=sign(p.x)*(inset?.45:(peak?ridge:edge));
            p.y=peak?(lower?1.-.25/size.y:1.):(lower?level:crown);
            if(gable)part=GABLE;
            else if(part==GABLE)part=SOFFIT;
            else if(part==VERGE)part=FASCIA;
            else if(part==PITCH || part==HIP)pattern.xz=p.xz;
          }else if(part<=CAP){
            float height=1.+min(.116,(.83+.47*choice(33.7))/size.y);
            pattern.xz+=vec2(.22,.12);
            p.xz=additions.xy+pattern.xz*clamp(vec2(16.)/span,.64,1.22);
            p.y=p.y<.9?1.+p.z*(1.-crown)/edge:height-(p.y<1.08?.22/size.y:0.);
          }else{
            float x=kind==3 && p.x>0.?additions.w:additions.z;
            if(x>1.){ gl_Position=vec4(0.,0.,2.,1.); return; }
            if(kind==3)pattern.x-=sign(p.x)*.17;
            p.x=x+pattern.x;
            if(choice(41.8)>.64 && p.y>.9)p.y=.884;
            p.y=p.y<.8?1.-p.z*(1.-crown)/edge:level+rise*(p.y-.64)/.36;
            if(p.z<.1)p.z=edge*(1.-p.y)/(1.-crown);
            pattern.y=.64+.36*(p.y-level)/rise;
          }
          if(across)p.xz=vec2(-p.z,p.x);
        }
        local=p*size;
        vec4 placed=instanceMatrix*vec4(p,1.);
        placed.y=anchorY(firstSite+gl_InstanceID);
        vec3 root=vec3(instanceMatrix[3].x,placed.y,instanceMatrix[3].z);
        vec3 base=modelMatrix[3].xyz*mat3(modelMatrix)+root;
        vec3 point=here+base*vec3(-1.,1.,-1.);
        placed.y+=local.y;
        vec4 mv=modelViewMatrix*placed;
        float range=length(mv.xyz);
        vec3 direction=(mv.xyz*mat3(modelViewMatrix))*vec3(-1.,1.,-1.);
        float facing=max(0.,dot(direction,lamp)/max(.01,range));
        float mist=textureLod(grain,point.xz/(512.*1340.),0.).a;
        vHaze=vec4(horizonColour(facing*facing*facing),valleyHaze(range,point.y+80.,mist));
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${shared}
      ${housePaint}
      void main(){
        vec3 dx=dFdx(local), dy=dFdy(local);
        vec3 n=normalize(cross(dx,dy));
        float beam=max(0.,dot(n,sun));
        vec3 light=vec3(.048,.074,.125)+lunar*.27+diffuse*vec3(.44,.49,.61)
                  +beam*solar*mix(vec3(1.,.51,.24),vec3(1.,.96,.81),day);
        vec3 colour=finish(n,light,max(.002,.52*length(abs(dx)+abs(dy))));
        colour=mix(colour,vHaze.rgb,vHaze.a);
        gl_FragColor=sRGBTransferEOTF(vec4(clamp(colour,0.,1.),1.));
        ${mapDisplay}
        #include <colorspace_fragment>
      }
    `,
  })
}
