import * as T from 'three'
import { mapDisplay } from '../exposure.js'

// Identical topology for water-rounded debris and faulted shelves. Each
// site blends the two profiles. The narrow third course is undercut on
// slabs, below a chipped projecting edge and a bevel round the crown.
export function boulder() {
  const pos = [],
    slab = [],
    faces = []
  const sides = 13
  const bands = [
    // relative height and radius, first the boulder, then the ledge
    [-1, 0.83, -1, 0.87],
    [0.09, 0.99, 0.09, 0.96],
    [0.43, 0.97, 0.31, 0.965],
    [0.58, 0.91, 0.415, 0.94],
    [0.71, 0.85, 0.54, 0.935],
    [0.85, 0.69, 0.84, 0.838],
    [0.96, 0.42, 0.96, 0.71],
  ]
  for (const [j, [h, r, y, w]] of bands.entries()) {
    for (let i = 0; i < sides; i++) {
      const angle =
        (-(i + 0.17 * Math.sin(i * 4.6) + 0.05 * Math.cos(j * 2.7 + i)) * 2 * Math.PI) / sides
      const x = Math.cos(angle),
        z = Math.sin(angle)
      const round = r * (0.91 + 0.076 * Math.sin(i * 5.3 + j * 0.9))
      const notch = j === 3 ? 0.16 * Math.max(0, Math.sin(i * 1.7 - 0.41)) : 0
      const face =
        ((w - notch) * (0.83 + 0.056 * Math.sin(i * 8.01 + j * 2.23))) /
        Math.max(0.82, Math.abs(x), Math.abs(z))
      const chip = j ? 0.054 * Math.sin(i * 13.4 + j * 0.34) : 0
      pos.push(x * round, h + chip, z * round)
      slab.push(x * face, y + chip * 0.62, z * face)
      if (j) {
        const a = i + (j - 1) * sides,
          b = ((i + 1) % sides) + (j - 1) * sides
        faces.push(a, b, b + sides, a, b + sides, a + sides)
      }
    }
  }
  const cap = pos.length / 3
  pos.push(-0.07, 1, 0.03)
  slab.push(0.11, 1, -0.12)
  for (let i = 0; i < sides; i++) {
    const a = cap - sides
    faces.push(cap, a + i, a + ((i + 1) % sides))
    if (i > 0 && i < sides - 1) faces.push(0, i + 1, i)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('slab', new T.Float32BufferAttribute(slab, 3))
  geo.setIndex(faces)
  return geo
}

const vertexShader = /* glsl */ `
  uniform vec3 here, lamp;
  uniform sampler2D relief;
  uniform vec4 atlas;
  uniform float solar;
  attribute vec4 site, axis, form;
  attribute float skirt;
  varying vec3 vSurface, vEye;
  varying float vSun;
  #ifdef LEAF
    varying vec3 vLeaf, vNormal;
  #else
    attribute vec3 slab;
    varying vec4 vStone;
  #endif
  void main() {
    vec3 base=site.xyz-here;
    mat2 bearing=mat2(axis.xy,-axis.y,axis.x);
    vec3 p=position;
    #ifdef LEAF
      float growth=1.-smoothstep(98.,151.,length(base));
      p.y=p.y*form.x-.077;
      vLeaf=color*vec3(.73+.87*site.w,.84+.59*site.w,1.61);
      vNormal=vec3(0.,abs(normal.y)/form.x,0.);
      vNormal.xz=bearing*(normal.xz/axis.zw);
    #else
      float growth=1.-smoothstep(137.,196.,length(base));
      p=mix(position,slab,form.z);
      float vein=sin(site.w*29.31+dot(p.xz,vec2(4.1,-3.62)));
      p.xz*=1.+.077*vein;
      float split=dot(p.xz,vec2(cos(site.w*7.),sin(site.w*7.)));
      float cant=.17*split-.24*smoothstep(.15,.83,-split)*form.z;
      p.y=p.y<0.?-skirt:form.x*(p.y*(.96+.047*vein)+cant);
      vStone=vec4(site.w,form.y,form.w,form.z);
    #endif
    vSurface.xz=bearing*(p.xz*axis.zw)*growth;
    // Close the footprint horizontally while leaving its skirt buried.
    // The dry lip takes fewer samples as the 3 m terrain ring recedes.
    vSurface.y=min(0.,p.y)+max(0.,p.y)*growth;
    #ifndef LEAF
      float coarse=smoothstep(138.,186.,max(abs(base.x),abs(base.z)));
      vSurface.y-=coarse*(1.-form.w)*(.49+.51*max(0.,form.y));
    #endif
    vec3 local=(base+vSurface)*vec3(-1.,1.,-1.);
    vec3 eye=-modelViewMatrix[3].xyz*mat3(modelViewMatrix);
    vEye=(eye-local)*vec3(-1.,1.,-1.);
    // The same eight survey samples as terrain, shared by every point
    // on a block. A low sun cannot light a ledge behind a mountain.
    vSun=0.;
    if(solar>.0) {
      vec2 toward=lamp.xz/max(.001,length(lamp.xz));
      float slope=0.,reach=265.;
      for(int i=0;i<8;i++){
        vec2 uv=(site.xz+toward*reach-atlas.xy)*atlas.zw;
        slope=max(slope,(textureLod(relief,uv,0.).r-site.y-10.)/reach);
        reach*=1.82;
      }
      vSun=solar*smoothstep(-.06,.08,lamp.y-slope*length(lamp.xz));
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 lamp,moonbeam;
  uniform float day,diffuse,lunar,sunset;
  uniform sampler2D shingle,grain;
  varying vec3 vSurface,vEye;
  varying float vSun;
  #ifdef LEAF
    varying vec3 vLeaf,vNormal;
  #else
    varying vec4 vStone;
  #endif
  void main() {
    vec3 beam=mix(vec3(1.,.51,.24),vec3(1.,.93,.79),day);
    vec3 sky=vec3(.044,.075,.132)+lunar*vec3(.16,.231,.32)+vec3(.39,.46,.58)*diffuse;
    #ifdef LEAF
      vec3 n=normalize(vNormal);
      vec3 paint=sRGBTransferOETF(vec4(vLeaf,1.)).rgb;
      paint*=.78+.42*texture2D(grain,(vSurface.xz+vSurface.y)/14.).g;
      float sun=.18+.82*abs(dot(n,lamp));
    #else
      // Face normals follow the real angular bevels after bending and
      // scaling. Work in metres about the root, even 300 km from port.
      vec3 n=normalize(cross(dFdx(vSurface),dFdy(vSurface)));
      vec2 top=vSurface.xz+vSurface.y*vec2(.29,-.57);
      vec2 side=vec2(vSurface.x-.53*vSurface.z,vSurface.y+.16*vSurface.z);
      vec2 uv=top+.23*side;
      vec4 chips=texture2D(shingle,uv/7.6+vStone.x);
      vec4 stratum=texture2D(shingle,(side*vec2(.78,1.86)+chips.gb*.047)/29.+vStone.x);
      vec3 grit=texture2D(grain,uv*.21-vStone.x).rgb;
      vec3 normal=vec3(chips.g-.5,grit.r-.5,chips.b-.5);
      n=normalize(n+normal*.38);
      float sun=max(0.,dot(n,lamp));
      float wash=.38*chips.r+.46*stratum.a+.16*grit.b;
      vec3 paint=mix(vec3(.204,.216,.224),vec3(.727,.697,.617),wash);
      paint*=.86+fract(vStone.x*5.14)*.22+.12*chips.a;
      // Fracture lines break up across the vertical faces. The pale
      // mineral fringe follows local water level, never the object's UV.
      float layer=side.y*10.+2.7*stratum.a+.43*chips.a;
      float seam=(1.-smoothstep(.0,.25,abs(sin(layer))))*(1.-smoothstep(.16,1.6,fwidth(layer)));
      paint*=1.-(.13+.21*vStone.w)*seam*(1.-abs(n.y));
      float level=vStone.y+vSurface.y+.16*(grit.r-.5);
      float wet=vStone.z*(1.-smoothstep(.035,.36,level));
      float rim=vStone.z*(1.-smoothstep(.0,.14,abs(level-.33)));
      paint=mix(paint,paint*vec3(.51,.605,.72),wet)+vec3(.063,.054,.03)*rim;
      paint*=.67+.33*smoothstep(-.06,.19,vSurface.y);
    #endif
    vec3 colour=paint*(sky+beam*(.96*sun*vSun+.15*sunset));
    #ifndef LEAF
      vec3 eye=normalize(vEye);
      float glint=pow(max(0.,dot(n,normalize(lamp+eye))),36.);
      float moon=pow(max(0.,dot(n,normalize(moonbeam+eye))),44.);
      colour+=(.018+.27*wet)*(glint*vSun*beam+moon*lunar*vec3(.4,.55,.72));
    #endif
    gl_FragColor=sRGBTransferEOTF(vec4(colour,1.));
    ${mapDisplay}
    #include <colorspace_fragment>
  }
`

export function bankMaterial(uniforms, leaf) {
  return new T.ShaderMaterial({
    uniforms,
    side: leaf ? T.DoubleSide : T.FrontSide,
    vertexColors: leaf,
    defines: leaf ? { LEAF: 1 } : {},
    vertexShader,
    fragmentShader,
  })
}
